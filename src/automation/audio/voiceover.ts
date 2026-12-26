import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  parseVideoProjectSpec,
  type VideoProjectSpec,
} from '../../core/schema/storyboard.schema';
import { resolveStoryboardTimeline } from '../../core/timeline/sync-engine';
import { probeMedia } from '../../media/ffmpeg';

const execFileAsync = promisify(execFile);

export interface VoiceoverBuildOptions {
  /** Edge neural voice (default Dominican Spanish male: es-DO-EmilioNeural). */
  voice?: string;
  /** Speaking rate adjustment, e.g. '+4%' for lively Reels pacing. */
  rate?: string;
  onLog?: (message: string) => void;
}

export interface VoiceoverBuildResult {
  spec: VideoProjectSpec;
  narrationPath: string;
  voice: string;
  totalDurationSec: number;
  sceneDurationsSec: number[];
}

function sanitizeForTts(text: string): string {
  return text
    .replace(/…/g, '...')
    .replace(/[«»“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

async function synthesizeSceneMp3(
  text: string,
  outMp3Path: string,
  voice: string,
  rate: string,
): Promise<void> {
  const cleanText = sanitizeForTts(text);
  const edgeBin = existsSync('/opt/pyenv/shims/edge-tts')
    ? '/opt/pyenv/shims/edge-tts'
    : 'edge-tts';

  // Avoid custom --pitch (known to cause WebSocket drops on edge-tts)
  const args = [
    '--voice',
    voice,
    '--rate',
    rate,
    '--text',
    cleanText,
    '--write-media',
    outMp3Path,
  ];

  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await execFileAsync(edgeBin, args, { timeout: 60_000 });
      if (existsSync(outMp3Path)) return;
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, attempt * 1200));
    }
  }
  throw new Error(
    `No se pudo generar voz en off con edge-tts (${voice}): ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`,
  );
}

/**
 * Generates synchronized per-scene natural Spanish voiceover (US$0 via local edge-tts),
 * adjusts each scene's durationSec to match spoken pacing + transition overlap,
 * concatenates the aligned master narration WAV (48 kHz) via FFmpeg, and returns
 * the updated VideoProjectSpec ready for rendering with sidechain-ducked background music.
 */
export async function generateSynchronizedVoiceover(
  spec: VideoProjectSpec,
  projectDir: string,
  options: VoiceoverBuildOptions = {},
): Promise<VoiceoverBuildResult> {
  const voice = options.voice ?? process.env.VOICEOVER_VOICE ?? 'es-DO-EmilioNeural';
  const rate = options.rate ?? '+4%';
  const audioDir = path.join(projectDir, 'audio');
  await mkdir(audioDir, { recursive: true });

  const fps = spec.meta.fps || 30;
  const clipPaths: string[] = [];
  const clipDurations: number[] = [];
  const updatedScenes = [];

  for (let i = 0; i < spec.scenes.length; i += 1) {
    const scene = spec.scenes[i]!;
    const clipMp3 = path.join(audioDir, `vo-scene-${String(i + 1).padStart(2, '0')}.mp3`);
    options.onLog?.(
      `   ↳ Generando voz en off (${voice}) escena ${i + 1}/${spec.scenes.length}...`,
    );
    await synthesizeSceneMp3(scene.narration.text, clipMp3, voice, rate);
    const probed = await probeMedia(clipMp3);
    const spokenSec = Math.max(2.0, probed.durationSeconds);
    clipPaths.push(clipMp3);
    clipDurations.push(spokenSec);

    // Add comfortable breath padding + transition overlap so speech never gets cut off
    const transitionPadSec =
      i < spec.scenes.length - 1 ? (scene.transitionOut.durationFrames || 0) / fps : 0;
    const leadInSec = i === 0 ? 0.25 : 0.3;
    const tailPadSec = i === spec.scenes.length - 1 ? 0.95 : 0.45;
    const targetSceneSec = Number((leadInSec + spokenSec + tailPadSec + transitionPadSec).toFixed(2));

    updatedScenes.push({
      ...scene,
      durationSec: Math.max(3.5, targetSceneSec),
      narration: {
        ...scene.narration,
        // Clear old timestamps so resolveStoryboardTimeline distributes words across exact spoken duration
        wordTimestamps: [],
      },
    });
  }

  // Resolve exact start times of every scene in the final timeline (accounting for transitions!)
  const preTimeline = resolveStoryboardTimeline(
    parseVideoProjectSpec({
      ...spec,
      scenes: updatedScenes,
    }),
  );

  // Mix each scene's voiceover clip at its EXACT scene startSec + lead-in using FFmpeg adelay
  const narrationWav = path.join(audioDir, 'narration-voiceover.wav');
  const ffmpegArgs: string[] = ['-y'];
  for (const clip of clipPaths) {
    ffmpegArgs.push('-i', clip);
  }

  const filterParts: string[] = [];
  const delayedLabels: string[] = [];

  for (let i = 0; i < preTimeline.scenes.length; i += 1) {
    const scTiming = preTimeline.scenes[i]!;
    const leadMs = i === 0 ? 220 : 280;
    const delayMs = Math.max(0, Math.round((scTiming.startFrame / fps) * 1000) + leadMs);
    filterParts.push(
      `[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${delayMs}|${delayMs}[v${i}]`,
    );
    delayedLabels.push(`[v${i}]`);
  }

  const totalDurSec = preTimeline.totalDurationSec;
  filterParts.push(
    `${delayedLabels.join('')}amix=inputs=${delayedLabels.length}:duration=longest:normalize=0,apad=whole_dur=${totalDurSec.toFixed(3)},loudnorm=I=-15:TP=-1.5:LRA=9[vout]`,
  );

  ffmpegArgs.push(
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[vout]',
    '-t',
    totalDurSec.toFixed(3),
    '-ar',
    '48000',
    '-ac',
    '2',
    '-c:a',
    'pcm_s16le',
    narrationWav,
  );

  await execFileAsync('ffmpeg', ffmpegArgs, { timeout: 60_000 });

  // Clean temporary per-scene mp3 clips
  for (const clip of clipPaths) {
    await unlink(clip).catch(() => undefined);
  }

  // Attach synchronized voiceover + balanced ducked music to the final VideoProjectSpec
  const finalSpec = parseVideoProjectSpec({
    ...preTimeline.spec,
    meta: {
      ...preTimeline.spec.meta,
      totalDurationSec: preTimeline.totalDurationSec,
    },
    audio: {
      ...preTimeline.spec.audio,
      narrationMode: 'imported',
      narrationFilePath: narrationWav,
      narrationVolume: 1,
      musicVolume: preTimeline.spec.audio.musicFilePath ? 0.24 : 0.2,
      musicVolumeDb: -13,
      duckingDb: -14,
      loudnessTargetLufs: -14,
    },
  });

  return {
    spec: finalSpec,
    narrationPath: narrationWav,
    voice,
    totalDurationSec: preTimeline.totalDurationSec,
    sceneDurationsSec: clipDurations,
  };
}

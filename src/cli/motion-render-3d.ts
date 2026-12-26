import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import {
  Cinematic3DProjectSpecSchema,
  type Cinematic3DProjectSpec,
} from '../core/schemas/scene3d.schema';
import { DEFAULT_3D_PROTOTYPE_SPEC } from '../remotion/compositions/default-3d-prototype';
import { extractLipSyncFrames } from '../automation/audio/lipsync';

interface ShotVoiceEntry {
  id: string;
  text: string;
  wav: string;
  durationSec: number;
}

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx + 1 < process.argv.length ? process.argv[idx + 1] : undefined;
}

/**
 * Builds an audio-synced 3D prototype spec directly from per-shot V2 cloned voice WAVs:
 * - Concatenates shot WAVs with crisp 0.28s editorial pauses
 * - Extracts frame-accurate 30fps lip-sync curves from the clean speech track
 * - Synthesizes subtle shutter-click / whoosh SFX and mixes ducked educational studio music (-14 LUFS)
 */
function buildPrototypeSpecFromVoiceManifest(
  manifestPath: string,
  projectDir: string,
): Cinematic3DProjectSpec {
  const entries = JSON.parse(
    fs.readFileSync(manifestPath, 'utf-8'),
  ) as ShotVoiceEntry[];
  if (entries.length < 3) {
    throw new Error(`Expected 3 voice shots in ${manifestPath}, got ${entries.length}`);
  }

  const fps = 30;
  const pauseSec = 0.28;
  const tailHoldSec = 0.85;
  const leadInSec = 0.15;

  const s1 = entries[0]!;
  const s2 = entries[1]!;
  const s3 = entries[2]!;

  const shot1Start = 0;
  const shot1Dur = Number((leadInSec + s1.durationSec + pauseSec).toFixed(3));
  const shot2Start = shot1Dur;
  const shot2Dur = Number((s2.durationSec + pauseSec).toFixed(3));
  const shot3Start = Number((shot2Start + shot2Dur).toFixed(3));
  const shot3Dur = Number((s3.durationSec + tailHoldSec).toFixed(3));
  const totalDurationSec = Number((shot3Start + shot3Dur).toFixed(3));

  const speechTrackPath = path.join(projectDir, 'audio', 'proto-3d-speech.wav');
  const publicAudioDir = path.resolve('public', 'audio');
  fs.mkdirSync(publicAudioDir, { recursive: true });
  const masterMp3PublicRel = 'audio/proto-3d-triangulo-master.mp3';
  const masterMp3Abs = path.join(publicAudioDir, 'proto-3d-triangulo-master.mp3');

  // 1. Assemble clean speech-only track with exact delays (used for accurate lip-sync!)
  const d1 = Math.round(leadInSec * 1000);
  const d2 = Math.round(shot2Start * 1000);
  const d3 = Math.round(shot3Start * 1000);

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      path.resolve(s1.wav),
      '-i',
      path.resolve(s2.wav),
      '-i',
      path.resolve(s3.wav),
      '-filter_complex',
      `[0:a]adelay=${d1}|${d1}[a0];[1:a]adelay=${d2}|${d2}[a1];[2:a]adelay=${d3}|${d3}[a2];[a0][a1][a2]amix=inputs=3:duration=longest:normalize=0,apad=whole_dur=${totalDurationSec}[out]`,
      '-map',
      '[out]',
      '-ar',
      '48000',
      '-ac',
      '1',
      '-c:a',
      'pcm_s16le',
      speechTrackPath,
    ],
    { stdio: 'pipe' },
  );

  // 2. Extract exact 30fps lip-sync envelope from clean speech track
  const totalFrames = Math.round(totalDurationSec * fps);
  const lipSyncFrames = extractLipSyncFrames(speechTrackPath, fps, totalFrames);

  // 3. Mix speech + subtle ducked studio music + crisp shutter/transition accent SFX
  const bgMusicPath = path.resolve('automation', 'audio', 'educational-bg-music.wav');
  const shutterTimeMs = Math.round((shot2Start + shot2Dur * 0.45) * 1000);
  const cut1TimeMs = Math.round(shot2Start * 1000);

  if (fs.existsSync(bgMusicPath)) {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        speechTrackPath,
        '-stream_loop',
        '-1',
        '-i',
        bgMusicPath,
        '-f',
        'lavfi',
        '-t',
        '0.09',
        '-i',
        'anoisesrc=d=0.09:c=white:r=48000,highpass=f=1800,lowpass=f=6800,afade=t=out:st=0.015:d=0.075,volume=-16dB',
        '-f',
        'lavfi',
        '-t',
        '0.16',
        '-i',
        'sine=f=520:d=0.16:r=48000,afade=t=in:st=0:d=0.02,afade=t=out:st=0.04:d=0.12,volume=-22dB',
        '-filter_complex',
        `[0:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[v_sc][v_mix];` +
          `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${totalDurationSec},afade=t=out:st=${Math.max(0, totalDurationSec - 1.0)}:d=1.0,volume=-15dB[bg];` +
          `[bg][v_sc]sidechaincompress=threshold=0.028:ratio=5.5:attack=18:release=240[duck];` +
          `[2:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${shutterTimeMs}|${shutterTimeMs}[sfx1];` +
          `[3:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${cut1TimeMs}|${cut1TimeMs}[sfx2];` +
          `[v_mix][duck][sfx1][sfx2]amix=inputs=4:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=9[out]`,
        '-map',
        '[out]',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '192k',
        masterMp3Abs,
      ],
      { stdio: 'pipe' },
    );
  } else {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        speechTrackPath,
        '-ar',
        '48000',
        '-ac',
        '2',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '192k',
        masterMp3Abs,
      ],
      { stdio: 'pipe' },
    );
  }

  // 4. Synchronize shots and captions to exact real spoken durations
  const base = structuredClone(DEFAULT_3D_PROTOTYPE_SPEC);
  base.meta.totalDurationSec = totalDurationSec;
  base.audio.masterAudioPath = masterMp3PublicRel;
  base.audio.lipSyncFrames = lipSyncFrames;

  base.shots[0]!.startSec = shot1Start;
  base.shots[0]!.durationSec = shot1Dur;
  base.shots[1]!.startSec = shot2Start;
  base.shots[1]!.durationSec = shot2Dur;
  base.shots[2]!.startSec = shot3Start;
  base.shots[2]!.durationSec = shot3Dur;

  const s1Mid = Number((leadInSec + s1.durationSec * 0.48).toFixed(2));
  const s2Third1 = Number((shot2Start + s2.durationSec * 0.36).toFixed(2));
  const s2Third2 = Number((shot2Start + s2.durationSec * 0.72).toFixed(2));

  base.captions = [
    {
      startSec: Number(leadInSec.toFixed(2)),
      endSec: s1Mid,
      text: '¿Tus fotos salen oscuras o movidas?',
      highlightWords: ['oscuras', 'movidas'],
    },
    {
      startSec: s1Mid,
      endSec: Number((shot2Start - 0.08).toFixed(2)),
      text: 'El secreto está en solo tres controles.',
      highlightWords: ['secreto', 'tres', 'controles'],
    },
    {
      startSec: shot2Start,
      endSec: s2Third1,
      text: 'Apertura para la luz y el desenfoque,',
      highlightWords: ['Apertura', 'luz', 'desenfoque'],
    },
    {
      startSec: s2Third1,
      endSec: s2Third2,
      text: 'velocidad para congelar el movimiento,',
      highlightWords: ['velocidad', 'congelar'],
    },
    {
      startSec: s2Third2,
      endSec: Number((shot3Start - 0.08).toFixed(2)),
      text: 'y el ISO para la sensibilidad.',
      highlightWords: ['ISO', 'sensibilidad'],
    },
    {
      startSec: shot3Start,
      endSec: totalDurationSec,
      text: 'Domina el triángulo en FotoAprendizaje.',
      highlightWords: ['triángulo', 'FotoAprendizaje'],
    },
  ];

  const specOut = path.join(projectDir, 'scene3d-spec.json');
  fs.writeFileSync(specOut, JSON.stringify(base, null, 2), 'utf-8');
  return Cinematic3DProjectSpecSchema.parse(base);
}

async function main() {
  const projectDir = path.resolve(
    parseArg('--project') ?? 'projects/prototipo-3d-triangulo',
  );
  const specArg = parseArg('--spec');
  const stillFrameArg = parseArg('--still');
  const outArg = parseArg('--out');

  fs.mkdirSync(projectDir, { recursive: true });
  const manifestPath = path.join(projectDir, 'audio', 'shots-manifest.json');

  let spec: Cinematic3DProjectSpec;
  if (specArg && fs.existsSync(specArg)) {
    spec = Cinematic3DProjectSpecSchema.parse(
      JSON.parse(fs.readFileSync(specArg, 'utf-8')),
    );
  } else if (fs.existsSync(manifestPath)) {
    console.log(`[3D Render] Sincronizando voces V2 + lip-sync desde ${manifestPath}...`);
    spec = buildPrototypeSpecFromVoiceManifest(manifestPath, projectDir);
  } else {
    console.log('[3D Render] Usando DEFAULT_3D_PROTOTYPE_SPEC (sin audio local)...');
    spec = Cinematic3DProjectSpecSchema.parse(DEFAULT_3D_PROTOTYPE_SPEC);
  }

  console.log(
    `[3D Render] Proyecto: ${spec.meta.title} (${spec.meta.totalDurationSec.toFixed(2)}s @ ${spec.meta.width}x${spec.meta.height} ${spec.meta.fps}fps, ${spec.audio.lipSyncFrames.length} frames lip-sync)`,
  );

  const entryPoint = path.resolve('src', 'remotion', 'index.ts');
  console.log('[3D Render] Empaquetando composición Remotion + Three.js...');
  const serveUrl = await bundle({
    entryPoint,
    publicDir: path.resolve('public'),
  });

  const composition = await selectComposition({
    serveUrl,
    id: 'Cinematic3DReel',
    inputProps: { spec },
    chromiumOptions: {
      gl: 'swangle',
    },
  });

  if (stillFrameArg !== undefined) {
    const frameNum = Number(stillFrameArg);
    const stillOut = path.resolve(
      outArg ?? path.join(projectDir, `still-f${frameNum}.png`),
    );
    console.log(`[3D Render] Renderizando captura 3D frame ${frameNum} -> ${stillOut}...`);
    await renderStill({
      composition,
      serveUrl,
      output: stillOut,
      frame: frameNum,
      inputProps: { spec },
      chromiumOptions: {
        gl: 'swangle',
      },
    });
    console.log(`[3D Render] Captura lista: ${stillOut}`);
    return;
  }

  const outMp4 = path.resolve(
    outArg ?? path.join(projectDir, `${spec.meta.slug}-9x16.mp4`),
  );
  console.log(
    `[3D Render] Renderizando MP4 3D (${composition.durationInFrames} frames, ANGLE SwiftShader WebGL)...`,
  );

  let lastLoggedPct = -10;
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    pixelFormat: 'yuv420p',
    audioCodec: 'aac',
    imageFormat: 'jpeg',
    jpegQuality: 90,
    concurrency: 2,
    outputLocation: outMp4,
    inputProps: { spec },
    chromiumOptions: {
      gl: 'swangle',
    },
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 100);
      if (pct >= lastLoggedPct + 10) {
        lastLoggedPct = pct;
        console.log(`[3D Render] Progreso: ${pct}%`);
      }
    },
  });

  console.log(`[3D Render] Video 3D completado: ${outMp4}`);
}

main().catch((err) => {
  console.error('[3D Render] Error fatal:', err);
  process.exit(1);
});

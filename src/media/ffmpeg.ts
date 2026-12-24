import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';
import { stat } from 'node:fs/promises';
import path from 'node:path';

const execFileAsync = promisify(execFile);

export interface FfmpegToolsInfo {
  ffmpegVersion: string;
  ffprobeVersion: string;
}

export interface MediaProbeResult {
  filePath: string;
  fileSizeBytes: number;
  formatName: string;
  durationSeconds: number;
  bitRate: number;
  video: {
    codec: string;
    width: number;
    height: number;
    pixFmt: string;
    fps: number;
  } | null;
  audio: {
    codec: string;
    sampleRate: number;
    channels: number;
  } | null;
}

export interface FinalizeMp4Options {
  /** Normalize video pixels to strict TV-range yuv420p (recommended for social platforms). */
  normalizeYuv420p?: boolean;
  /** Optional imported narration track (.wav or .mp3). */
  narrationAudioPath?: string;
  /** Optional background music track (.wav or .mp3). */
  musicAudioPath?: string;
  /** Background music volume in dB (default -18). */
  musicVolumeDb?: number;
  /** Apply -14 LUFS loudness normalization when real audio is present. */
  normalizeLoudnessLufs?: number;
}

const SUPPORTED_AUDIO_EXTS = new Set(['.wav', '.mp3']);

function parseFrameRate(raw?: string): number {
  if (!raw) return 0;
  const parts = raw.split('/');
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (den > 0 && Number.isFinite(num / den)) {
      return Math.round((num / den) * 100) / 100;
    }
  }
  const direct = Number(raw);
  return Number.isFinite(direct) ? direct : 0;
}

export async function checkFfmpegTools(): Promise<FfmpegToolsInfo> {
  const [{ stdout: ffmpegOut }, { stdout: ffprobeOut }] = await Promise.all([
    execFileAsync('ffmpeg', ['-version']),
    execFileAsync('ffprobe', ['-version']),
  ]);

  return {
    ffmpegVersion: ffmpegOut.split('\n')[0]?.trim() ?? 'unknown',
    ffprobeVersion: ffprobeOut.split('\n')[0]?.trim() ?? 'unknown',
  };
}

export async function probeMedia(filePath: string): Promise<MediaProbeResult> {
  const [{ stdout }, fileStat] = await Promise.all([
    execFileAsync('ffprobe', [
      '-v',
      'quiet',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      filePath,
    ]),
    stat(filePath),
  ]);

  const parsed = JSON.parse(stdout) as {
    format?: { format_name?: string; duration?: string; bit_rate?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      pix_fmt?: string;
      avg_frame_rate?: string;
      r_frame_rate?: string;
      sample_rate?: string;
      channels?: number;
    }>;
  };

  const videoStream = parsed.streams?.find((s) => s.codec_type === 'video');
  const audioStream = parsed.streams?.find((s) => s.codec_type === 'audio');

  return {
    filePath,
    fileSizeBytes: fileStat.size,
    formatName: parsed.format?.format_name ?? 'unknown',
    durationSeconds: Number(parsed.format?.duration ?? 0),
    bitRate: Number(parsed.format?.bit_rate ?? 0),
    video: videoStream
      ? {
          codec: videoStream.codec_name ?? 'unknown',
          width: videoStream.width ?? 0,
          height: videoStream.height ?? 0,
          pixFmt: videoStream.pix_fmt ?? 'unknown',
          fps: parseFrameRate(videoStream.avg_frame_rate || videoStream.r_frame_rate),
        }
      : null,
    audio: audioStream
      ? {
          codec: audioStream.codec_name ?? 'unknown',
          sampleRate: Number(audioStream.sample_rate ?? 0),
          channels: audioStream.channels ?? 0,
        }
      : null,
  };
}

/**
 * Validates an imported local .wav or .mp3 audio file and returns its probed metadata.
 */
export async function validateImportedAudioFile(filePath: string): Promise<MediaProbeResult> {
  const ext = path.extname(filePath).toLowerCase();
  if (!SUPPORTED_AUDIO_EXTS.has(ext)) {
    throw new Error(
      `Formato de audio no soportado ("${ext}"). Solo se permiten archivos .wav y .mp3.`,
    );
  }
  if (!existsSync(filePath)) {
    throw new Error(`El archivo de audio importado no existe: ${filePath}`);
  }
  const probed = await probeMedia(filePath);
  if (!probed.audio || probed.durationSeconds <= 0) {
    throw new Error(`El archivo "${filePath}" no contiene una pista de audio válida.`);
  }
  return probed;
}

/**
 * Post-processes a rendered MP4 with FFmpeg:
 * - Normalizes video stream to standard TV-range yuv420p H.264 High Profile
 * - Mixes optional imported narration (.wav/.mp3) + background music with loudness normalization
 * - Or attaches a clean silent stereo AAC 48kHz audio track when no audio is supplied
 * - Moves moov atom to the front (+faststart) for instant streaming playback
 */
export async function finalizeSocialMp4(
  inputPath: string,
  outputPath: string,
  options: FinalizeMp4Options = {},
): Promise<MediaProbeResult> {
  const inputProbe = await probeMedia(inputPath);
  const normalizeYuv420p = options.normalizeYuv420p ?? true;
  const targetLufs = options.normalizeLoudnessLufs ?? -14;
  const musicVolDb = options.musicVolumeDb ?? -18;

  const hasNarration = Boolean(options.narrationAudioPath && existsSync(options.narrationAudioPath));
  const hasMusic = Boolean(options.musicAudioPath && existsSync(options.musicAudioPath));

  const args: string[] = ['-y', '-i', inputPath];

  if (hasNarration) {
    args.push('-i', options.narrationAudioPath!);
  }
  if (hasMusic) {
    args.push('-stream_loop', '-1', '-i', options.musicAudioPath!);
  }

  const videoArgs = normalizeYuv420p
    ? [
        '-c:v',
        'libx264',
        '-profile:v',
        'high',
        '-level:v',
        '4.1',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '18',
        '-preset',
        'veryfast',
      ]
    : ['-c:v', 'copy'];

  if (hasNarration && hasMusic) {
    // 0: video, 1: narration, 2: looped music -> split narration for sidechain ducking & final mix, normalize to -14 LUFS
    args.push(
      '-filter_complex',
      `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,apad,asplit=2[narr_sc][narr_mix];[2:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${musicVolDb}dB[bg];[bg][narr_sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=250[ducked];[narr_mix][ducked]amix=inputs=2:duration=first:normalize=0:dropout_transition=2,loudnorm=I=${targetLufs}:TP=-1.5:LRA=11[aout]`,
      '-map',
      '0:v:0',
      '-map',
      '[aout]',
      ...videoArgs,
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-shortest',
    );
  } else if (hasNarration) {
    args.push(
      '-filter_complex',
      `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,apad,loudnorm=I=${targetLufs}:TP=-1.5:LRA=11[aout]`,
      '-map',
      '0:v:0',
      '-map',
      '[aout]',
      ...videoArgs,
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-shortest',
    );
  } else if (hasMusic) {
    args.push(
      '-filter_complex',
      `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${musicVolDb}dB,loudnorm=I=${targetLufs}:TP=-1.5:LRA=11[aout]`,
      '-map',
      '0:v:0',
      '-map',
      '[aout]',
      ...videoArgs,
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-shortest',
    );
  } else if (!inputProbe.audio) {
    args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');
    args.push('-map', '0:v:0', '-map', '1:a:0');
    args.push(...videoArgs);
    args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  } else {
    args.push('-map', '0:v:0', '-map', '0:a:0', ...videoArgs, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
  }

  args.push('-movflags', '+faststart', outputPath);

  await execFileAsync('ffmpeg', args);
  return probeMedia(outputPath);
}

/**
 * Extracts a PNG thumbnail at the requested timestamp (in seconds).
 */
export async function extractThumbnail(
  inputPath: string,
  outputPngPath: string,
  timestampSeconds = 1.5,
): Promise<void> {
  await execFileAsync('ffmpeg', [
    '-y',
    '-ss',
    String(timestampSeconds),
    '-i',
    inputPath,
    '-frames:v',
    '1',
    '-q:v',
    '2',
    outputPngPath,
  ]);
}

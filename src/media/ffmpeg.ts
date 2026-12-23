import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { stat } from 'node:fs/promises';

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
 * Post-processes a rendered MP4 with FFmpeg:
 * - Ensures H.264 yuv420p stream compatibility
 * - Adds a clean silent stereo AAC 48kHz audio track if input has no audio
 *   (prevents rejections on social platforms like Reels/TikTok/Shorts)
 * - Moves moov atom to the front (+faststart) for instant streaming playback
 */
export async function finalizeSocialMp4(
  inputPath: string,
  outputPath: string,
): Promise<MediaProbeResult> {
  const inputProbe = await probeMedia(inputPath);

  const args: string[] = ['-y', '-i', inputPath];

  if (!inputProbe.audio) {
    args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000');
    args.push('-map', '0:v:0', '-map', '1:a:0');
    args.push('-c:v', 'copy');
    args.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
  } else {
    args.push('-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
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

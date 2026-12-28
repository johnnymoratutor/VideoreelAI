import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { probeMedia } from '../../media/ffmpeg';
import {
  type YouTubeShortsEligibility,
  youtubeShortsEligibilitySchema,
} from '../schema/youtube.schema';

/** YouTube Shorts expanded max duration to 3 minutes (180s) on Oct 15, 2024 */
export const YOUTUBE_SHORTS_MAX_DURATION_SEC = 180;
/** Recommended duration ceiling to avoid global copyright audio blocks on Shorts >60s */
export const YOUTUBE_SHORTS_RECOMMENDED_DURATION_SEC = 60;
/** Official YouTube Data API v3 upload cap is 256 GiB */
export const YOUTUBE_MAX_FILE_SIZE_MB = 256 * 1024;

export async function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

export function buildYouTubeIdempotencyKey(sourceProjectSlug: string, fileHashOrUrl: string): string {
  return createHash('sha256')
    .update(`yt-short::${sourceProjectSlug}::${fileHashOrUrl}`)
    .digest('hex')
    .slice(0, 24);
}

/**
 * Evaluates pure media probe parameters against official YouTube Shorts rules (Dec 2026):
 * - Vertical (height > width, ideally 9:16 1080x1920) or square (height === width)
 * - Duration <= 180 seconds (3 minutes)
 * - Valid video + audio stream within size limits
 */
export function evaluateShortsEligibilityFromSpecs(specs: {
  width: number;
  height: number;
  durationSec: number;
  fileSizeBytes: number;
  videoCodec?: string;
  audioCodec?: string;
  pixFmt?: string;
}): YouTubeShortsEligibility {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const fileSizeMb = Number((specs.fileSizeBytes / (1024 * 1024)).toFixed(2));
  const durationSec = Number(specs.durationSec.toFixed(2));
  const videoCodec = specs.videoCodec ?? 'unknown';
  const audioCodec = specs.audioCodec ?? 'none';
  const pixFmt = specs.pixFmt ?? 'unknown';

  const isVerticalOrSquare = specs.height > 0 && specs.width > 0 && specs.height >= specs.width;
  const ratio =
    specs.height > 0 && specs.width > 0
      ? specs.width === 1080 && specs.height === 1920
        ? '9:16'
        : specs.width === specs.height
          ? '1:1'
          : `${specs.width}:${specs.height}`
      : '0:0';

  if (specs.width <= 0 || specs.height <= 0 || durationSec <= 0) {
    reasons.push('El archivo MP4 no contiene un stream de video válido o tiene duración 0.');
    return youtubeShortsEligibilitySchema.parse({
      isEligibleShort: false,
      formatClassification: 'invalid',
      width: specs.width,
      height: specs.height,
      aspectRatio: ratio,
      durationSec,
      fileSizeMb,
      videoCodec,
      audioCodec,
      pixFmt,
      reasons,
      warnings,
    });
  }

  if (fileSizeMb > YOUTUBE_MAX_FILE_SIZE_MB) {
    reasons.push(`El archivo (${fileSizeMb} MB) supera el límite de YouTube (256 GiB).`);
  }

  if (!isVerticalOrSquare) {
    reasons.push(
      `El formato horizontal (${specs.width}×${specs.height}) se publicará como video estándar, no como Short.`,
    );
  }

  if (durationSec > YOUTUBE_SHORTS_MAX_DURATION_SEC) {
    reasons.push(
      `La duración (${durationSec}s) supera el máximo de 180s (3 min) para YouTube Shorts.`,
    );
  } else if (durationSec > YOUTUBE_SHORTS_RECOMMENDED_DURATION_SEC) {
    warnings.push(
      `Duración de ${durationSec}s (>60s): elegible como Short (hasta 3 min), pero verifica que la música no tenga reclamos de derechos porque YouTube bloquea globalmente Shorts >60s con reclamos.`,
    );
  }

  if (specs.width < 720 || specs.height < 1280) {
    warnings.push(
      `Resolución inferior a HD vertical (${specs.width}×${specs.height}); se recomienda 1080×1920.`,
    );
  }
  if (videoCodec !== 'h264') {
    warnings.push(`Códec ${videoCodec}: se recomienda H.264 (yuv420p) para procesamiento rápido.`);
  }
  if (audioCodec === 'none') {
    warnings.push('El archivo no tiene pista de audio.');
  }

  const isEligibleShort =
    isVerticalOrSquare &&
    durationSec <= YOUTUBE_SHORTS_MAX_DURATION_SEC &&
    fileSizeMb <= YOUTUBE_MAX_FILE_SIZE_MB;

  return youtubeShortsEligibilitySchema.parse({
    isEligibleShort,
    formatClassification: isEligibleShort ? 'short' : 'standard_video',
    width: specs.width,
    height: specs.height,
    aspectRatio: ratio,
    durationSec,
    fileSizeMb,
    videoCodec,
    audioCodec,
    pixFmt,
    reasons,
    warnings,
  });
}

/**
 * Inspects a real local MP4 file using ffprobe (read-only) to verify YouTube Shorts eligibility
 * without re-rendering or modifying the file.
 */
export async function validateMp4ForYouTubeShorts(
  mp4Path: string,
): Promise<{ eligibility: YouTubeShortsEligibility; sha256: string }> {
  if (!existsSync(mp4Path)) {
    throw new Error(`No se encontró el archivo MP4 reutilizable en disco: ${mp4Path}`);
  }
  const [probed, sha256] = await Promise.all([probeMedia(mp4Path), computeFileSha256(mp4Path)]);
  const eligibility = evaluateShortsEligibilityFromSpecs({
    width: probed.video?.width ?? 0,
    height: probed.video?.height ?? 0,
    durationSec: probed.durationSeconds,
    fileSizeBytes: probed.fileSizeBytes,
    videoCodec: probed.video?.codec,
    audioCodec: probed.audio?.codec,
    pixFmt: probed.video?.pixFmt,
  });
  return { eligibility, sha256 };
}

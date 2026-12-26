import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import type { LipSyncFrame } from '../../core/schemas/scene3d.schema';

/**
 * Extracts a deterministic frame-accurate lip-sync envelope (mouth openness, width, vocal energy)
 * directly from any local WAV/MP3 narration file using FFmpeg raw PCM decoding (US$0, zero external APIs).
 */
export function extractLipSyncFrames(
  audioPath: string,
  fps = 30,
  totalFrames?: number,
): LipSyncFrame[] {
  if (!fs.existsSync(audioPath)) {
    throw new Error(`Audio file not found for lip-sync extraction: ${audioPath}`);
  }

  const sampleRate = 16000;
  // Decode audio to 16 kHz mono signed 16-bit PCM directly in memory
  const pcmBuffer = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      audioPath,
      '-ac',
      '1',
      '-ar',
      String(sampleRate),
      '-f',
      's16le',
      'pipe:1',
    ],
    { maxBuffer: 64 * 1024 * 1024 },
  );

  const sampleCount = Math.floor(pcmBuffer.length / 2);
  const samples = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = pcmBuffer.readInt16LE(i * 2) / 32768;
  }

  const samplesPerFrame = sampleRate / fps;
  const computedFrames = Math.max(
    1,
    totalFrames ?? Math.ceil(sampleCount / samplesPerFrame),
  );

  const rawRms: number[] = [];
  const rawZcr: number[] = [];

  for (let f = 0; f < computedFrames; f++) {
    const start = Math.floor(f * samplesPerFrame);
    const end = Math.min(sampleCount, Math.floor((f + 1) * samplesPerFrame));
    if (start >= end) {
      rawRms.push(0);
      rawZcr.push(0);
      continue;
    }

    let sumSq = 0;
    let zeroCrossings = 0;
    let prev = samples[start] ?? 0;
    for (let i = start; i < end; i++) {
      const s = samples[i] ?? 0;
      sumSq += s * s;
      if ((s >= 0 && prev < 0) || (s < 0 && prev >= 0)) {
        zeroCrossings++;
      }
      prev = s;
    }

    const len = end - start;
    rawRms.push(Math.sqrt(sumSq / len));
    rawZcr.push(zeroCrossings / len);
  }

  // Normalize RMS using 95th percentile so loud peaks don't crush natural syllables
  const sortedRms = [...rawRms].sort((a, b) => a - b);
  const p95 = Math.max(0.015, sortedRms[Math.floor(sortedRms.length * 0.95)] ?? 0.1);
  const noiseFloor = Math.max(0.004, p95 * 0.08);

  const frames: LipSyncFrame[] = [];
  let prevOpen = 0;
  let prevWide = 0;

  for (let f = 0; f < computedFrames; f++) {
    const rms = rawRms[f] ?? 0;
    const zcr = rawZcr[f] ?? 0;

    const norm = Math.max(0, Math.min(1, (rms - noiseFloor) / (p95 - noiseFloor)));
    // Non-linear speech curve: crisp mouth closure during pauses, organic vowel excursion
    const targetOpen = norm < 0.05 ? 0 : Math.pow(norm, 0.72);
    // Higher zero-crossing rates (s, e, i consonants/front vowels) widen lips slightly;
    // lower ZCR (o, u, a open vowels) round the mouth
    const zcrFactor = Math.max(0, Math.min(1, (zcr - 0.04) / 0.18));
    const targetWide = norm < 0.05 ? 0.15 : 0.25 + zcrFactor * 0.65;

    // Fast attack (0.68), smooth natural release (0.42) for lifelike jaw inertia
    const smoothOpen =
      targetOpen > prevOpen
        ? prevOpen * 0.32 + targetOpen * 0.68
        : prevOpen * 0.58 + targetOpen * 0.42;
    const smoothWide = prevWide * 0.55 + targetWide * 0.45;

    prevOpen = smoothOpen;
    prevWide = smoothWide;

    frames.push({
      open: Number(smoothOpen.toFixed(3)),
      wide: Number(smoothWide.toFixed(3)),
      energy: Number(norm.toFixed(3)),
    });
  }

  return frames;
}

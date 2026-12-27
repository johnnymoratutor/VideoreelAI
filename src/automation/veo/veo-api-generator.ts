import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const execFileAsync = promisify(execFile);

export const VEO_MODELS = [
  'veo-3.0-fast-generate-001',
  'veo-3.0-generate-001',
  'veo-2.0-generate-001',
] as const;

export type VeoModelId = (typeof VEO_MODELS)[number];

export const VeoGenerationRequestSchema = z.object({
  prompt: z.string().min(10, 'El prompt de animación debe tener al menos 10 caracteres.'),
  referenceImagePath: z.string().min(1).optional(),
  model: z.enum(VEO_MODELS).default('veo-3.0-fast-generate-001'),
  aspectRatio: z.enum(['9:16', '16:9']).default('9:16'),
  durationSeconds: z.number().int().min(4).max(8).default(8),
  negativePrompt: z
    .string()
    .default(
      'watermark, text overlay, subtitles, distorted hands, extra fingers, uncanny face, low quality, blurry, flat 2d cartoon',
    ),
  outputSlug: z
    .string()
    .min(2)
    .regex(/^[a-zA-Z0-9_-]+$/, 'outputSlug solo acepta letras, números, guiones y guion bajo.'),
  rawOutputDir: z.string().default(path.resolve('projects', 'veo-generated')),
  publicClipsDir: z.string().default(path.resolve('public', 'clips')),
  stripAudio: z.boolean().default(true),
  targetFps: z.number().int().min(24).max(60).default(30),
  dryRun: z.boolean().default(false),
  confirmCost: z.boolean().default(false),
  pollIntervalMs: z.number().int().min(2000).max(30000).default(8000),
  maxWaitMs: z.number().int().min(30000).max(600000).default(360000),
});

export type VeoGenerationRequest = z.input<typeof VeoGenerationRequestSchema>;
export type ParsedVeoGenerationRequest = z.output<typeof VeoGenerationRequestSchema>;

export interface VeoGenerationResult {
  mode: 'dry-run' | 'live';
  ok: boolean;
  model: VeoModelId;
  durationSeconds: number;
  aspectRatio: '9:16' | '16:9';
  estimatedCostUsd: number;
  hasApiKey: boolean;
  referenceImageResolved?: string;
  rawMp4Path: string;
  silentClipPath: string;
  remotionRelativeSrc: string;
  operationName?: string;
}

/**
 * Approximate Google Veo API cost estimator (USD) so the user always sees
 * transparent pricing before authorizing a live video generation call.
 */
export function estimateVeoClipCostUsd(
  model: VeoModelId,
  durationSeconds: number,
): number {
  const ratePerSecondUsd: Record<VeoModelId, number> = {
    'veo-3.0-fast-generate-001': 0.15,
    'veo-3.0-generate-001': 0.4,
    'veo-2.0-generate-001': 0.35,
  };
  return Number((ratePerSecondUsd[model] * durationSeconds).toFixed(2));
}

export function resolveGeminiApiKey(override?: string): string | undefined {
  const candidate = override ?? process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
  if (!candidate || !candidate.trim()) return undefined;
  return candidate.trim();
}

function inferImageMimeType(filePath: string): 'image/jpeg' | 'image/png' | 'image/webp' {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

async function normalizeClipForRemotion(
  rawMp4Path: string,
  silentClipPath: string,
  stripAudio: boolean,
  targetFps: number,
): Promise<void> {
  mkdirSync(path.dirname(silentClipPath), { recursive: true });
  const args = ['-y', '-i', rawMp4Path];
  if (stripAudio) {
    args.push('-an');
  } else {
    args.push('-c:a', 'aac', '-ar', '48000', '-ac', '2');
  }
  args.push(
    '-r',
    String(targetFps),
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '17',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    silentClipPath,
  );
  await execFileAsync('ffmpeg', args);
}

/**
 * Generates an animated 3D/Pixar video clip directly from this workspace using
 * the official Google @google/genai Veo API (Text-to-Video or Image-to-Video),
 * then automatically strips native audio and normalizes to 30fps yuv420p for Remotion.
 *
 * Protected by strict zero-cost guardrails: requires dryRun=true OR confirmCost=true + GEMINI_API_KEY.
 */
export async function generateVeoAnimatedClip(
  rawRequest: VeoGenerationRequest,
  apiKeyOverride?: string,
): Promise<VeoGenerationResult> {
  const req: ParsedVeoGenerationRequest = VeoGenerationRequestSchema.parse(rawRequest);
  const estimatedCostUsd = estimateVeoClipCostUsd(req.model, req.durationSeconds);
  const apiKey = resolveGeminiApiKey(apiKeyOverride);

  let referenceImageResolved: string | undefined;
  if (req.referenceImagePath) {
    const absImg = path.resolve(req.referenceImagePath);
    if (!existsSync(absImg)) {
      throw new Error(`No se encontró la imagen de referencia para Veo: ${absImg}`);
    }
    referenceImageResolved = absImg;
  }

  const rawMp4Path = path.join(req.rawOutputDir, `${req.outputSlug}-raw.mp4`);
  const silentFileName = `${req.outputSlug}${req.stripAudio ? '-silent' : ''}.mp4`;
  const silentClipPath = path.join(req.publicClipsDir, silentFileName);
  const remotionRelativeSrc = `clips/${silentFileName}`;

  if (req.dryRun) {
    return {
      mode: 'dry-run',
      ok: true,
      model: req.model,
      durationSeconds: req.durationSeconds,
      aspectRatio: req.aspectRatio,
      estimatedCostUsd,
      hasApiKey: Boolean(apiKey),
      referenceImageResolved,
      rawMp4Path,
      silentClipPath,
      remotionRelativeSrc,
    };
  }

  if (!req.confirmCost) {
    throw new Error(
      `Protección de presupuesto activa: generar un clip de ${req.durationSeconds}s con ${req.model} tiene un costo estimado de ~US$${estimatedCostUsd.toFixed(2)}. Pasa --confirm-cost (o confirmCost: true) para autorizar la llamada real.`,
    );
  }

  if (!apiKey) {
    throw new Error(
      'Falta la variable segura GEMINI_API_KEY. Guárdala con la tarjeta de credenciales para generar animaciones con Google Veo directamente desde este espacio.',
    );
  }

  const ai = new GoogleGenAI({ apiKey });

  const imagePayload = referenceImageResolved
    ? {
        imageBytes: readFileSync(referenceImageResolved).toString('base64'),
        mimeType: inferImageMimeType(referenceImageResolved),
      }
    : undefined;

  let operation = await ai.models.generateVideos({
    model: req.model,
    prompt: req.prompt,
    ...(imagePayload ? { image: imagePayload } : {}),
    config: {
      aspectRatio: req.aspectRatio,
      durationSeconds: req.durationSeconds,
      numberOfVideos: 1,
      negativePrompt: req.negativePrompt,
      personGeneration: 'allow_adult',
    },
  });

  const startedAt = Date.now();
  while (!operation.done) {
    if (Date.now() - startedAt > req.maxWaitMs) {
      throw new Error(
        `Tiempo de espera agotado (${Math.round(req.maxWaitMs / 1000)}s) esperando la operación Veo ${operation.name ?? ''}.`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, req.pollIntervalMs));
    operation = await ai.operations.getVideosOperation({ operation });
  }

  if (operation.error) {
    throw new Error(`Google Veo API devolvió un error: ${JSON.stringify(operation.error)}`);
  }

  const generatedVideo = operation.response?.generatedVideos?.[0]?.video;
  if (!generatedVideo) {
    const reasons = operation.response?.raiMediaFilteredReasons?.join('; ');
    throw new Error(
      `Google Veo no devolvió ningún archivo de video${reasons ? ` (filtro RAI: ${reasons})` : ''}.`,
    );
  }

  mkdirSync(req.rawOutputDir, { recursive: true });
  if (generatedVideo.videoBytes) {
    writeFileSync(rawMp4Path, Buffer.from(generatedVideo.videoBytes, 'base64'));
  } else {
    await ai.files.download({
      file: generatedVideo,
      downloadPath: rawMp4Path,
    });
  }

  await normalizeClipForRemotion(
    rawMp4Path,
    silentClipPath,
    req.stripAudio,
    req.targetFps,
  );

  return {
    mode: 'live',
    ok: true,
    model: req.model,
    durationSeconds: req.durationSeconds,
    aspectRatio: req.aspectRatio,
    estimatedCostUsd,
    hasApiKey: true,
    referenceImageResolved,
    rawMp4Path,
    silentClipPath,
    remotionRelativeSrc,
    operationName: operation.name,
  };
}

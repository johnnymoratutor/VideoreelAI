import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { probeMedia } from '../../media/ffmpeg';
import {
  type EditorialConfig,
  type ScheduledPostItem,
} from '../schema/automation.schema';
import { type InstagramPublisher, type PublishAttemptResult } from './publisher';

export interface MakeWebhookPayload {
  test: boolean;
  dryRun: boolean;
  postId: string;
  idempotencyKey: string;
  igHandle: string;
  category: string;
  title: string;
  caption: string;
  videoUrl: string;
  scheduledIso: string;
  scheduledLocalLabel: string;
  durationSec?: number;
}

export interface ParsedCloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

function readSecretFromDotEnvLocal(key: string): string | undefined {
  const envFile = path.resolve(process.cwd(), '.env.local');
  if (!existsSync(envFile)) return undefined;
  const lines = readFileSync(envFile, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (trimmed.startsWith(`${key}=`)) {
      return trimmed.slice(key.length + 1).trim().replace(/^["']|["']$/g, '');
    }
  }
  return undefined;
}

export function resolveCloudinaryUrl(override?: string): string | undefined {
  const candidate = override ?? process.env.CLOUDINARY_URL;
  if (candidate && !/<|>|your_api_key|your_api_secret/i.test(candidate)) {
    return candidate;
  }
  return readSecretFromDotEnvLocal('CLOUDINARY_URL') ?? candidate;
}

/**
 * Parses standard Cloudinary API Environment Variable:
 * cloudinary://<api_key>:<api_secret>@<cloud_name>
 */
export function parseCloudinaryUrl(rawUrl: string): ParsedCloudinaryCredentials {
  const trimmed = rawUrl.trim().replace(/^CLOUDINARY_URL=/i, '').trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(
      'Formato inválido de CLOUDINARY_URL. Debe lucir como: cloudinary://API_KEY:API_SECRET@CLOUD_NAME',
    );
  }
  const cloudName = parsed.hostname;
  const apiKey = decodeURIComponent(parsed.username);
  const apiSecret = decodeURIComponent(parsed.password);
  if (parsed.protocol !== 'cloudinary:' || !cloudName || !apiKey || !apiSecret) {
    throw new Error(
      'CLOUDINARY_URL incompleta. Copia la línea completa desde Cloudinary Dashboard -> API Keys (cloudinary://API_KEY:API_SECRET@CLOUD_NAME).',
    );
  }
  return { cloudName, apiKey, apiSecret };
}

/**
 * Verifies Cloudinary credentials via official /ping endpoint (0 credits consumed).
 */
export async function verifyCloudinaryConnection(
  rawUrl = resolveCloudinaryUrl(),
): Promise<{ ok: boolean; cloudName: string; status: number; detail: string }> {
  if (!rawUrl) {
    throw new Error('Falta la variable segura CLOUDINARY_URL.');
  }
  const { cloudName, apiKey, apiSecret } = parseCloudinaryUrl(rawUrl);
  const basicAuth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/ping`, {
    headers: { Authorization: `Basic ${basicAuth}` },
  });
  const text = await res.text();
  return { ok: res.ok, cloudName, status: res.status, detail: text.slice(0, 160) };
}

/**
 * Uploads an MP4 video to Cloudinary (Free Plan compatible, direct HTTPS CDN .mp4 URL
 * accepted by Make.com and Meta Instagram Reels API) using native SHA-1 signed upload.
 */
export async function uploadMp4ToCloudinary(
  mp4Path: string,
  publicIdBase: string,
  rawUrl = resolveCloudinaryUrl(),
): Promise<{ publicId: string; secureUrl: string; bytes: number }> {
  if (!rawUrl) {
    throw new Error('Falta la variable segura CLOUDINARY_URL.');
  }
  const { cloudName, apiKey, apiSecret } = parseCloudinaryUrl(rawUrl);
  const folder = 'fotoaprendizaje-reels';
  const safePublicId = publicIdBase.replace(/[^a-zA-Z0-9_-]/g, '-');
  const timestamp = String(Math.floor(Date.now() / 1000));

  // Cloudinary signature: alphabetical params joined with '&' + apiSecret, hashed with SHA-1
  const paramsToSign = `folder=${folder}&overwrite=true&public_id=${safePublicId}&timestamp=${timestamp}`;
  const signature = createHash('sha1').update(`${paramsToSign}${apiSecret}`).digest('hex');

  const mp4Bytes = await readFile(mp4Path);
  const form = new FormData();
  form.append('file', new Blob([mp4Bytes], { type: 'video/mp4' }), `${safePublicId}.mp4`);
  form.append('api_key', apiKey);
  form.append('timestamp', timestamp);
  form.append('folder', folder);
  form.append('overwrite', 'true');
  form.append('public_id', safePublicId);
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/video/upload`, {
    method: 'POST',
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Cloudinary rechazó la subida del MP4 (${res.status}): ${errText.slice(0, 240)}`);
  }

  const data = (await res.json()) as {
    public_id?: string;
    secure_url?: string;
    bytes?: number;
  };
  if (!data.secure_url) {
    throw new Error('Cloudinary no devolvió una URL HTTPS (secure_url) válida.');
  }

  return {
    publicId: data.public_id ?? `${folder}/${safePublicId}`,
    secureUrl: data.secure_url,
    bytes: data.bytes ?? mp4Bytes.byteLength,
  };
}

/**
 * Uploads an MP4 to WordPress Media Library (e.g. fotoaprendizaje.com) when explicitly
 * authorized via WP_USERNAME + WP_APP_PASSWORD to obtain a direct public HTTPS URL
 * that Instagram/Make.com can download reliably (Google Drive links are rejected by Meta).
 */
export async function uploadMp4ToWordPressMedia(
  mp4Path: string,
  filenameOverride?: string,
): Promise<{ mediaId: number; sourceUrl: string }> {
  const wpSite = (process.env.WP_SITE_URL || 'https://fotoaprendizaje.com').replace(/\/$/, '');
  const wpUser = process.env.WP_USERNAME;
  const wpPass = process.env.WP_APP_PASSWORD;

  if (!wpUser || !wpPass) {
    throw new Error(
      'Faltan WP_USERNAME o WP_APP_PASSWORD para hospedar el MP4 en WordPress. También puedes usar CLOUDINARY_URL o INSTAGRAM_PUBLIC_VIDEO_BASE_URL.',
    );
  }

  const fileName = filenameOverride || path.basename(mp4Path);
  const bytes = await readFile(mp4Path);
  const basicAuth = Buffer.from(`${wpUser}:${wpPass}`).toString('base64');

  const res = await fetch(`${wpSite}/wp-json/wp/v2/media`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Content-Type': 'video/mp4',
    },
    body: bytes,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`WordPress Media rechazó la subida del MP4 (${res.status}): ${errText.slice(0, 220)}`);
  }

  const data = (await res.json()) as { id?: number; source_url?: string };
  if (!data.id || !data.source_url) {
    throw new Error('WordPress Media no devolvió source_url válido para el MP4.');
  }

  return { mediaId: data.id, sourceUrl: data.source_url };
}

/**
 * Sends a safe non-publishing structure test payload to the Make.com Custom Webhook
 * so Make automatically learns the exact JSON schema (videoUrl, caption, title, igHandle, etc.).
 */
export async function sendMakeWebhookSchemaTest(
  webhookUrl = process.env.MAKE_WEBHOOK_URL,
): Promise<{ ok: boolean; status: number; responseText: string }> {
  if (!webhookUrl) {
    throw new Error(
      'Falta la variable segura MAKE_WEBHOOK_URL. Guarda la URL del Custom Webhook de Make.com mediante la tarjeta segura de credenciales.',
    );
  }

  const samplePayload: MakeWebhookPayload = {
    test: true,
    dryRun: true,
    postId: 'test-schema-fotoaprendizaje',
    idempotencyKey: 'dryrun-schema-test-0001',
    igHandle: '@fotoaprendizaje',
    category: 'camaras',
    title: 'Prueba de conexión FotoAprendizaje Motion AI (NO PUBLICAR)',
    caption:
      'Mensaje de prueba de estructura para conectar Make.com con FotoAprendizaje Motion AI. No publicar en Instagram.',
    videoUrl: 'https://fotoaprendizaje.com/wp-content/uploads/sample-test-reel.mp4',
    scheduledIso: new Date().toISOString(),
    scheduledLocalLabel: 'Prueba de estructura (RD · UTC-4)',
    durationSec: 49.2,
  };

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(samplePayload),
  });
  const responseText = await res.text();
  return { ok: res.ok, status: res.status, responseText };
}

/**
 * Official Make.com Partner Webhook Publisher (Phase 4B alternative).
 * Strictly locked behind INSTAGRAM_PUBLISH_MODE=live + secure MAKE_WEBHOOK_URL.
 * Make.com holds the certified Meta OAuth connection to @fotoaprendizaje and runs
 * the official "Instagram for Business -> Create a Reel Post" module.
 */
export class MakeWebhookReelsPublisher implements InstagramPublisher {
  public readonly mode = 'live' as const;

  public async publishReel(
    post: ScheduledPostItem,
    config: EditorialConfig,
  ): Promise<PublishAttemptResult> {
    const stepsLog: string[] = [];

    if (process.env.INSTAGRAM_PUBLISH_MODE !== 'live' || config.publishMode !== 'live') {
      throw new Error(
        'Publicación real bloqueada por seguridad. Configura INSTAGRAM_PUBLISH_MODE=live solo cuando autorices publicar en @fotoaprendizaje.',
      );
    }

    const webhookUrl = process.env.MAKE_WEBHOOK_URL;
    if (!webhookUrl) {
      throw new Error(
        'Falta la variable segura MAKE_WEBHOOK_URL. Nunca guardes la URL del webhook en el código.',
      );
    }

    if (post.publishedMediaId) {
      throw new Error(
        `Protección anti-duplicados: este ítem ya fue publicado (${post.publishedMediaId}).`,
      );
    }

    if (!post.mp4Path || !existsSync(post.mp4Path)) {
      throw new Error(`No existe el archivo MP4 para publicar: ${post.mp4Path ?? '(sin ruta)'}`);
    }

    const st = await stat(post.mp4Path);
    const probed = await probeMedia(post.mp4Path);
    if (
      probed.video?.codec !== 'h264' ||
      probed.video?.width !== 1080 ||
      probed.video?.height !== 1920 ||
      probed.video?.pixFmt !== 'yuv420p'
    ) {
      throw new Error(`MP4 fuera de estándar Reels 1080×1920 H.264 yuv420p.`);
    }
    if (post.copy.fullCaption.length > 2200) {
      throw new Error(`El copy excede los 2200 caracteres permitidos por Instagram.`);
    }
    stepsLog.push(
      `Validación MP4 OK: 1080×1920 H.264 · ${probed.durationSeconds.toFixed(1)}s · ${(st.size / 1024 / 1024).toFixed(2)} MB`,
    );

    // Resolve public HTTPS videoUrl required by Instagram Reels API via Make.com
    let videoUrl: string;
    const cloudinaryUrl = resolveCloudinaryUrl();
    if (cloudinaryUrl) {
      const uploaded = await uploadMp4ToCloudinary(post.mp4Path, post.projectSlug, cloudinaryUrl);
      videoUrl = uploaded.secureUrl;
      stepsLog.push(`MP4 subido a Cloudinary CDN (${uploaded.publicId}): ${videoUrl}`);
    } else if (process.env.INSTAGRAM_PUBLIC_VIDEO_BASE_URL) {
      videoUrl = `${process.env.INSTAGRAM_PUBLIC_VIDEO_BASE_URL.replace(/\/$/, '')}/${post.projectSlug}-9x16.mp4`;
      stepsLog.push(`URL pública resuelta vía INSTAGRAM_PUBLIC_VIDEO_BASE_URL: ${videoUrl}`);
    } else if (process.env.WP_USERNAME && process.env.WP_APP_PASSWORD) {
      const uploaded = await uploadMp4ToWordPressMedia(
        post.mp4Path,
        `${post.projectSlug}-9x16.mp4`,
      );
      videoUrl = uploaded.sourceUrl;
      stepsLog.push(`MP4 hospedado en WordPress Media (ID ${uploaded.mediaId}): ${videoUrl}`);
    } else {
      throw new Error(
        'Make.com/Instagram requiere una URL HTTPS pública directa para el MP4 (Google Drive no es aceptado por Meta). Configura CLOUDINARY_URL, INSTAGRAM_PUBLIC_VIDEO_BASE_URL o WordPress Media.',
      );
    }

    const payload: MakeWebhookPayload = {
      test: false,
      dryRun: false,
      postId: post.id,
      idempotencyKey: post.idempotencyKey,
      igHandle: config.igHandle,
      category: post.category,
      title: post.topicTitle,
      caption: post.copy.fullCaption,
      videoUrl,
      scheduledIso: post.scheduledIso,
      scheduledLocalLabel: post.scheduledLocalLabel,
      durationSec: Number(probed.durationSeconds.toFixed(2)),
    };

    let lastError = 'Error enviando Reel a Make.com';
    for (let attempt = 1; attempt <= config.maxRetries; attempt += 1) {
      try {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const bodyText = await res.text();
        if (!res.ok) {
          throw new Error(`Make.com respondió HTTP ${res.status}: ${bodyText.slice(0, 200)}`);
        }

        let mediaId = `make-${post.idempotencyKey.slice(0, 12)}`;
        let permalink: string | undefined;
        try {
          const parsed = JSON.parse(bodyText) as { id?: string; mediaId?: string; permalink?: string };
          if (parsed.mediaId || parsed.id) mediaId = String(parsed.mediaId ?? parsed.id);
          if (parsed.permalink) permalink = parsed.permalink;
        } catch {
          // Make default webhook response is plain text "Accepted"
        }

        stepsLog.push(`Webhook Make.com ejecutado con éxito (HTTP ${res.status}): ${bodyText.slice(0, 80)}`);
        return {
          mode: 'live',
          success: true,
          mediaId,
          permalink,
          publishedAt: new Date().toISOString(),
          attemptsUsed: attempt,
          stepsLog,
        };
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        stepsLog.push(`Intento ${attempt}/${config.maxRetries} fallido: ${lastError}`);
        if (attempt < config.maxRetries) {
          await new Promise((r) => setTimeout(r, attempt * 2000));
        }
      }
    }

    return {
      mode: 'live',
      success: false,
      attemptsUsed: config.maxRetries,
      error: lastError,
      stepsLog,
    };
  }
}

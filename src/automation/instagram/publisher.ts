import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { probeMedia } from '../../media/ffmpeg';
import {
  type EditorialConfig,
  type ScheduledPostItem,
} from '../schema/automation.schema';
import { readSavedConnectionReport } from './connect';
import { MakeWebhookReelsPublisher } from './make-publisher';

export interface PublishAttemptResult {
  mode: 'dry-run' | 'live';
  success: boolean;
  mediaId?: string;
  containerId?: string;
  permalink?: string;
  publishedAt?: string;
  attemptsUsed: number;
  error?: string;
  stepsLog: string[];
}

export interface InstagramPublisher {
  readonly mode: 'dry-run' | 'live';
  publishReel(post: ScheduledPostItem, config: EditorialConfig): Promise<PublishAttemptResult>;
}

const MAX_META_REEL_BYTES = 300 * 1024 * 1024; // 300 MB Meta Reels API cap

async function validateReelMediaForMeta(post: ScheduledPostItem): Promise<string[]> {
  const checks: string[] = [];
  if (!post.mp4Path || !existsSync(post.mp4Path)) {
    throw new Error(`No existe el archivo MP4 para publicar: ${post.mp4Path ?? '(sin ruta)'}`);
  }
  const st = await stat(post.mp4Path);
  if (st.size <= 0 || st.size > MAX_META_REEL_BYTES) {
    throw new Error(`Tamaño de MP4 fuera del límite oficial de Meta (<= 300 MB): ${st.size} bytes.`);
  }
  const probed = await probeMedia(post.mp4Path);
  if (
    probed.video?.codec !== 'h264' ||
    probed.video?.width !== 1080 ||
    probed.video?.height !== 1920 ||
    probed.video?.pixFmt !== 'yuv420p'
  ) {
    throw new Error(
      `El MP4 no cumple el estándar 1080×1920 H.264 yuv420p exigido por Reels (${JSON.stringify(probed.video)}).`,
    );
  }
  if (probed.durationSeconds < 3 || probed.durationSeconds > 900) {
    throw new Error(`Duración fuera de rango Reels (3s–900s): ${probed.durationSeconds}s.`);
  }
  if (post.copy.fullCaption.length > 2200) {
    throw new Error(`El copy excede el máximo de 2200 caracteres de Instagram (${post.copy.fullCaption.length}).`);
  }

  checks.push(
    `Validación MP4 OK: 1080×1920 H.264 yuv420p · ${probed.durationSeconds.toFixed(1)}s · ${(st.size / 1024 / 1024).toFixed(2)} MB`,
  );
  checks.push(`Validación Copy OK: ${post.copy.fullCaption.length}/2200 caracteres`);
  return checks;
}

/**
 * Zero-cost sandbox publisher (default in Phase 4A).
 * Executes all real local MP4/caption/idempotency validations and simulates Meta's 3-step Reels flow
 * without making any external network call or touching the user's real Instagram account.
 */
export class DryRunInstagramPublisher implements InstagramPublisher {
  public readonly mode = 'dry-run' as const;

  public async publishReel(
    post: ScheduledPostItem,
    config: EditorialConfig,
  ): Promise<PublishAttemptResult> {
    const stepsLog: string[] = [];
    try {
      const checks = await validateReelMediaForMeta(post);
      stepsLog.push(...checks);
      const containerId = `dryrun-container-${post.idempotencyKey.slice(0, 10)}`;
      const mediaId = `dryrun-media-${post.idempotencyKey.slice(0, 12)}`;
      stepsLog.push(
        `[DRY-RUN] Paso 1/3: Contenedor simulado (${config.loginRoute}) -> ${containerId}`,
      );
      stepsLog.push('[DRY-RUN] Paso 2/3: Estado contenedor simulado -> FINISHED');
      stepsLog.push(
        `[DRY-RUN] Paso 3/3: Publicación simulada en ${config.igHandle} -> ${mediaId} (0 llamadas externas · US$0.00)`,
      );

      return {
        mode: 'dry-run',
        success: true,
        containerId,
        mediaId,
        permalink: `https://www.instagram.com/reel/DRYRUN-${post.idempotencyKey.slice(0, 8)}/`,
        publishedAt: new Date().toISOString(),
        attemptsUsed: 1,
        stepsLog,
      };
    } catch (err) {
      return {
        mode: 'dry-run',
        success: false,
        attemptsUsed: 1,
        error: err instanceof Error ? err.message : String(err),
        stepsLog,
      };
    }
  }
}

/**
 * Official Meta Graph API v27.0 Reels Publisher (Phase 4B).
 * Strictly locked behind INSTAGRAM_PUBLISH_MODE=live + secure environment tokens.
 * Supports Route A (Facebook Login for Business + Resumable Upload to rupload.facebook.com)
 * and Route B (public HTTPS video_url) with quota checks and controlled exponential retries.
 */
export class MetaGraphReelsPublisher implements InstagramPublisher {
  public readonly mode = 'live' as const;
  private readonly apiVersion = process.env.META_GRAPH_API_VERSION || 'v27.0';

  public async publishReel(
    post: ScheduledPostItem,
    config: EditorialConfig,
  ): Promise<PublishAttemptResult> {
    const stepsLog: string[] = [];

    // Hard security gate: refuse to publish unless explicitly authorized in env AND config
    if (process.env.INSTAGRAM_PUBLISH_MODE !== 'live' || config.publishMode !== 'live') {
      throw new Error(
        'Publicación real bloqueada por seguridad. Configura INSTAGRAM_PUBLISH_MODE=live solo cuando autorices publicar en tu cuenta.',
      );
    }

    const savedConn = await readSavedConnectionReport();
    const igUserId = process.env.INSTAGRAM_IG_USER_ID || savedConn?.igUserId;
    const accessToken = process.env.INSTAGRAM_ACCESS_TOKEN;
    if (!igUserId || !accessToken) {
      throw new Error(
        'Faltan credenciales seguras en variables de entorno (INSTAGRAM_ACCESS_TOKEN y conexión verificada con @fotoaprendizaje). Nunca guardes tokens en el código.',
      );
    }

    if (post.publishedMediaId) {
      throw new Error(
        `Protección anti-duplicados: este ítem ya tiene publishedMediaId=${post.publishedMediaId}.`,
      );
    }

    const checks = await validateReelMediaForMeta(post);
    stepsLog.push(...checks);

    const host =
      config.loginRoute === 'instagram-login-url'
        ? 'https://graph.instagram.com'
        : 'https://graph.facebook.com';

    const authHeaders = {
      Authorization: `Bearer ${accessToken}`,
    };

    let lastError = 'Error desconocido publicando Reel';
    for (let attempt = 1; attempt <= config.maxRetries; attempt += 1) {
      try {
        // 0. Verify 24h rolling publishing quota (50 posts / 24h)
        const limitRes = await fetch(
          `${host}/${this.apiVersion}/${igUserId}/content_publishing_limit?fields=quota_usage,config`,
          { headers: authHeaders },
        );
        const limitJson = (await limitRes.json()) as {
          data?: Array<{ quota_usage?: number; config?: { quota_total?: number } }>;
        };
        const usage = limitJson.data?.[0]?.quota_usage ?? 0;
        const total = limitJson.data?.[0]?.config?.quota_total ?? 50;
        if (usage >= total) {
          throw new Error(`Cuota diaria de Meta alcanzada (${usage}/${total} en 24 h).`);
        }
        stepsLog.push(`Cuota Meta verificada (${usage}/${total})`);

        // 1. Create Reel media container
        const createParams = new URLSearchParams({
          media_type: 'REELS',
          caption: post.copy.fullCaption,
          share_to_feed: 'true',
        });
        if (config.loginRoute === 'facebook-business-resumable') {
          createParams.set('upload_type', 'resumable');
        } else {
          const publicUrl = process.env.INSTAGRAM_PUBLIC_VIDEO_BASE_URL;
          if (!publicUrl) {
            throw new Error(
              'Ruta instagram-login-url requiere INSTAGRAM_PUBLIC_VIDEO_BASE_URL para servir video_url HTTPS público.',
            );
          }
          createParams.set(
            'video_url',
            `${publicUrl.replace(/\/$/, '')}/${post.projectSlug}-9x16.mp4`,
          );
        }

        const createRes = await fetch(`${host}/${this.apiVersion}/${igUserId}/media`, {
          method: 'POST',
          headers: authHeaders,
          body: createParams,
        });
        const createData = (await createRes.json()) as { id?: string; error?: { message?: string } };
        if (!createRes.ok || !createData.id) {
          throw new Error(createData.error?.message || `Error creando contenedor (${createRes.status})`);
        }
        const containerId = createData.id;
        stepsLog.push(`Contenedor creado: ${containerId}`);

        // 1b. Upload MP4 bytes via Meta Resumable Upload (Route A)
        if (config.loginRoute === 'facebook-business-resumable' && post.mp4Path) {
          const mp4Bytes = await readFile(post.mp4Path);
          const uploadRes = await fetch(
            `https://rupload.facebook.com/ig-api-upload/${this.apiVersion}/${containerId}`,
            {
              method: 'POST',
              headers: {
                Authorization: `OAuth ${accessToken}`,
                offset: '0',
                file_size: String(mp4Bytes.byteLength),
                'Content-Type': 'application/octet-stream',
              },
              body: mp4Bytes,
            },
          );
          if (!uploadRes.ok) {
            throw new Error(`Error subiendo MP4 resumable a Meta (${uploadRes.status})`);
          }
          stepsLog.push(`MP4 subido directamente a Meta (${mp4Bytes.byteLength} bytes)`);
        }

        // 2. Poll container processing until FINISHED
        let ready = false;
        for (let poll = 0; poll < 24; poll += 1) {
          await new Promise((r) => setTimeout(r, 5000));
          const stRes = await fetch(
            `${host}/${this.apiVersion}/${containerId}?fields=status_code,status`,
            { headers: authHeaders },
          );
          const stData = (await stRes.json()) as { status_code?: string; status?: string };
          if (stData.status_code === 'FINISHED') {
            ready = true;
            break;
          }
          if (stData.status_code === 'ERROR' || stData.status_code === 'EXPIRED') {
            throw new Error(`Meta rechazó el procesamiento del Reel: ${stData.status ?? stData.status_code}`);
          }
        }
        if (!ready) {
          throw new Error('Timeout esperando procesamiento FINISHED del contenedor en Meta.');
        }

        // 3. Publish Reel
        const pubParams = new URLSearchParams({
          creation_id: containerId,
        });
        const pubRes = await fetch(`${host}/${this.apiVersion}/${igUserId}/media_publish`, {
          method: 'POST',
          headers: authHeaders,
          body: pubParams,
        });
        const pubData = (await pubRes.json()) as { id?: string; error?: { message?: string } };
        if (!pubRes.ok || !pubData.id) {
          throw new Error(pubData.error?.message || `Error en media_publish (${pubRes.status})`);
        }
        const mediaId = pubData.id;

        // 4. Fetch official permanent permalink
        const linkRes = await fetch(
          `${host}/${this.apiVersion}/${mediaId}?fields=permalink,timestamp`,
          { headers: authHeaders },
        );
        const linkData = (await linkRes.json()) as { permalink?: string; timestamp?: string };

        stepsLog.push(`Reel publicado exitosamente: ${linkData.permalink ?? mediaId}`);
        return {
          mode: 'live',
          success: true,
          containerId,
          mediaId,
          permalink: linkData.permalink,
          publishedAt: linkData.timestamp ?? new Date().toISOString(),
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

export function createInstagramPublisher(config: EditorialConfig): InstagramPublisher {
  if (config.publishMode === 'live' && process.env.INSTAGRAM_PUBLISH_MODE === 'live') {
    if (config.loginRoute === 'make-webhook') {
      return new MakeWebhookReelsPublisher();
    }
    return new MetaGraphReelsPublisher();
  }
  return new DryRunInstagramPublisher();
}

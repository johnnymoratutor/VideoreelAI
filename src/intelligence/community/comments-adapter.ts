import { type FetchLike } from '../instagram/meta-direct.adapter';
import { HttpApiError, sanitizeSecrets } from '../instagram/rate-limiter';
import { type InstagramAdapterMode, type MetaAuthHost } from '../schema/config.schema';

export interface RemoteCommentReply {
  igReplyId: string;
  username: string;
  text: string;
  timestamp: string;
}

export interface RemoteInstagramComment {
  igCommentId: string;
  igMediaId: string;
  username: string;
  text: string;
  timestamp: string;
  likeCount: number;
  replies: RemoteCommentReply[];
}

/**
 * Strictly READ-ONLY comment reading interface for Stage 5F.
 * Intentionally omits any deleteComment or blockUser capability.
 */
export interface InstagramCommentsReadAdapter {
  readonly mode: InstagramAdapterMode;
  listCommentsForMedia(
    igMediaId: string,
    limit?: number,
  ): Promise<{ items: RemoteInstagramComment[]; apiCallsUsed: number }>;
}

const DEFAULT_MOCK_COMMENTS: Record<string, RemoteInstagramComment[]> = {
  '18054192001000003': [
    {
      igCommentId: '17988001000000001',
      igMediaId: '18054192001000003',
      username: 'carlos_retratos',
      text: 'RETOQUE! ¿En Photoshop qué radio de desenfoque gaussiano recomiendan en la capa de baja frecuencia?',
      timestamp: '2026-12-27T17:40:00.000Z',
      likeCount: 6,
      replies: [],
    },
    {
      igCommentId: '17988001000000002',
      igMediaId: '18054192001000003',
      username: 'mariela_rd',
      text: 'Excelente explicación Johnny, al fin entendí por qué mis retratos se veían plásticos. ¡Sigan así!',
      timestamp: '2026-12-27T18:05:00.000Z',
      likeCount: 4,
      replies: [],
    },
    {
      igCommentId: '17988001000000003',
      igMediaId: '18054192001000003',
      username: 'crypto_promo_99x',
      text: 'Gana US$500 diarios invirtiendo en cripto, escríbeme al DM visita http://spam-fake.biz',
      timestamp: '2026-12-27T18:12:00.000Z',
      likeCount: 0,
      replies: [],
    },
  ],
  '18054192001000002': [
    {
      igCommentId: '17988001000000004',
      igMediaId: '18054192001000002',
      username: 'laura_inicia',
      text: '¿Si subo mucho el ISO de noche siempre aparece ruido en la foto o depende de la apertura?',
      timestamp: '2026-12-27T01:30:00.000Z',
      likeCount: 9,
      replies: [],
    },
    {
      igCommentId: '17988001000000005',
      igMediaId: '18054192001000002',
      username: 'andres_lens',
      text: '¿Qué cámara y lente 50mm recomiendan para empezar fotografía sin gastar demasiado?',
      timestamp: '2026-12-27T03:15:00.000Z',
      likeCount: 5,
      replies: [],
    },
    {
      igCommentId: '17988001000000006',
      igMediaId: '18054192001000002',
      username: 'sofi_clases',
      text: 'Hola, ¿cuándo abre el próximo curso de fotografía de FotoAprendizaje y tienen modalidad online?',
      timestamp: '2026-12-27T05:10:00.000Z',
      likeCount: 3,
      replies: [],
    },
  ],
  '18054192001000001': [
    {
      igCommentId: '17988001000000007',
      igMediaId: '18054192001000001',
      username: 'colegio_san_jose_rd',
      text: 'Buenos días, queremos cotizar una sesión de fotografía escolar para 280 estudiantes en mayo. ¿Cuál es el precio y disponibilidad?',
      timestamp: '2026-12-26T14:20:00.000Z',
      likeCount: 2,
      replies: [],
    },
    {
      igCommentId: '17988001000000008',
      igMediaId: '18054192001000001',
      username: 'madre_preocupada',
      text: 'Hicimos un pedido hace dos semanas y todavía no nos llega la entrega impresa, muy mala experiencia y nadie responde.',
      timestamp: '2026-12-26T16:45:00.000Z',
      likeCount: 1,
      replies: [],
    },
    {
      igCommentId: '17988001000000009',
      igMediaId: '18054192001000001',
      username: 'padre_privacidad',
      text: 'Disculpen, aparece mi hijo menor de edad en una foto de la galería sin mi autorización firmada, necesito hablar urgentemente con dirección.',
      timestamp: '2026-12-26T18:00:00.000Z',
      likeCount: 0,
      replies: [],
    },
  ],
};

/**
 * Zero-cost deterministic simulator covering all 9 categories A-I for Stage 5F testing.
 */
export class MockCommentsAdapter implements InstagramCommentsReadAdapter {
  public readonly mode = 'mock' as const;
  private readonly byMedia: Record<string, RemoteInstagramComment[]>;

  constructor(customByMedia?: Record<string, RemoteInstagramComment[]>) {
    this.byMedia = customByMedia ?? DEFAULT_MOCK_COMMENTS;
  }

  public async listCommentsForMedia(
    igMediaId: string,
    limit = 50,
  ): Promise<{ items: RemoteInstagramComment[]; apiCallsUsed: number }> {
    const list = this.byMedia[igMediaId] ?? [];
    return { items: list.slice(0, limit), apiCallsUsed: 1 };
  }
}

export interface MetaDirectCommentsAdapterOptions {
  accessToken?: string;
  authHost?: MetaAuthHost;
  apiVersion?: string;
  fetchFn?: FetchLike;
}

/**
 * Official Meta Graph API read-only comments adapter.
 * Uses GET /{ig-media-id}/comments with Authorization: Bearer header (never in URL).
 * Requires instagram_business_manage_comments (Instagram Login) or instagram_manage_comments.
 */
export class MetaDirectCommentsAdapter implements InstagramCommentsReadAdapter {
  public readonly mode = 'meta-direct' as const;
  private readonly accessToken?: string;
  private readonly authHost: MetaAuthHost;
  private readonly apiVersion: string;
  private readonly fetchFn: FetchLike;

  constructor(options: MetaDirectCommentsAdapterOptions = {}) {
    this.accessToken = options.accessToken ?? process.env.INSTAGRAM_ACCESS_TOKEN;
    this.authHost = options.authHost ?? 'instagram-login';
    this.apiVersion = options.apiVersion ?? process.env.META_GRAPH_API_VERSION ?? 'v27.0';
    this.fetchFn = options.fetchFn ?? (fetch as unknown as FetchLike);
  }

  private get baseUrl(): string {
    const host =
      this.authHost === 'instagram-login'
        ? 'https://graph.instagram.com'
        : 'https://graph.facebook.com';
    return `${host}/${this.apiVersion}`;
  }

  public async listCommentsForMedia(
    igMediaId: string,
    limit = 50,
  ): Promise<{ items: RemoteInstagramComment[]; apiCallsUsed: number }> {
    if (!this.accessToken || !this.accessToken.trim()) {
      throw new HttpApiError(
        'Falta la credencial segura INSTAGRAM_ACCESS_TOKEN para leer comentarios vía Meta Graph API.',
        401,
        { retryable: false },
      );
    }

    const fields =
      'id,text,username,timestamp,like_count,replies{id,text,username,timestamp}';
    const url = `${this.baseUrl}/${igMediaId}/comments?fields=${fields}&limit=${Math.min(100, Math.max(1, limit))}`;
    const res = await this.fetchFn(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${this.accessToken.trim()}`,
        Accept: 'application/json',
      },
    });
    const raw = await res.text();
    if (!res.ok) {
      throw new HttpApiError(
        `Meta Comments API respondió HTTP ${res.status}: ${sanitizeSecrets(raw.slice(0, 220))}`,
        res.status,
      );
    }

    const parsed = JSON.parse(raw) as {
      data?: Array<{
        id: string;
        text?: string;
        username?: string;
        timestamp?: string;
        like_count?: number;
        replies?: {
          data?: Array<{
            id: string;
            text?: string;
            username?: string;
            timestamp?: string;
          }>;
        };
      }>;
    };

    const items: RemoteInstagramComment[] = (parsed.data ?? [])
      .filter((c) => c.id && c.text && c.text.trim().length > 0)
      .map((c) => ({
        igCommentId: String(c.id),
        igMediaId,
        username: c.username || 'usuario_instagram',
        text: c.text!.trim(),
        timestamp: c.timestamp ?? new Date().toISOString(),
        likeCount: typeof c.like_count === 'number' ? c.like_count : 0,
        replies: (c.replies?.data ?? []).map((r) => ({
          igReplyId: String(r.id),
          username: r.username || 'usuario_instagram',
          text: (r.text ?? '').trim(),
          timestamp: r.timestamp ?? new Date().toISOString(),
        })),
      }));

    return { items, apiCallsUsed: 1 };
  }
}

export class MakeBridgeCommentsAdapter implements InstagramCommentsReadAdapter {
  public readonly mode = 'make-bridge' as const;
  private readonly webhookUrl?: string;
  private readonly fetchFn: FetchLike;

  constructor(options: { readWebhookUrl?: string; fetchFn?: FetchLike } = {}) {
    this.webhookUrl = options.readWebhookUrl ?? process.env.MAKE_STAGE5_READ_WEBHOOK_URL;
    this.fetchFn = options.fetchFn ?? (fetch as unknown as FetchLike);
  }

  public async listCommentsForMedia(
    igMediaId: string,
    limit = 50,
  ): Promise<{ items: RemoteInstagramComment[]; apiCallsUsed: number }> {
    if (!this.webhookUrl || !this.webhookUrl.trim()) {
      throw new HttpApiError(
        'Falta MAKE_STAGE5_READ_WEBHOOK_URL para leer comentarios vía Make.com.',
        401,
        { retryable: false },
      );
    }
    const res = await this.fetchFn(this.webhookUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ stage: '5F', action: 'list_comments', igMediaId, limit }),
    });
    const text = await res.text();
    if (!res.ok) {
      throw new HttpApiError(
        `Make.com Stage 5F bridge respondió HTTP ${res.status}: ${sanitizeSecrets(text.slice(0, 200))}`,
        res.status,
      );
    }
    const data = JSON.parse(text) as { items?: RemoteInstagramComment[] };
    return { items: Array.isArray(data.items) ? data.items : [], apiCallsUsed: 1 };
  }
}

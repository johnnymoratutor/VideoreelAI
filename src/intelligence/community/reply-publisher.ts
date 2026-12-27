import { createHash } from 'node:crypto';
import { type FetchLike } from '../instagram/meta-direct.adapter';
import { HttpApiError, sanitizeSecrets } from '../instagram/rate-limiter';
import {
  type InstagramAdapterMode,
  type IntelligenceConfig,
  type MetaAuthHost,
} from '../schema/config.schema';

export interface PublishReplyInput {
  igCommentId: string;
  igMediaId: string;
  message: string;
  idempotencyKey: string;
}

export interface PublishReplyResult {
  publishedReplyId: string;
  publishedAt: string;
  mode: InstagramAdapterMode;
  simulated: boolean;
}

/**
 * Strictly REPLY-ONLY publisher interface.
 * Intentionally omits deleteComment or blockUser capabilities by design.
 */
export interface InstagramReplyPublishAdapter {
  readonly mode: InstagramAdapterMode;
  publishReply(input: PublishReplyInput): Promise<PublishReplyResult>;
}

/**
 * Zero-cost simulated reply publisher ($0, zero external calls) used during
 * testing and human-approval validation before live @fotoaprendizaje activation.
 */
export class MockReplyPublishAdapter implements InstagramReplyPublishAdapter {
  public readonly mode = 'mock' as const;

  public async publishReply(input: PublishReplyInput): Promise<PublishReplyResult> {
    const publishedAt = new Date().toISOString();
    const shortHash = createHash('sha256')
      .update(`${input.igCommentId}:${input.message}:${publishedAt}`)
      .digest('hex')
      .slice(0, 12);
    return {
      publishedReplyId: `mock-reply-${shortHash}`,
      publishedAt,
      mode: 'mock',
      simulated: true,
    };
  }
}

export interface MetaDirectReplyPublishOptions {
  accessToken?: string;
  authHost?: MetaAuthHost;
  apiVersion?: string;
  fetchFn?: FetchLike;
}

/**
 * Official Meta Graph API reply publisher: POST /{ig-comment-id}/replies.
 * Sends token exclusively in Authorization: Bearer header (never in URL).
 */
export class MetaDirectReplyPublishAdapter implements InstagramReplyPublishAdapter {
  public readonly mode = 'meta-direct' as const;
  private readonly accessToken?: string;
  private readonly authHost: MetaAuthHost;
  private readonly apiVersion: string;
  private readonly fetchFn: FetchLike;

  constructor(options: MetaDirectReplyPublishOptions = {}) {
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

  public async publishReply(input: PublishReplyInput): Promise<PublishReplyResult> {
    if (!this.accessToken || !this.accessToken.trim()) {
      throw new HttpApiError(
        'Falta la credencial segura INSTAGRAM_ACCESS_TOKEN para publicar respuestas vía Meta Graph API.',
        401,
        { retryable: false },
      );
    }

    const url = `${this.baseUrl}/${input.igCommentId}/replies`;
    const res = await this.fetchFn(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.accessToken.trim()}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ message: input.message }),
    });

    const raw = await res.text();
    if (!res.ok) {
      throw new HttpApiError(
        `Meta Reply API rechazó la respuesta (HTTP ${res.status}): ${sanitizeSecrets(raw.slice(0, 220))}`,
        res.status,
      );
    }

    let replyId = `meta-reply-${input.idempotencyKey.slice(0, 12)}`;
    try {
      const parsed = JSON.parse(raw) as { id?: string };
      if (parsed.id) replyId = String(parsed.id);
    } catch {
      // Keep deterministic fallback ID
    }

    return {
      publishedReplyId: replyId,
      publishedAt: new Date().toISOString(),
      mode: 'meta-direct',
      simulated: false,
    };
  }
}

export class MakeBridgeReplyPublishAdapter implements InstagramReplyPublishAdapter {
  public readonly mode = 'make-bridge' as const;
  private readonly webhookUrl?: string;
  private readonly fetchFn: FetchLike;

  constructor(options: { replyWebhookUrl?: string; fetchFn?: FetchLike } = {}) {
    this.webhookUrl = options.replyWebhookUrl ?? process.env.MAKE_STAGE5_REPLY_WEBHOOK_URL;
    this.fetchFn = options.fetchFn ?? (fetch as unknown as FetchLike);
  }

  public async publishReply(input: PublishReplyInput): Promise<PublishReplyResult> {
    if (!this.webhookUrl || !this.webhookUrl.trim()) {
      throw new HttpApiError(
        'Falta MAKE_STAGE5_REPLY_WEBHOOK_URL para publicar respuestas vía Make.com (nunca reutiliza MAKE_WEBHOOK_URL de Etapa 4).',
        401,
        { retryable: false },
      );
    }

    const res = await this.fetchFn(this.webhookUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        stage: '5G',
        action: 'create_reply',
        igCommentId: input.igCommentId,
        igMediaId: input.igMediaId,
        message: input.message,
        idempotencyKey: input.idempotencyKey,
      }),
    });

    const raw = await res.text();
    if (!res.ok) {
      throw new HttpApiError(
        `Make.com Stage 5G bridge respondió HTTP ${res.status}: ${sanitizeSecrets(raw.slice(0, 200))}`,
        res.status,
      );
    }

    return {
      publishedReplyId: `make-reply-${input.idempotencyKey.slice(0, 12)}`,
      publishedAt: new Date().toISOString(),
      mode: 'make-bridge',
      simulated: false,
    };
  }
}

export function createReplyPublishAdapter(
  config: IntelligenceConfig,
): InstagramReplyPublishAdapter {
  if (config.adapterMode === 'meta-direct') {
    return new MetaDirectReplyPublishAdapter({
      authHost: config.metaAuthHost,
      apiVersion: config.metaApiVersion,
    });
  }
  if (config.adapterMode === 'make-bridge') {
    return new MakeBridgeReplyPublishAdapter();
  }
  return new MockReplyPublishAdapter();
}

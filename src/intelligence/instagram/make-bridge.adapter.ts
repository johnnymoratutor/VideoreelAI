import {
  type InstagramAnalyticsAdapter,
  type RawAccountInsightsResult,
  type RawMediaInsightsResult,
  type RemoteInstagramMedia,
} from './adapter';
import { type FetchLike } from './meta-direct.adapter';
import { HttpApiError, sanitizeSecrets } from './rate-limiter';

export interface MakeBridgeAdapterOptions {
  readWebhookUrl?: string;
  igHandle?: string;
  fetchFn?: FetchLike;
}

/**
 * Optional read-only Make.com bridge adapter (Route B).
 * Uses a dedicated MAKE_STAGE5_READ_WEBHOOK_URL (never reuses Stage 4's publish
 * MAKE_WEBHOOK_URL) and is governed by the daily budget cap in SlidingWindowRateLimiter.
 */
export class MakeBridgeAnalyticsAdapter implements InstagramAnalyticsAdapter {
  public readonly mode = 'make-bridge' as const;
  private readonly webhookUrl?: string;
  private readonly igHandle: string;
  private readonly fetchFn: FetchLike;

  constructor(options: MakeBridgeAdapterOptions = {}) {
    this.webhookUrl = options.readWebhookUrl ?? process.env.MAKE_STAGE5_READ_WEBHOOK_URL;
    this.igHandle = options.igHandle ?? '@fotoaprendizaje';
    this.fetchFn = options.fetchFn ?? (fetch as unknown as FetchLike);
  }

  private async invoke<T>(action: string, payload: Record<string, unknown>): Promise<T> {
    if (!this.webhookUrl || !this.webhookUrl.trim()) {
      throw new HttpApiError(
        'Falta MAKE_STAGE5_READ_WEBHOOK_URL para consultar métricas vía puente Make.com (nunca se reutiliza MAKE_WEBHOOK_URL de publicación de Etapa 4).',
        401,
        { retryable: false },
      );
    }

    const res = await this.fetchFn(this.webhookUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        stage: '5B',
        action,
        igHandle: this.igHandle,
        ...payload,
      }),
    });

    const text = await res.text();
    if (!res.ok) {
      throw new HttpApiError(
        `Make.com Stage 5 bridge respondió HTTP ${res.status}: ${sanitizeSecrets(text.slice(0, 200))}`,
        res.status,
      );
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new HttpApiError(
        'El escenario puente de Make.com debe devolver JSON estructurado mediante un módulo Webhook Response.',
        502,
        { retryable: false },
      );
    }
  }

  public async listMedia(
    limit: number,
  ): Promise<{ items: RemoteInstagramMedia[]; apiCallsUsed: number }> {
    const data = await this.invoke<{ items?: RemoteInstagramMedia[] }>('list_media', { limit });
    return {
      items: Array.isArray(data.items) ? data.items : [],
      apiCallsUsed: 1,
    };
  }

  public async fetchMediaInsights(media: RemoteInstagramMedia): Promise<RawMediaInsightsResult> {
    const data = await this.invoke<Partial<RawMediaInsightsResult>>('get_media_insights', {
      igMediaId: media.igMediaId,
    });
    return {
      igMediaId: media.igMediaId,
      views: typeof data.views === 'number' ? data.views : null,
      reach: typeof data.reach === 'number' ? data.reach : null,
      likes: typeof data.likes === 'number' ? data.likes : (media.likeCount ?? 0),
      comments: typeof data.comments === 'number' ? data.comments : (media.commentsCount ?? 0),
      shares: typeof data.shares === 'number' ? data.shares : null,
      saved: typeof data.saved === 'number' ? data.saved : null,
      totalInteractions:
        typeof data.totalInteractions === 'number' ? data.totalInteractions : null,
      avgWatchTimeMs: typeof data.avgWatchTimeMs === 'number' ? data.avgWatchTimeMs : null,
      totalWatchTimeMs: typeof data.totalWatchTimeMs === 'number' ? data.totalWatchTimeMs : null,
      skipRatePct: typeof data.skipRatePct === 'number' ? data.skipRatePct : null,
      profileVisits: typeof data.profileVisits === 'number' ? data.profileVisits : null,
      follows: typeof data.follows === 'number' ? data.follows : null,
      unavailableMetrics: Array.isArray(data.unavailableMetrics)
        ? data.unavailableMetrics
        : ['retention_curve_per_second'],
      apiCallsUsed: 1,
    };
  }

  public async fetchAccountInsights(): Promise<RawAccountInsightsResult> {
    const data = await this.invoke<Partial<RawAccountInsightsResult>>('get_account_insights', {});
    const followersCount = typeof data.followersCount === 'number' ? data.followersCount : null;
    const below100 =
      Boolean(data.below100FollowersLimitation) ||
      (followersCount !== null && followersCount < 100);
    return {
      igHandle: data.igHandle ?? this.igHandle,
      followersCount,
      mediaCount: typeof data.mediaCount === 'number' ? data.mediaCount : null,
      reach24h: typeof data.reach24h === 'number' ? data.reach24h : null,
      views24h: typeof data.views24h === 'number' ? data.views24h : null,
      profileViews24h: typeof data.profileViews24h === 'number' ? data.profileViews24h : null,
      accountsEngaged24h:
        typeof data.accountsEngaged24h === 'number' ? data.accountsEngaged24h : null,
      totalInteractions24h:
        typeof data.totalInteractions24h === 'number' ? data.totalInteractions24h : null,
      follows24h: typeof data.follows24h === 'number' ? data.follows24h : null,
      unfollows24h: typeof data.unfollows24h === 'number' ? data.unfollows24h : null,
      below100FollowersLimitation: below100,
      unavailableMetrics: Array.isArray(data.unavailableMetrics) ? data.unavailableMetrics : [],
      apiCallsUsed: 1,
    };
  }
}

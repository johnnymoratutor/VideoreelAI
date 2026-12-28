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

interface RawMetaInsightEntry {
  name?: string;
  values?: Array<{ value?: number }>;
  total_value?: { value?: number };
}

interface LooseMakeMediaItem {
  igMediaId?: string;
  id?: string;
  mediaType?: RemoteInstagramMedia['mediaType'];
  media_type?: RemoteInstagramMedia['mediaType'];
  mediaProductType?: RemoteInstagramMedia['mediaProductType'];
  media_product_type?: RemoteInstagramMedia['mediaProductType'];
  caption?: string;
  publishedAt?: string;
  timestamp?: string;
  permalink?: string;
  thumbnailUrl?: string;
  thumbnail_url?: string;
  media_url?: string;
  likeCount?: number;
  like_count?: number;
  commentsCount?: number;
  comments_count?: number;
  durationSec?: number;
  views?: number;
  reach?: number;
  shares?: number;
  saved?: number;
  totalInteractions?: number;
  avgWatchTimeMs?: number;
  totalWatchTimeMs?: number;
  skipRatePct?: number;
  insights?: { data?: RawMetaInsightEntry[] } | RawMetaInsightEntry[];
}

function extractInsightNumber(
  entries: RawMetaInsightEntry[],
  name: string,
): number | null {
  const found = entries.find((e) => e.name === name);
  if (!found) return null;
  const val = found.values?.[0]?.value ?? found.total_value?.value;
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function normalizeLooseMedia(raw: LooseMakeMediaItem): {
  media: RemoteInstagramMedia;
  inlineInsights?: RawMediaInsightsResult;
} | null {
  const id = String(raw.igMediaId ?? raw.id ?? '').trim();
  if (!id) return null;

  const rawType = raw.mediaType ?? raw.media_type ?? 'REELS';
  const rawProduct =
    raw.mediaProductType ??
    raw.media_product_type ??
    (rawType === 'VIDEO' || rawType === 'REELS' ? 'REELS' : 'FEED');

  const media: RemoteInstagramMedia = {
    igMediaId: id,
    mediaType: rawType,
    mediaProductType: rawProduct,
    caption: String(raw.caption ?? ''),
    publishedAt: String(raw.publishedAt ?? raw.timestamp ?? new Date().toISOString()),
    permalink: raw.permalink,
    thumbnailUrl: raw.thumbnailUrl ?? raw.thumbnail_url ?? raw.media_url,
    likeCount:
      typeof raw.likeCount === 'number'
        ? raw.likeCount
        : typeof raw.like_count === 'number'
          ? raw.like_count
          : undefined,
    commentsCount:
      typeof raw.commentsCount === 'number'
        ? raw.commentsCount
        : typeof raw.comments_count === 'number'
          ? raw.comments_count
          : undefined,
    durationSec: typeof raw.durationSec === 'number' ? raw.durationSec : undefined,
  };

  const insightEntries: RawMetaInsightEntry[] = Array.isArray(raw.insights)
    ? raw.insights
    : Array.isArray(raw.insights?.data)
      ? raw.insights.data
      : [];

  const hasDirectStats =
    insightEntries.length > 0 ||
    typeof raw.views === 'number' ||
    typeof raw.reach === 'number' ||
    typeof raw.saved === 'number' ||
    typeof raw.shares === 'number' ||
    typeof raw.like_count === 'number' ||
    typeof raw.comments_count === 'number';

  if (!hasDirectStats) {
    return { media };
  }

  const views =
    typeof raw.views === 'number'
      ? raw.views
      : (extractInsightNumber(insightEntries, 'views') ??
        extractInsightNumber(insightEntries, 'plays'));
  const reach =
    typeof raw.reach === 'number' ? raw.reach : extractInsightNumber(insightEntries, 'reach');
  const saved =
    typeof raw.saved === 'number' ? raw.saved : extractInsightNumber(insightEntries, 'saved');
  const shares =
    typeof raw.shares === 'number' ? raw.shares : extractInsightNumber(insightEntries, 'shares');
  const likes =
    extractInsightNumber(insightEntries, 'likes') ?? media.likeCount ?? 0;
  const comments =
    extractInsightNumber(insightEntries, 'comments') ?? media.commentsCount ?? 0;
  const totalInteractions =
    typeof raw.totalInteractions === 'number'
      ? raw.totalInteractions
      : (extractInsightNumber(insightEntries, 'total_interactions') ??
        likes + comments + (shares ?? 0) + (saved ?? 0));
  const avgWatchTimeMs =
    typeof raw.avgWatchTimeMs === 'number'
      ? raw.avgWatchTimeMs
      : extractInsightNumber(insightEntries, 'ig_reels_avg_watch_time');
  const totalWatchTimeMs =
    typeof raw.totalWatchTimeMs === 'number'
      ? raw.totalWatchTimeMs
      : extractInsightNumber(insightEntries, 'ig_reels_video_view_total_time');
  const skipRatePct =
    typeof raw.skipRatePct === 'number'
      ? raw.skipRatePct
      : extractInsightNumber(insightEntries, 'reels_skip_rate');

  const unavailable: string[] = ['retention_curve_per_second'];
  if (views === null) unavailable.push('views');
  if (reach === null) unavailable.push('reach');
  if (saved === null) unavailable.push('saved');
  if (shares === null) unavailable.push('shares');
  if (avgWatchTimeMs === null) unavailable.push('ig_reels_avg_watch_time');

  return {
    media,
    inlineInsights: {
      igMediaId: id,
      views,
      reach,
      likes,
      comments,
      shares,
      saved,
      totalInteractions,
      avgWatchTimeMs,
      totalWatchTimeMs,
      skipRatePct,
      profileVisits: null,
      follows: null,
      unavailableMetrics: unavailable,
      apiCallsUsed: 0,
    },
  };
}

/**
 * Optional read-only Make.com bridge adapter (Route B).
 * Uses a dedicated MAKE_STAGE5_READ_WEBHOOK_URL (never reuses Stage 4's publish
 * MAKE_WEBHOOK_URL) and is governed by the daily budget cap in SlidingWindowRateLimiter.
 *
 * Supports BOTH:
 * - Simple 1-shot Make.com scenarios returning raw Meta Graph API `{ data: [...] }` or Make Array Aggregator `[...]`
 * - Structured 3-action router scenarios (`list_media`, `get_media_insights`, `get_account_insights`)
 */
export class MakeBridgeAnalyticsAdapter implements InstagramAnalyticsAdapter {
  public readonly mode = 'make-bridge' as const;
  private readonly webhookUrl?: string;
  private readonly igHandle: string;
  private readonly fetchFn: FetchLike;
  private readonly inlineInsightsCache = new Map<string, RawMediaInsightsResult>();
  private cachedAccount?: RawAccountInsightsResult;
  private singleShotDetected = false;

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
    const raw = await this.invoke<unknown>('list_media', { limit });

    // Extract optional account metadata if included in a 1-shot Make response
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>;
      const acctSource =
        (obj.account && typeof obj.account === 'object'
          ? (obj.account as Record<string, unknown>)
          : null) ?? (typeof obj.followers_count === 'number' || typeof obj.media_count === 'number' ? obj : null);
      if (acctSource) {
        const fc =
          typeof acctSource.followersCount === 'number'
            ? acctSource.followersCount
            : typeof acctSource.followers_count === 'number'
              ? acctSource.followers_count
              : null;
        const mc =
          typeof acctSource.mediaCount === 'number'
            ? acctSource.mediaCount
            : typeof acctSource.media_count === 'number'
              ? acctSource.media_count
              : null;
        this.cachedAccount = {
          igHandle: String(acctSource.igHandle ?? acctSource.username ?? this.igHandle),
          followersCount: fc,
          mediaCount: mc,
          reach24h: typeof acctSource.reach24h === 'number' ? acctSource.reach24h : null,
          views24h: typeof acctSource.views24h === 'number' ? acctSource.views24h : null,
          profileViews24h:
            typeof acctSource.profileViews24h === 'number' ? acctSource.profileViews24h : null,
          accountsEngaged24h:
            typeof acctSource.accountsEngaged24h === 'number'
              ? acctSource.accountsEngaged24h
              : null,
          totalInteractions24h:
            typeof acctSource.totalInteractions24h === 'number'
              ? acctSource.totalInteractions24h
              : null,
          follows24h: typeof acctSource.follows24h === 'number' ? acctSource.follows24h : null,
          unfollows24h:
            typeof acctSource.unfollows24h === 'number' ? acctSource.unfollows24h : null,
          below100FollowersLimitation: fc !== null && fc < 100,
          unavailableMetrics: [],
          apiCallsUsed: 0,
        };
      }
    }

    let rawList: LooseMakeMediaItem[] = [];
    if (Array.isArray(raw)) {
      rawList = raw as LooseMakeMediaItem[];
      this.singleShotDetected = true;
    } else if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>;
      if (Array.isArray(obj.items)) {
        rawList = obj.items as LooseMakeMediaItem[];
      } else if (Array.isArray(obj.data)) {
        rawList = obj.data as LooseMakeMediaItem[];
        this.singleShotDetected = true;
      } else if (obj.media && typeof obj.media === 'object' && Array.isArray((obj.media as { data?: unknown[] }).data)) {
        rawList = (obj.media as { data: LooseMakeMediaItem[] }).data;
        this.singleShotDetected = true;
      } else if (Array.isArray(obj.array)) {
        rawList = obj.array as LooseMakeMediaItem[];
        this.singleShotDetected = true;
      }
    }

    // Collapse Make.com flattened per-metric rows (e.g. Get post insights -> Array aggregator)
    // where the same media `id` repeats once per metric (`name`, `values: [{ value }]`).
    const collapsedById = new Map<string, LooseMakeMediaItem>();
    for (const row of rawList) {
      const rec = row as LooseMakeMediaItem & {
        name?: string;
        values?: Array<{ value?: number }>;
        total_value?: { value?: number };
      };
      const id = String(rec.igMediaId ?? rec.id ?? '').trim();
      if (!id) continue;

      const existing = collapsedById.get(id);
      if (!existing) {
        const cloned: LooseMakeMediaItem = { ...rec };
        if (rec.name && (Array.isArray(rec.values) || rec.total_value)) {
          cloned.insights = [{ name: rec.name, values: rec.values, total_value: rec.total_value }];
        }
        collapsedById.set(id, cloned);
      } else if (rec.name && (Array.isArray(rec.values) || rec.total_value)) {
        const list: RawMetaInsightEntry[] = Array.isArray(existing.insights)
          ? existing.insights
          : Array.isArray(existing.insights?.data)
            ? [...existing.insights.data]
            : [];
        list.push({ name: rec.name, values: rec.values, total_value: rec.total_value });
        existing.insights = list;
      }
    }

    const items: RemoteInstagramMedia[] = [];
    for (const entry of [...collapsedById.values()].slice(0, limit)) {
      const normalized = normalizeLooseMedia(entry);
      if (!normalized) continue;
      items.push(normalized.media);
      if (normalized.inlineInsights) {
        this.inlineInsightsCache.set(normalized.media.igMediaId, normalized.inlineInsights);
      }
    }

    return { items, apiCallsUsed: 1 };
  }

  public isCachedInsight(igMediaId?: string): boolean {
    if (!igMediaId) {
      return Boolean(this.cachedAccount) || this.singleShotDetected;
    }
    const cached = this.inlineInsightsCache.get(igMediaId);
    return Boolean(
      cached &&
        (this.singleShotDetected ||
          cached.views !== null ||
          cached.reach !== null ||
          cached.saved !== null),
    );
  }

  public async fetchMediaInsights(media: RemoteInstagramMedia): Promise<RawMediaInsightsResult> {
    const cached = this.inlineInsightsCache.get(media.igMediaId);
    if (cached && this.singleShotDetected) {
      return cached;
    }
    if (cached && (cached.views !== null || cached.reach !== null || cached.saved !== null)) {
      return cached;
    }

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
    if (this.cachedAccount) {
      return this.cachedAccount;
    }
    if (this.singleShotDetected) {
      return {
        igHandle: this.igHandle,
        followersCount: null,
        mediaCount: null,
        reach24h: null,
        views24h: null,
        profileViews24h: null,
        accountsEngaged24h: null,
        totalInteractions24h: null,
        follows24h: null,
        unfollows24h: null,
        below100FollowersLimitation: false,
        unavailableMetrics: ['account_insights_not_in_webhook'],
        apiCallsUsed: 0,
      };
    }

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

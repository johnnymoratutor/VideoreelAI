import { type MetaAuthHost } from '../schema/config.schema';
import {
  type InstagramAnalyticsAdapter,
  type RawAccountInsightsResult,
  type RawMediaInsightsResult,
  type RemoteInstagramMedia,
} from './adapter';
import { HttpApiError, sanitizeSecrets } from './rate-limiter';

export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

export interface MetaDirectAdapterOptions {
  accessToken?: string;
  igUserId?: string;
  igHandle?: string;
  authHost?: MetaAuthHost;
  apiVersion?: string;
  fetchFn?: FetchLike;
}

const REELS_PRIMARY_METRICS = [
  'views',
  'reach',
  'likes',
  'comments',
  'shares',
  'saved',
  'total_interactions',
  'ig_reels_avg_watch_time',
  'ig_reels_video_view_total_time',
  'reels_skip_rate',
] as const;

const UNIVERSAL_FALLBACK_METRICS = [
  'views',
  'reach',
  'likes',
  'comments',
  'shares',
  'saved',
  'total_interactions',
] as const;

interface MetaInsightEntry {
  name?: string;
  values?: Array<{ value?: number | Record<string, number> }>;
  total_value?: { value?: number };
}

interface MetaErrorPayload {
  error?: {
    message?: string;
    code?: number;
    error_subcode?: number;
  };
}

/**
 * Official Meta Graph API read-only analytics adapter.
 * Supports:
 *  - Instagram API with Instagram Login (graph.instagram.com) — no Facebook Passkey required
 *  - Instagram API with Facebook Login (graph.facebook.com)
 *
 * Strictly sends tokens via Authorization: Bearer header (never in URLs or logs)
 * and degrades gracefully on Meta Error #100 (unsupported metric) or 48h empty datasets.
 */
export class MetaDirectAnalyticsAdapter implements InstagramAnalyticsAdapter {
  public readonly mode = 'meta-direct' as const;
  private readonly accessToken?: string;
  private igUserId?: string;
  private readonly igHandle: string;
  private readonly authHost: MetaAuthHost;
  private readonly apiVersion: string;
  private readonly fetchFn: FetchLike;

  constructor(options: MetaDirectAdapterOptions = {}) {
    this.accessToken = options.accessToken ?? process.env.INSTAGRAM_ACCESS_TOKEN;
    this.igUserId = options.igUserId ?? process.env.INSTAGRAM_IG_USER_ID;
    this.igHandle = options.igHandle ?? '@fotoaprendizaje';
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

  private assertToken(): string {
    if (!this.accessToken || !this.accessToken.trim()) {
      throw new HttpApiError(
        'Falta la credencial segura INSTAGRAM_ACCESS_TOKEN para consultar Meta Graph API.',
        401,
        { retryable: false },
      );
    }
    return this.accessToken.trim();
  }

  private async graphGet<T>(relativePath: string): Promise<T> {
    const token = this.assertToken();
    const url = `${this.baseUrl}/${relativePath.replace(/^\//, '')}`;
    const res = await this.fetchFn(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });
    const rawText = await res.text();
    if (!res.ok) {
      let metaCode: number | undefined;
      let detail = rawText.slice(0, 220);
      try {
        const parsed = JSON.parse(rawText) as MetaErrorPayload;
        metaCode = parsed.error?.code;
        if (parsed.error?.message) detail = parsed.error.message;
      } catch {
        // Keep raw snippet
      }
      throw new HttpApiError(
        `Meta Graph API devolvió HTTP ${res.status}${metaCode ? ` (código #${metaCode})` : ''}: ${sanitizeSecrets(detail)}`,
        res.status,
        { metaErrorCode: metaCode },
      );
    }
    return JSON.parse(rawText) as T;
  }

  private async resolveUserNode(): Promise<{ nodeId: string; apiCallsUsed: number }> {
    if (this.igUserId) {
      return { nodeId: this.igUserId, apiCallsUsed: 0 };
    }
    if (this.authHost === 'instagram-login') {
      const me = await this.graphGet<{ id?: string; user_id?: string }>(
        'me?fields=id,user_id,username',
      );
      const discovered = me.user_id ?? me.id;
      if (!discovered) {
        throw new HttpApiError(
          'No se pudo resolver el IG User ID desde graph.instagram.com/me.',
          400,
          { retryable: false },
        );
      }
      this.igUserId = discovered;
      return { nodeId: discovered, apiCallsUsed: 1 };
    }
    throw new HttpApiError(
      'Falta INSTAGRAM_IG_USER_ID para consultar mediante graph.facebook.com.',
      400,
      { retryable: false },
    );
  }

  public async listMedia(
    limit: number,
  ): Promise<{ items: RemoteInstagramMedia[]; apiCallsUsed: number }> {
    const { nodeId, apiCallsUsed: discoveryCalls } = await this.resolveUserNode();
    const fields =
      'id,caption,media_type,media_product_type,timestamp,permalink,thumbnail_url,like_count,comments_count';
    const data = await this.graphGet<{
      data?: Array<{
        id: string;
        caption?: string;
        media_type?: string;
        media_product_type?: string;
        timestamp?: string;
        permalink?: string;
        thumbnail_url?: string;
        like_count?: number;
        comments_count?: number;
      }>;
    }>(`${nodeId}/media?fields=${fields}&limit=${Math.min(100, Math.max(1, limit))}`);

    const items: RemoteInstagramMedia[] = (data.data ?? []).map((row) => ({
      igMediaId: String(row.id),
      mediaType:
        row.media_type === 'VIDEO' ||
        row.media_type === 'IMAGE' ||
        row.media_type === 'CAROUSEL_ALBUM'
          ? row.media_type
          : 'REELS',
      mediaProductType:
        row.media_product_type === 'REELS' ||
        row.media_product_type === 'FEED' ||
        row.media_product_type === 'STORY' ||
        row.media_product_type === 'AD'
          ? row.media_product_type
          : 'UNKNOWN',
      caption: row.caption ?? '',
      publishedAt: row.timestamp ?? new Date().toISOString(),
      permalink: row.permalink,
      thumbnailUrl: row.thumbnail_url,
      likeCount: typeof row.like_count === 'number' ? row.like_count : undefined,
      commentsCount: typeof row.comments_count === 'number' ? row.comments_count : undefined,
    }));

    return { items, apiCallsUsed: discoveryCalls + 1 };
  }

  private parseInsightsRows(rows: MetaInsightEntry[]): Map<string, number> {
    const map = new Map<string, number>();
    for (const row of rows) {
      if (!row.name) continue;
      if (typeof row.total_value?.value === 'number') {
        map.set(row.name, row.total_value.value);
        continue;
      }
      const firstVal = row.values?.[0]?.value;
      if (typeof firstVal === 'number') {
        map.set(row.name, firstVal);
      }
    }
    return map;
  }

  public async fetchMediaInsights(media: RemoteInstagramMedia): Promise<RawMediaInsightsResult> {
    const isReel = media.mediaProductType === 'REELS' || media.mediaType === 'VIDEO';
    const primaryList = isReel ? [...REELS_PRIMARY_METRICS] : [...UNIVERSAL_FALLBACK_METRICS];
    const unavailable = new Set<string>(['retention_curve_per_second']);
    if (isReel) {
      unavailable.add('profile_visits');
      unavailable.add('follows');
    }

    let apiCallsUsed = 0;
    let map = new Map<string, number>();

    try {
      apiCallsUsed += 1;
      const json = await this.graphGet<{ data?: MetaInsightEntry[] }>(
        `${media.igMediaId}/insights?metric=${primaryList.join(',')}`,
      );
      map = this.parseInsightsRows(json.data ?? []);
    } catch (err) {
      // Meta Error #100 occurs when an optional/beta metric (e.g. reels_skip_rate) is unsupported
      if (err instanceof HttpApiError && (err.metaErrorCode === 100 || err.status === 400)) {
        unavailable.add('reels_skip_rate');
        unavailable.add('ig_reels_avg_watch_time');
        unavailable.add('ig_reels_video_view_total_time');
        apiCallsUsed += 1;
        const fallbackJson = await this.graphGet<{ data?: MetaInsightEntry[] }>(
          `${media.igMediaId}/insights?metric=${UNIVERSAL_FALLBACK_METRICS.join(',')}`,
        );
        map = this.parseInsightsRows(fallbackJson.data ?? []);
      } else {
        throw err;
      }
    }

    for (const metric of primaryList) {
      if (!map.has(metric)) {
        unavailable.add(metric);
      }
    }

    return {
      igMediaId: media.igMediaId,
      views: map.has('views') ? Math.round(map.get('views')!) : null,
      reach: map.has('reach') ? Math.round(map.get('reach')!) : null,
      likes: map.has('likes') ? Math.round(map.get('likes')!) : (media.likeCount ?? 0),
      comments: map.has('comments')
        ? Math.round(map.get('comments')!)
        : (media.commentsCount ?? 0),
      shares: map.has('shares') ? Math.round(map.get('shares')!) : null,
      saved: map.has('saved') ? Math.round(map.get('saved')!) : null,
      totalInteractions: map.has('total_interactions')
        ? Math.round(map.get('total_interactions')!)
        : null,
      avgWatchTimeMs: map.has('ig_reels_avg_watch_time')
        ? map.get('ig_reels_avg_watch_time')!
        : null,
      totalWatchTimeMs: map.has('ig_reels_video_view_total_time')
        ? map.get('ig_reels_video_view_total_time')!
        : null,
      skipRatePct: map.has('reels_skip_rate') ? map.get('reels_skip_rate')! : null,
      profileVisits: null,
      follows: null,
      unavailableMetrics: Array.from(unavailable),
      apiCallsUsed,
    };
  }

  public async fetchAccountInsights(): Promise<RawAccountInsightsResult> {
    const { nodeId, apiCallsUsed: discoveryCalls } = await this.resolveUserNode();
    let apiCallsUsed = discoveryCalls;
    const unavailable = new Set<string>();

    apiCallsUsed += 1;
    const profile = await this.graphGet<{
      username?: string;
      followers_count?: number;
      media_count?: number;
    }>(`${nodeId}?fields=username,followers_count,media_count`);

    const followersCount =
      typeof profile.followers_count === 'number' ? profile.followers_count : null;
    const below100 = followersCount !== null && followersCount < 100;

    const metrics = below100
      ? ['reach', 'views', 'profile_views', 'accounts_engaged', 'total_interactions']
      : [
          'reach',
          'views',
          'profile_views',
          'accounts_engaged',
          'total_interactions',
          'follows_and_unfollows',
        ];

    if (below100) {
      unavailable.add('follows_and_unfollows');
      unavailable.add('follower_demographics');
    }

    let map = new Map<string, number>();
    let follows24h: number | null = null;
    let unfollows24h: number | null = null;

    try {
      apiCallsUsed += 1;
      const insights = await this.graphGet<{ data?: MetaInsightEntry[] }>(
        `${nodeId}/insights?metric=${metrics.join(',')}&period=day&metric_type=total_value`,
      );
      map = this.parseInsightsRows(insights.data ?? []);
      const followEntry = (insights.data ?? []).find((r) => r.name === 'follows_and_unfollows');
      const breakdown = followEntry?.values?.[0]?.value;
      if (breakdown && typeof breakdown === 'object') {
        if (typeof breakdown.follows === 'number') follows24h = breakdown.follows;
        if (typeof breakdown.unfollows === 'number') unfollows24h = breakdown.unfollows;
      } else if (typeof followEntry?.total_value?.value === 'number') {
        follows24h = followEntry.total_value.value;
      }
    } catch (err) {
      if (err instanceof HttpApiError && (err.metaErrorCode === 100 || err.status === 400)) {
        for (const m of metrics) unavailable.add(m);
      } else {
        throw err;
      }
    }

    return {
      igHandle: profile.username ? `@${profile.username.replace(/^@/, '')}` : this.igHandle,
      followersCount,
      mediaCount: typeof profile.media_count === 'number' ? profile.media_count : null,
      reach24h: map.has('reach') ? Math.round(map.get('reach')!) : null,
      views24h: map.has('views') ? Math.round(map.get('views')!) : null,
      profileViews24h: map.has('profile_views') ? Math.round(map.get('profile_views')!) : null,
      accountsEngaged24h: map.has('accounts_engaged')
        ? Math.round(map.get('accounts_engaged')!)
        : null,
      totalInteractions24h: map.has('total_interactions')
        ? Math.round(map.get('total_interactions')!)
        : null,
      follows24h,
      unfollows24h,
      below100FollowersLimitation: below100,
      unavailableMetrics: Array.from(unavailable),
      apiCallsUsed,
    };
  }
}

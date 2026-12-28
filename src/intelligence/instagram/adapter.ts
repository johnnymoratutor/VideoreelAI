import { type InstagramAdapterMode } from '../schema/config.schema';

export interface RemoteInstagramMedia {
  igMediaId: string;
  mediaType: 'VIDEO' | 'REELS' | 'IMAGE' | 'CAROUSEL_ALBUM';
  mediaProductType: 'REELS' | 'FEED' | 'STORY' | 'AD' | 'UNKNOWN';
  caption: string;
  publishedAt: string;
  permalink?: string;
  thumbnailUrl?: string;
  likeCount?: number;
  commentsCount?: number;
  /** Optional duration when provided by source or mock */
  durationSec?: number;
}

export interface RawMediaInsightsResult {
  igMediaId: string;
  views: number | null;
  reach: number | null;
  likes: number;
  comments: number;
  shares: number | null;
  saved: number | null;
  totalInteractions: number | null;
  avgWatchTimeMs: number | null;
  totalWatchTimeMs: number | null;
  skipRatePct: number | null;
  profileVisits: number | null;
  follows: number | null;
  unavailableMetrics: string[];
  apiCallsUsed: number;
}

export interface RawAccountInsightsResult {
  igHandle: string;
  followersCount: number | null;
  mediaCount: number | null;
  reach24h: number | null;
  views24h: number | null;
  profileViews24h: number | null;
  accountsEngaged24h: number | null;
  totalInteractions24h: number | null;
  follows24h: number | null;
  unfollows24h: number | null;
  below100FollowersLimitation: boolean;
  unavailableMetrics: string[];
  apiCallsUsed: number;
}

export interface InstagramAnalyticsAdapter {
  readonly mode: InstagramAdapterMode;
  listMedia(limit: number): Promise<{ items: RemoteInstagramMedia[]; apiCallsUsed: number }>;
  fetchMediaInsights(media: RemoteInstagramMedia): Promise<RawMediaInsightsResult>;
  fetchAccountInsights(): Promise<RawAccountInsightsResult>;
  /** Returns true when insights were already fetched in-band by listMedia (zero extra HTTP calls) */
  isCachedInsight?(igMediaId?: string): boolean;
}

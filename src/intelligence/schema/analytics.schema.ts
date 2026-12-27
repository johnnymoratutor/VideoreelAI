import { z } from 'zod';
import {
  instagramAdapterModeSchema,
  intelligenceCategorySchema,
} from './config.schema';

export const mediaLifecycleTierSchema = z.enum(['new', 'recent', 'archive']);
export type MediaLifecycleTier = z.infer<typeof mediaLifecycleTierSchema>;

export const trackedMediaItemSchema = z.object({
  igMediaId: z.string().min(1),
  mediaType: z.enum(['VIDEO', 'REELS', 'IMAGE', 'CAROUSEL_ALBUM']).default('REELS'),
  mediaProductType: z.enum(['REELS', 'FEED', 'STORY', 'AD', 'UNKNOWN']).default('REELS'),
  permalink: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  publishedAt: z.string().min(1),
  durationSec: z.number().positive().optional(),
  topicTitle: z.string().min(1),
  category: intelligenceCategorySchema.optional(),
  stage4Category: z.string().optional(),
  caption: z.string().default(''),
  hashtags: z.array(z.string()).default([]),
  /** Reconciled reference to Stage 4 history/queue without modifying Stage 4 files */
  localPostId: z.string().optional(),
  localProjectSlug: z.string().optional(),
  reconciledFromStage4: z.boolean().default(false),
  reconciliationScore: z.number().min(0).max(1).optional(),
  firstSeenAt: z.string().min(1),
  lastSyncedAt: z.string().optional(),
  lastError: z.string().optional(),
});

export type TrackedMediaItem = z.infer<typeof trackedMediaItemSchema>;

export const mediaIndexFileSchema = z.object({
  version: z.literal('5.0.0').default('5.0.0'),
  updatedAt: z.string(),
  items: z.array(trackedMediaItemSchema).default([]),
});

export type MediaIndexFile = z.infer<typeof mediaIndexFileSchema>;

/**
 * Derived ratios computed transparently from raw official metrics so analysis
 * never confuses raw views with true educational value or retention.
 */
export const derivedReelKpisSchema = z.object({
  /** views / reach: average plays per unique viewer (> 1.0 indicates replays) */
  replayRatio: z.number().min(0).nullable().default(null),
  /** (avgWatchTimeMs / (durationSec * 1000)) * 100 when both exist */
  completionProxyPct: z.number().min(0).nullable().default(null),
  /** (saved / reach) * 100 — strong signal of educational utility */
  saveRateByReachPct: z.number().min(0).nullable().default(null),
  /** (shares / reach) * 100 — signal of organic recommendation */
  shareRateByReachPct: z.number().min(0).nullable().default(null),
  /** (comments / reach) * 100 — signal of community conversation */
  commentRateByReachPct: z.number().min(0).nullable().default(null),
  /** ((likes + comments + shares + saved) / reach) * 100 */
  engagementRateByReachPct: z.number().min(0).nullable().default(null),
  /** ((likes + comments + shares + saved) / views) * 100 */
  engagementRateByViewsPct: z.number().min(0).nullable().default(null),
});

export type DerivedReelKpis = z.infer<typeof derivedReelKpisSchema>;

/**
 * Single immutable historical measurement of an Instagram Reel/Post.
 * Stored append-only in data/stage5/snapshots.jsonl — previous measurements are never overwritten.
 */
export const mediaMetricsSnapshotSchema = z.object({
  snapshotId: z.string().min(1),
  igMediaId: z.string().min(1),
  capturedAt: z.string().min(1),
  /** Minute-bucket deduplication key: "<igMediaId>::<YYYY-MM-DDTHH:mm>" */
  dedupeKey: z.string().min(1),
  source: instagramAdapterModeSchema,
  lifecycleTier: mediaLifecycleTierSchema,
  /** Official IG Media Insights metrics (nullable when Meta returns empty / unsupported) */
  views: z.number().int().min(0).nullable().default(null),
  reach: z.number().int().min(0).nullable().default(null),
  likes: z.number().int().min(0).default(0),
  comments: z.number().int().min(0).default(0),
  shares: z.number().int().min(0).nullable().default(null),
  saved: z.number().int().min(0).nullable().default(null),
  totalInteractions: z.number().int().min(0).nullable().default(null),
  avgWatchTimeMs: z.number().min(0).nullable().default(null),
  totalWatchTimeMs: z.number().min(0).nullable().default(null),
  /** Meta reels_skip_rate (3-second skip %; estimated/in-development, may be null) */
  skipRatePct: z.number().min(0).max(100).nullable().default(null),
  /** Usually null for Reels (Meta rejects profile_visits/follows on REELS with error #100) */
  profileVisits: z.number().int().min(0).nullable().default(null),
  follows: z.number().int().min(0).nullable().default(null),
  /** Honest list of metrics unavailable from the API during this sync */
  unavailableMetrics: z.array(z.string()).default([]),
  derived: derivedReelKpisSchema,
});

export type MediaMetricsSnapshot = z.infer<typeof mediaMetricsSnapshotSchema>;

/**
 * Daily account-level metrics snapshot (append-only in data/stage5/account-history.jsonl).
 * Clearly flags Meta's <100 followers limitation when applicable.
 */
export const accountInsightsSnapshotSchema = z.object({
  snapshotId: z.string().min(1),
  igHandle: z.string().min(1),
  capturedAt: z.string().min(1),
  dedupeKey: z.string().min(1),
  source: instagramAdapterModeSchema,
  followersCount: z.number().int().min(0).nullable().default(null),
  mediaCount: z.number().int().min(0).nullable().default(null),
  reach24h: z.number().int().min(0).nullable().default(null),
  views24h: z.number().int().min(0).nullable().default(null),
  profileViews24h: z.number().int().min(0).nullable().default(null),
  accountsEngaged24h: z.number().int().min(0).nullable().default(null),
  totalInteractions24h: z.number().int().min(0).nullable().default(null),
  follows24h: z.number().int().min(0).nullable().default(null),
  unfollows24h: z.number().int().min(0).nullable().default(null),
  netFollowers24h: z.number().int().nullable().default(null),
  /** Meta omits follows_and_unfollows & demographics when followers < 100 */
  below100FollowersLimitation: z.boolean().default(false),
  unavailableMetrics: z.array(z.string()).default([]),
});

export type AccountInsightsSnapshot = z.infer<typeof accountInsightsSnapshotSchema>;

export const intelligenceAuditEventSchema = z.object({
  ts: z.string().min(1),
  event: z.string().min(1),
  level: z.enum(['info', 'warn', 'error']).default('info'),
  details: z.record(z.unknown()).default({}),
});

export type IntelligenceAuditEvent = z.infer<typeof intelligenceAuditEventSchema>;

export const syncRunSummarySchema = z.object({
  startedAt: z.string(),
  finishedAt: z.string(),
  adapterMode: instagramAdapterModeSchema,
  skippedByKillSwitch: z.boolean().default(false),
  mediaDiscovered: z.number().int().min(0),
  newMediaAdded: z.number().int().min(0),
  reconciledWithStage4: z.number().int().min(0),
  snapshotsAppended: z.number().int().min(0),
  skippedByCooldown: z.number().int().min(0),
  skippedDuplicateSnapshots: z.number().int().min(0),
  accountSnapshotAppended: z.boolean(),
  apiCallsUsed: z.number().int().min(0),
  errors: z.array(z.string()).default([]),
});

export type SyncRunSummary = z.infer<typeof syncRunSummarySchema>;

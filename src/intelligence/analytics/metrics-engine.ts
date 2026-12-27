import {
  type DerivedReelKpis,
  derivedReelKpisSchema,
  type MediaLifecycleTier,
  type MediaMetricsSnapshot,
} from '../schema/analytics.schema';
import { type SyncPolicy } from '../schema/config.schema';

const HASHTAG_RE = /#[\p{L}\p{N}_]+/gu;

export function extractHashtags(caption: string): string[] {
  const matches = caption.match(HASHTAG_RE) ?? [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const tag of matches) {
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(tag);
    }
  }
  return result;
}

export function deriveTopicTitleFromCaption(caption: string, fallbackId: string): string {
  const firstLine = caption
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length > 0);
  if (!firstLine) return `Publicación ${fallbackId}`;
  const cleaned = firstLine.replace(HASHTAG_RE, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return `Publicación ${fallbackId}`;
  return cleaned.length > 96 ? `${cleaned.slice(0, 93).trimEnd()}...` : cleaned;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeDerivedReelKpis(input: {
  views: number | null;
  reach: number | null;
  likes: number;
  comments: number;
  shares: number | null;
  saved: number | null;
  avgWatchTimeMs: number | null;
  durationSec?: number;
}): DerivedReelKpis {
  const interactions =
    input.likes + input.comments + (input.shares ?? 0) + (input.saved ?? 0);

  const replayRatio =
    input.views !== null && input.reach !== null && input.reach > 0
      ? round2(input.views / input.reach)
      : null;

  const completionProxyPct =
    input.avgWatchTimeMs !== null && input.durationSec && input.durationSec > 0
      ? round2((input.avgWatchTimeMs / (input.durationSec * 1000)) * 100)
      : null;

  const saveRateByReachPct =
    input.saved !== null && input.reach !== null && input.reach > 0
      ? round2((input.saved / input.reach) * 100)
      : null;

  const shareRateByReachPct =
    input.shares !== null && input.reach !== null && input.reach > 0
      ? round2((input.shares / input.reach) * 100)
      : null;

  const commentRateByReachPct =
    input.reach !== null && input.reach > 0
      ? round2((input.comments / input.reach) * 100)
      : null;

  const engagementRateByReachPct =
    input.reach !== null && input.reach > 0
      ? round2((interactions / input.reach) * 100)
      : null;

  const engagementRateByViewsPct =
    input.views !== null && input.views > 0
      ? round2((interactions / input.views) * 100)
      : null;

  return derivedReelKpisSchema.parse({
    replayRatio,
    completionProxyPct,
    saveRateByReachPct,
    shareRateByReachPct,
    commentRateByReachPct,
    engagementRateByReachPct,
    engagementRateByViewsPct,
  });
}

export function classifyMediaLifecycle(
  publishedAtIso: string,
  now: Date,
  policy: SyncPolicy,
): MediaLifecycleTier {
  const ageHours = (now.getTime() - new Date(publishedAtIso).getTime()) / 3_600_000;
  if (ageHours <= policy.newReelMaxAgeHours) return 'new';
  if (ageHours <= policy.recentReelMaxAgeHours) return 'recent';
  return 'archive';
}

export function getCooldownMinutesForTier(tier: MediaLifecycleTier, policy: SyncPolicy): number {
  if (tier === 'new') return policy.newReelCooldownMinutes;
  if (tier === 'recent') return policy.recentReelCooldownMinutes;
  return policy.archiveReelCooldownMinutes;
}

export function shouldSyncMedia(
  publishedAtIso: string,
  lastSyncedAtIso: string | undefined,
  now: Date,
  policy: SyncPolicy,
  force = false,
): { due: boolean; tier: MediaLifecycleTier; minutesSinceLastSync: number | null; cooldownMinutes: number } {
  const tier = classifyMediaLifecycle(publishedAtIso, now, policy);
  const cooldownMinutes = getCooldownMinutesForTier(tier, policy);
  if (force || !lastSyncedAtIso) {
    return { due: true, tier, minutesSinceLastSync: null, cooldownMinutes };
  }
  const minutesSinceLastSync = (now.getTime() - new Date(lastSyncedAtIso).getTime()) / 60_000;
  return {
    due: minutesSinceLastSync >= cooldownMinutes,
    tier,
    minutesSinceLastSync: round2(minutesSinceLastSync),
    cooldownMinutes,
  };
}

export function shouldSyncAccount(
  lastAccountCapturedAtIso: string | undefined,
  now: Date,
  policy: SyncPolicy,
  force = false,
): boolean {
  if (force || !lastAccountCapturedAtIso) return true;
  const elapsedMin = (now.getTime() - new Date(lastAccountCapturedAtIso).getTime()) / 60_000;
  return elapsedMin >= policy.accountCooldownMinutes;
}

export function buildMinuteDedupeKey(id: string, capturedAtIso: string): string {
  // YYYY-MM-DDTHH:mm bucket prevents duplicate snapshots from retries within the same minute
  return `${id}::${capturedAtIso.slice(0, 16)}`;
}

export interface SnapshotEvolutionDelta {
  fromCapturedAt: string;
  toCapturedAt: string;
  hoursElapsed: number;
  viewsDelta: number | null;
  reachDelta: number | null;
  likesDelta: number;
  commentsDelta: number;
  sharesDelta: number | null;
  savedDelta: number | null;
}

export function computeSnapshotDelta(
  older: MediaMetricsSnapshot,
  newer: MediaMetricsSnapshot,
): SnapshotEvolutionDelta {
  const hoursElapsed = round2(
    Math.max(0, (new Date(newer.capturedAt).getTime() - new Date(older.capturedAt).getTime()) / 3_600_000),
  );
  return {
    fromCapturedAt: older.capturedAt,
    toCapturedAt: newer.capturedAt,
    hoursElapsed,
    viewsDelta:
      older.views !== null && newer.views !== null ? newer.views - older.views : null,
    reachDelta:
      older.reach !== null && newer.reach !== null ? newer.reach - older.reach : null,
    likesDelta: newer.likes - older.likes,
    commentsDelta: newer.comments - older.comments,
    sharesDelta:
      older.shares !== null && newer.shares !== null ? newer.shares - older.shares : null,
    savedDelta:
      older.saved !== null && newer.saved !== null ? newer.saved - older.saved : null,
  };
}

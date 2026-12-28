import { createHash } from 'node:crypto';
import {
  type InstagramAnalyticsAdapter,
  type RemoteInstagramMedia,
} from '../instagram/adapter';
import { MakeBridgeAnalyticsAdapter } from '../instagram/make-bridge.adapter';
import { MetaDirectAnalyticsAdapter } from '../instagram/meta-direct.adapter';
import { MockInstagramAnalyticsAdapter } from '../instagram/mock.adapter';
import {
  executeWithRetry,
  RateLimitExceededError,
  sanitizeSecrets,
  SlidingWindowRateLimiter,
} from '../instagram/rate-limiter';
import {
  accountInsightsSnapshotSchema,
  mediaMetricsSnapshotSchema,
  type SyncRunSummary,
  syncRunSummarySchema,
  type TrackedMediaItem,
  trackedMediaItemSchema,
} from '../schema/analytics.schema';
import { type IntelligenceConfig } from '../schema/config.schema';
import { IntelligenceStore } from '../store/intelligence-store';
import {
  buildMinuteDedupeKey,
  computeDerivedReelKpis,
  extractHashtags,
  shouldSyncAccount,
  shouldSyncMedia,
} from './metrics-engine';
import { Stage4HistoryReconciler } from './reconciler';

export function createAnalyticsAdapter(
  config: IntelligenceConfig,
  options: { nowFn?: () => Date } = {},
): InstagramAnalyticsAdapter {
  if (config.adapterMode === 'meta-direct') {
    return new MetaDirectAnalyticsAdapter({
      igHandle: config.igHandle,
      authHost: config.metaAuthHost,
      apiVersion: config.metaApiVersion,
    });
  }
  if (config.adapterMode === 'make-bridge') {
    return new MakeBridgeAnalyticsAdapter({
      igHandle: config.igHandle,
    });
  }
  return new MockInstagramAnalyticsAdapter({
    igHandle: config.igHandle,
    nowFn: options.nowFn,
  });
}

export interface AnalyticsCollectorOptions {
  store?: IntelligenceStore;
  reconciler?: Stage4HistoryReconciler;
  adapter?: InstagramAnalyticsAdapter;
  rateLimiter?: SlidingWindowRateLimiter;
  nowFn?: () => Date;
  sleepFn?: (ms: number) => Promise<void>;
}

export interface SyncAnalyticsParams {
  force?: boolean;
  includeAccount?: boolean;
}

function makeSnapshotId(prefix: string, id: string, capturedAt: string): string {
  const hash = createHash('sha256').update(`${prefix}:${id}:${capturedAt}`).digest('hex').slice(0, 12);
  return `${prefix}-${hash}`;
}

/**
 * Adaptive, fault-isolated analytics collector for Stage 5B.
 * Preserves all historical snapshots append-only, enforces rate limits & cooldowns,
 * reconciles with Stage 4 read-only, and honors the global killSwitch.
 */
export class AnalyticsCollector {
  private readonly store: IntelligenceStore;
  private readonly reconciler: Stage4HistoryReconciler;
  private readonly customAdapter?: InstagramAnalyticsAdapter;
  private readonly customRateLimiter?: SlidingWindowRateLimiter;
  private readonly nowFn: () => Date;
  private readonly sleepFn?: (ms: number) => Promise<void>;

  constructor(options: AnalyticsCollectorOptions = {}) {
    this.store = options.store ?? new IntelligenceStore();
    this.reconciler = options.reconciler ?? new Stage4HistoryReconciler();
    this.customAdapter = options.adapter;
    this.customRateLimiter = options.rateLimiter;
    this.nowFn = options.nowFn ?? (() => new Date());
    this.sleepFn = options.sleepFn;
  }

  public async syncAnalytics(params: SyncAnalyticsParams = {}): Promise<SyncRunSummary> {
    const startedAt = this.nowFn().toISOString();
    const config = await this.store.loadConfig();
    const adapter =
      this.customAdapter ?? createAnalyticsAdapter(config, { nowFn: this.nowFn });

    if (config.killSwitch) {
      await this.store.appendAudit('sync.skipped_kill_switch', 'warn', {
        adapterMode: adapter.mode,
      });
      return syncRunSummarySchema.parse({
        startedAt,
        finishedAt: this.nowFn().toISOString(),
        adapterMode: adapter.mode,
        skippedByKillSwitch: true,
        mediaDiscovered: 0,
        newMediaAdded: 0,
        reconciledWithStage4: 0,
        snapshotsAppended: 0,
        skippedByCooldown: 0,
        skippedDuplicateSnapshots: 0,
        accountSnapshotAppended: false,
        apiCallsUsed: 0,
        errors: [],
      });
    }

    const rateLimiter =
      this.customRateLimiter ??
      new SlidingWindowRateLimiter(config.rateLimit, {
        enforceDailyLimit: adapter.mode === 'make-bridge',
        nowFn: () => this.nowFn().getTime(),
      });

    const errors: string[] = [];
    let apiCallsUsed = 0;
    let mediaDiscovered = 0;
    let newMediaAdded = 0;
    let reconciledWithStage4 = 0;
    let snapshotsAppended = 0;
    let skippedByCooldown = 0;
    let skippedDuplicateSnapshots = 0;
    let accountSnapshotAppended = false;

    const existingIndex = await this.store.loadMediaIndex();
    const existingById = new Map<string, TrackedMediaItem>(
      existingIndex.items.map((item) => [item.igMediaId, item]),
    );

    let remoteMedia: RemoteInstagramMedia[] = [];
    try {
      rateLimiter.acquire();
      const { result } = await executeWithRetry(
        () => adapter.listMedia(config.syncPolicy.maxMediaPerSync),
        {
          maxRetries: config.rateLimit.maxRetries,
          baseBackoffMs: config.rateLimit.baseBackoffMs,
          sleepFn: this.sleepFn,
        },
      );
      remoteMedia = result.items;
      apiCallsUsed += result.apiCallsUsed;
      mediaDiscovered = remoteMedia.length;
    } catch (err) {
      const msg = sanitizeSecrets(err instanceof Error ? err.message : String(err));
      errors.push(`listMedia: ${msg}`);
      await this.store.appendAudit('sync.list_media_failed', 'error', {
        adapterMode: adapter.mode,
        error: msg,
      });
      return syncRunSummarySchema.parse({
        startedAt,
        finishedAt: this.nowFn().toISOString(),
        adapterMode: adapter.mode,
        skippedByKillSwitch: false,
        mediaDiscovered: 0,
        newMediaAdded: 0,
        reconciledWithStage4: 0,
        snapshotsAppended: 0,
        skippedByCooldown: 0,
        skippedDuplicateSnapshots: 0,
        accountSnapshotAppended: false,
        apiCallsUsed,
        errors,
      });
    }

    const nowDate = this.nowFn();
    const nowIso = nowDate.toISOString();
    const toUpsert: TrackedMediaItem[] = [];

    for (const remote of remoteMedia) {
      const prior = existingById.get(remote.igMediaId);
      const reconciled = await this.reconciler.reconcile(remote);
      if (reconciled.reconciledFromStage4) {
        reconciledWithStage4 += 1;
      }

      const tracked = trackedMediaItemSchema.parse({
        igMediaId: remote.igMediaId,
        mediaType: remote.mediaType,
        mediaProductType: remote.mediaProductType,
        permalink: remote.permalink ?? prior?.permalink,
        thumbnailUrl: remote.thumbnailUrl ?? prior?.thumbnailUrl,
        publishedAt: remote.publishedAt,
        durationSec: reconciled.durationSec ?? prior?.durationSec,
        topicTitle: reconciled.topicTitle,
        category: reconciled.category ?? prior?.category,
        stage4Category: reconciled.stage4Category ?? prior?.stage4Category,
        caption: remote.caption,
        hashtags: extractHashtags(remote.caption),
        localPostId: reconciled.localPostId ?? prior?.localPostId,
        localProjectSlug: reconciled.localProjectSlug ?? prior?.localProjectSlug,
        reconciledFromStage4:
          reconciled.reconciledFromStage4 || Boolean(prior?.reconciledFromStage4),
        reconciliationScore: reconciled.reconciliationScore ?? prior?.reconciliationScore,
        firstSeenAt: prior?.firstSeenAt ?? nowIso,
        lastSyncedAt: prior?.lastSyncedAt,
        lastError: prior?.lastError,
      });

      const decision = shouldSyncMedia(
        tracked.publishedAt,
        prior?.lastSyncedAt,
        nowDate,
        config.syncPolicy,
        Boolean(params.force),
      );

      if (!decision.due) {
        skippedByCooldown += 1;
        toUpsert.push(tracked);
        continue;
      }

      try {
        if (!adapter.isCachedInsight?.(remote.igMediaId)) {
          rateLimiter.acquire();
        }
        const { result: rawInsights } = await executeWithRetry(
          () => adapter.fetchMediaInsights(remote),
          {
            maxRetries: config.rateLimit.maxRetries,
            baseBackoffMs: config.rateLimit.baseBackoffMs,
            sleepFn: this.sleepFn,
          },
        );
        apiCallsUsed += rawInsights.apiCallsUsed;

        const capturedAt = this.nowFn().toISOString();
        const derived = computeDerivedReelKpis({
          views: rawInsights.views,
          reach: rawInsights.reach,
          likes: rawInsights.likes,
          comments: rawInsights.comments,
          shares: rawInsights.shares,
          saved: rawInsights.saved,
          avgWatchTimeMs: rawInsights.avgWatchTimeMs,
          durationSec: tracked.durationSec,
        });

        const snapshot = mediaMetricsSnapshotSchema.parse({
          snapshotId: makeSnapshotId('snap', tracked.igMediaId, capturedAt),
          igMediaId: tracked.igMediaId,
          capturedAt,
          dedupeKey: buildMinuteDedupeKey(tracked.igMediaId, capturedAt),
          source: adapter.mode,
          lifecycleTier: decision.tier,
          views: rawInsights.views,
          reach: rawInsights.reach,
          likes: rawInsights.likes,
          comments: rawInsights.comments,
          shares: rawInsights.shares,
          saved: rawInsights.saved,
          totalInteractions: rawInsights.totalInteractions,
          avgWatchTimeMs: rawInsights.avgWatchTimeMs,
          totalWatchTimeMs: rawInsights.totalWatchTimeMs,
          skipRatePct: rawInsights.skipRatePct,
          profileVisits: rawInsights.profileVisits,
          follows: rawInsights.follows,
          unavailableMetrics: rawInsights.unavailableMetrics,
          derived,
        });

        const appendRes = await this.store.appendSnapshot(snapshot);
        if (appendRes.appended) {
          snapshotsAppended += 1;
        } else {
          skippedDuplicateSnapshots += 1;
        }

        tracked.lastSyncedAt = capturedAt;
        tracked.lastError = undefined;
      } catch (err) {
        const msg = sanitizeSecrets(err instanceof Error ? err.message : String(err));
        errors.push(`media ${tracked.igMediaId}: ${msg}`);
        tracked.lastError = msg;
        await this.store.appendAudit('sync.media_insights_failed', 'error', {
          igMediaId: tracked.igMediaId,
          adapterMode: adapter.mode,
          error: msg,
        });
        if (err instanceof RateLimitExceededError) {
          toUpsert.push(tracked);
          break;
        }
      }

      toUpsert.push(tracked);
    }

    const upsertRes = await this.store.upsertMediaItems(toUpsert);
    newMediaAdded = upsertRes.addedCount;

    if (params.includeAccount !== false) {
      const accountHistory = await this.store.loadAccountHistory();
      const lastAccountAt = accountHistory.at(-1)?.capturedAt;
      if (shouldSyncAccount(lastAccountAt, nowDate, config.syncPolicy, Boolean(params.force))) {
        try {
          if (!adapter.isCachedInsight?.()) {
            rateLimiter.acquire();
          }
          const { result: rawAcc } = await executeWithRetry(
            () => adapter.fetchAccountInsights(),
            {
              maxRetries: config.rateLimit.maxRetries,
              baseBackoffMs: config.rateLimit.baseBackoffMs,
              sleepFn: this.sleepFn,
            },
          );
          apiCallsUsed += rawAcc.apiCallsUsed;
          const capturedAt = this.nowFn().toISOString();
          const netFollowers24h =
            rawAcc.follows24h !== null && rawAcc.unfollows24h !== null
              ? rawAcc.follows24h - rawAcc.unfollows24h
              : null;

          const accSnap = accountInsightsSnapshotSchema.parse({
            snapshotId: makeSnapshotId('acct', rawAcc.igHandle, capturedAt),
            igHandle: rawAcc.igHandle,
            capturedAt,
            dedupeKey: buildMinuteDedupeKey(rawAcc.igHandle, capturedAt),
            source: adapter.mode,
            followersCount: rawAcc.followersCount,
            mediaCount: rawAcc.mediaCount,
            reach24h: rawAcc.reach24h,
            views24h: rawAcc.views24h,
            profileViews24h: rawAcc.profileViews24h,
            accountsEngaged24h: rawAcc.accountsEngaged24h,
            totalInteractions24h: rawAcc.totalInteractions24h,
            follows24h: rawAcc.follows24h,
            unfollows24h: rawAcc.unfollows24h,
            netFollowers24h,
            below100FollowersLimitation: rawAcc.below100FollowersLimitation,
            unavailableMetrics: rawAcc.unavailableMetrics,
          });
          const res = await this.store.appendAccountSnapshot(accSnap);
          accountSnapshotAppended = res.appended;
        } catch (err) {
          const msg = sanitizeSecrets(err instanceof Error ? err.message : String(err));
          errors.push(`accountInsights: ${msg}`);
          await this.store.appendAudit('sync.account_insights_failed', 'error', {
            adapterMode: adapter.mode,
            error: msg,
          });
        }
      }
    }

    const summary = syncRunSummarySchema.parse({
      startedAt,
      finishedAt: this.nowFn().toISOString(),
      adapterMode: adapter.mode,
      skippedByKillSwitch: false,
      mediaDiscovered,
      newMediaAdded,
      reconciledWithStage4,
      snapshotsAppended,
      skippedByCooldown,
      skippedDuplicateSnapshots,
      accountSnapshotAppended,
      apiCallsUsed,
      errors,
    });

    await this.store.appendAudit(
      'sync.completed',
      errors.length > 0 ? 'warn' : 'info',
      summary as unknown as Record<string, unknown>,
    );

    return summary;
  }
}

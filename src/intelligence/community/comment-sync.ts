import {
  executeWithRetry,
  RateLimitExceededError,
  sanitizeSecrets,
  SlidingWindowRateLimiter,
} from '../instagram/rate-limiter';
import {
  type CommentSyncSummary,
  commentSyncSummarySchema,
  type StoredInstagramComment,
  storedInstagramCommentSchema,
} from '../schema/comments.schema';
import { type IntelligenceConfig } from '../schema/config.schema';
import { CommentStore } from '../store/comment-store';
import { IntelligenceStore } from '../store/intelligence-store';
import { classifyCommentLocal } from './comment-classifier';
import {
  type InstagramCommentsReadAdapter,
  MakeBridgeCommentsAdapter,
  MetaDirectCommentsAdapter,
  MockCommentsAdapter,
} from './comments-adapter';

export function createCommentsReadAdapter(
  config: IntelligenceConfig,
): InstagramCommentsReadAdapter {
  if (config.adapterMode === 'meta-direct') {
    return new MetaDirectCommentsAdapter({
      authHost: config.metaAuthHost,
      apiVersion: config.metaApiVersion,
    });
  }
  if (config.adapterMode === 'make-bridge') {
    return new MakeBridgeCommentsAdapter();
  }
  return new MockCommentsAdapter();
}

export interface CommentSyncServiceOptions {
  store?: IntelligenceStore;
  commentStore?: CommentStore;
  adapter?: InstagramCommentsReadAdapter;
  rateLimiter?: SlidingWindowRateLimiter;
  nowFn?: () => Date;
  sleepFn?: (ms: number) => Promise<void>;
}

/**
 * Stage 5F Comment Sync & Classification Service.
 * Strictly READ-ONLY on Instagram (never publishes replies, never deletes or blocks).
 * Respects killSwitch, rate limits, deduplication by igCommentId, and audit trails.
 */
export class CommentSyncService {
  private readonly store: IntelligenceStore;
  private readonly commentStore: CommentStore;
  private readonly customAdapter?: InstagramCommentsReadAdapter;
  private readonly customRateLimiter?: SlidingWindowRateLimiter;
  private readonly nowFn: () => Date;
  private readonly sleepFn?: (ms: number) => Promise<void>;

  constructor(options: CommentSyncServiceOptions = {}) {
    this.store = options.store ?? new IntelligenceStore();
    this.commentStore = options.commentStore ?? new CommentStore(this.store.baseDir);
    this.customAdapter = options.adapter;
    this.customRateLimiter = options.rateLimiter;
    this.nowFn = options.nowFn ?? (() => new Date());
    this.sleepFn = options.sleepFn;
  }

  public async syncComments(options: { maxMedia?: number } = {}): Promise<CommentSyncSummary> {
    const startedAt = this.nowFn().toISOString();
    const config = await this.store.loadConfig();
    const adapter = this.customAdapter ?? createCommentsReadAdapter(config);

    if (config.killSwitch) {
      await this.store.appendAudit('comments.sync_skipped_kill_switch', 'warn', {
        adapterMode: adapter.mode,
      });
      return commentSyncSummarySchema.parse({
        startedAt,
        finishedAt: this.nowFn().toISOString(),
        adapterMode: adapter.mode,
        skippedByKillSwitch: true,
        mediaScanned: 0,
        commentsFetched: 0,
        newCommentsAdded: 0,
        duplicatesSkipped: 0,
        flaggedForHumanAttention: 0,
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

    const mediaIndex = await this.store.loadMediaIndex();
    const mediaList = mediaIndex.items.slice(0, options.maxMedia ?? 15);
    const ownHandle = config.igHandle.replace(/^@/, '').toLowerCase();

    const errors: string[] = [];
    const incoming: StoredInstagramComment[] = [];
    let apiCallsUsed = 0;
    let commentsFetched = 0;
    let flaggedForHumanAttention = 0;
    const nowIso = this.nowFn().toISOString();

    for (const media of mediaList) {
      try {
        rateLimiter.acquire();
        const { result } = await executeWithRetry(
          () => adapter.listCommentsForMedia(media.igMediaId, 50),
          {
            maxRetries: config.rateLimit.maxRetries,
            baseBackoffMs: config.rateLimit.baseBackoffMs,
            sleepFn: this.sleepFn,
          },
        );
        apiCallsUsed += result.apiCallsUsed;
        commentsFetched += result.items.length;

        for (const c of result.items) {
          // Skip comments authored by our own @fotoaprendizaje account
          if (c.username.replace(/^@/, '').toLowerCase() === ownHandle) {
            continue;
          }

          const alreadyRepliedByAccount = c.replies.some(
            (r) => r.username.replace(/^@/, '').toLowerCase() === ownHandle,
          );
          const classification = classifyCommentLocal(c.text, {
            postTitle: media.topicTitle,
            postCategory: media.category,
            username: c.username,
          });

          if (classification.requiresHumanAttention) {
            flaggedForHumanAttention += 1;
          }

          const workflowStatus = alreadyRepliedByAccount
            ? 'replied'
            : classification.requiresHumanAttention
              ? 'human_escalated'
              : 'unreviewed';

          incoming.push(
            storedInstagramCommentSchema.parse({
              igCommentId: c.igCommentId,
              igMediaId: media.igMediaId,
              postTitle: media.topicTitle,
              postCategory: media.category,
              username: c.username,
              text: c.text,
              timestamp: c.timestamp,
              likeCount: c.likeCount,
              source: adapter.mode,
              alreadyRepliedByAccount,
              existingReplies: c.replies,
              classification,
              workflowStatus,
              firstSeenAt: nowIso,
              updatedAt: nowIso,
            }),
          );
        }
      } catch (err) {
        const msg = sanitizeSecrets(err instanceof Error ? err.message : String(err));
        errors.push(`media ${media.igMediaId}: ${msg}`);
        await this.store.appendAudit('comments.sync_media_failed', 'error', {
          igMediaId: media.igMediaId,
          error: msg,
        });
        if (err instanceof RateLimitExceededError) {
          break;
        }
      }
    }

    const upsert = await this.commentStore.upsertComments(incoming);

    const summary = commentSyncSummarySchema.parse({
      startedAt,
      finishedAt: this.nowFn().toISOString(),
      adapterMode: adapter.mode,
      skippedByKillSwitch: false,
      mediaScanned: mediaList.length,
      commentsFetched,
      newCommentsAdded: upsert.addedCount,
      duplicatesSkipped: upsert.duplicatesSkipped,
      flaggedForHumanAttention,
      apiCallsUsed,
      errors,
    });

    await this.store.appendAudit(
      'comments.synced',
      errors.length > 0 ? 'warn' : 'info',
      summary as unknown as Record<string, unknown>,
    );

    if (flaggedForHumanAttention > 0) {
      await this.store.appendAudit('comments.human_attention_flagged', 'warn', {
        count: flaggedForHumanAttention,
      });
    }

    return summary;
  }
}

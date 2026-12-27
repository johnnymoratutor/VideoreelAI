import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { SlidingWindowRateLimiter } from '../instagram/rate-limiter';
import { type StoredInstagramComment } from '../schema/comments.schema';
import { CommentStore } from '../store/comment-store';
import { IntelligenceStore } from '../store/intelligence-store';
import { draftContextualReplyLocal, validateReplySafety } from './reply-drafter';
import {
  createReplyPublishAdapter,
  type InstagramReplyPublishAdapter,
  type PublishReplyResult,
} from './reply-publisher';

export interface ReplyHistoryRecord {
  idempotencyKey: string;
  igCommentId: string;
  igMediaId: string;
  action: 'drafted' | 'edited' | 'approved_and_published' | 'rejected';
  replyText?: string;
  publishedReplyId?: string;
  mode?: string;
  simulated?: boolean;
  actor: 'human-admin' | 'system-drafter' | 'auto-reply-policy';
  reason?: string;
  ts: string;
}

export interface CommentApprovalServiceOptions {
  store?: IntelligenceStore;
  commentStore?: CommentStore;
  publishAdapter?: InstagramReplyPublishAdapter;
  rateLimiter?: SlidingWindowRateLimiter;
}

export function buildCommentReplyIdempotencyKey(igCommentId: string): string {
  return createHash('sha256').update(`ig-comment-reply::${igCommentId}`).digest('hex').slice(0, 24);
}

/**
 * Stage 5G Human-in-the-Loop Comment Approval Service.
 * Implements the 3 mandatory human actions:
 *   1) approveAndReply ("Aprobar y responder")
 *   2) editDraft ("Editar respuesta")
 *   3) rejectDraft ("Rechazar respuesta")
 * Enforces Kill Switch, content safety validation, rate limiting, and strict
 * duplicate-reply prevention backed by an append-only reply-history.jsonl log.
 */
export class CommentApprovalService {
  private readonly store: IntelligenceStore;
  private readonly commentStore: CommentStore;
  private readonly customAdapter?: InstagramReplyPublishAdapter;
  private readonly customRateLimiter?: SlidingWindowRateLimiter;
  public readonly replyHistoryPath: string;

  constructor(options: CommentApprovalServiceOptions = {}) {
    this.store = options.store ?? new IntelligenceStore();
    this.commentStore = options.commentStore ?? new CommentStore(this.store.baseDir);
    this.customAdapter = options.publishAdapter;
    this.customRateLimiter = options.rateLimiter;
    this.replyHistoryPath = path.join(this.store.baseDir, 'reply-history.jsonl');
  }

  private async appendReplyHistory(rec: ReplyHistoryRecord): Promise<void> {
    await mkdir(this.store.baseDir, { recursive: true });
    await appendFile(this.replyHistoryPath, JSON.stringify(rec) + '\n', 'utf-8');
  }

  public async loadReplyHistory(): Promise<ReplyHistoryRecord[]> {
    if (!existsSync(this.replyHistoryPath)) return [];
    const text = await readFile(this.replyHistoryPath, 'utf-8');
    const out: ReplyHistoryRecord[] = [];
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        out.push(JSON.parse(trimmed) as ReplyHistoryRecord);
      } catch {
        // Skip malformed partial lines
      }
    }
    return out;
  }

  private async hasAlreadyPublishedReply(igCommentId: string): Promise<boolean> {
    const key = buildCommentReplyIdempotencyKey(igCommentId);
    const history = await this.loadReplyHistory();
    return history.some(
      (r) =>
        (r.idempotencyKey === key || r.igCommentId === igCommentId) &&
        r.action === 'approved_and_published',
    );
  }

  public async draftReplyForComment(igCommentId: string): Promise<StoredInstagramComment> {
    const file = await this.commentStore.load();
    const target = file.items.find((c) => c.igCommentId === igCommentId);
    if (!target) {
      throw new Error(`Comentario no encontrado: ${igCommentId}`);
    }
    const drafted = draftContextualReplyLocal(target);
    const nextStatus =
      target.alreadyRepliedByAccount || target.workflowStatus === 'replied'
        ? 'replied'
        : target.classification.requiresHumanAttention
          ? 'human_escalated'
          : 'draft_ready';

    const updated = await this.commentStore.updateComment(igCommentId, (cur) => ({
      ...cur,
      suggestedReply: drafted.suggestedReply,
      workflowStatus: nextStatus,
      updatedAt: new Date().toISOString(),
    }));

    await this.appendReplyHistory({
      idempotencyKey: buildCommentReplyIdempotencyKey(igCommentId),
      igCommentId,
      igMediaId: target.igMediaId,
      action: 'drafted',
      replyText: drafted.suggestedReply,
      actor: 'system-drafter',
      ts: new Date().toISOString(),
    });
    await this.store.appendAudit('reply.drafted', 'info', {
      igCommentId,
      category: target.classification.category,
      recommendedAction: drafted.recommendedAction,
      safetyValid: drafted.safety.valid,
    });

    return updated;
  }

  public async draftAllPending(): Promise<{ draftedCount: number; skippedCount: number }> {
    const file = await this.commentStore.load();
    let draftedCount = 0;
    let skippedCount = 0;

    for (const item of file.items) {
      if (
        item.alreadyRepliedByAccount ||
        item.workflowStatus === 'replied' ||
        item.workflowStatus === 'rejected' ||
        item.workflowStatus === 'ignored_spam'
      ) {
        skippedCount += 1;
        continue;
      }
      await this.draftReplyForComment(item.igCommentId);
      draftedCount += 1;
    }

    return { draftedCount, skippedCount };
  }

  /**
   * Human Action #2: Edit suggested reply text (validates safety, never publishes automatically).
   */
  public async editDraft(
    igCommentId: string,
    editedText: string,
    options: { allowCustomCommercialPriceByHuman?: boolean } = {},
  ): Promise<StoredInstagramComment> {
    const trimmed = editedText.trim();
    const safety = validateReplySafety(trimmed, {
      allowCustomCommercialPriceByHuman: options.allowCustomCommercialPriceByHuman ?? true,
    });
    if (!safety.valid) {
      throw new Error(`Edición rechazada por validación de seguridad: ${safety.violations.join(' ')}`);
    }

    const updated = await this.commentStore.updateComment(igCommentId, (cur) => {
      if (cur.alreadyRepliedByAccount || cur.workflowStatus === 'replied') {
        throw new Error('Este comentario ya fue respondido; no se puede editar su borrador.');
      }
      return {
        ...cur,
        suggestedReply: trimmed,
        workflowStatus: 'edited',
        updatedAt: new Date().toISOString(),
      };
    });

    await this.appendReplyHistory({
      idempotencyKey: buildCommentReplyIdempotencyKey(igCommentId),
      igCommentId,
      igMediaId: updated.igMediaId,
      action: 'edited',
      replyText: trimmed,
      actor: 'human-admin',
      ts: new Date().toISOString(),
    });
    await this.store.appendAudit('reply.edited', 'info', { igCommentId });
    return updated;
  }

  /**
   * Human Action #3: Reject suggested reply (zero publication guaranteed).
   */
  public async rejectDraft(
    igCommentId: string,
    reason = 'Rechazada por el administrador',
  ): Promise<StoredInstagramComment> {
    const updated = await this.commentStore.updateComment(igCommentId, (cur) => {
      if (cur.alreadyRepliedByAccount || cur.workflowStatus === 'replied') {
        throw new Error('Este comentario ya fue respondido previamente.');
      }
      return {
        ...cur,
        workflowStatus: cur.classification.category === 'H' ? 'ignored_spam' : 'rejected',
        updatedAt: new Date().toISOString(),
      };
    });

    await this.appendReplyHistory({
      idempotencyKey: buildCommentReplyIdempotencyKey(igCommentId),
      igCommentId,
      igMediaId: updated.igMediaId,
      action: 'rejected',
      actor: 'human-admin',
      reason,
      ts: new Date().toISOString(),
    });
    await this.store.appendAudit('reply.rejected', 'info', {
      igCommentId,
      category: updated.classification.category,
      reason,
    });
    return updated;
  }

  /**
   * Human Action #1: Approve and publish reply after passing Kill Switch,
   * duplicate-reply lock, safety check, and rate limiter.
   */
  public async approveAndReply(
    igCommentId: string,
    options: {
      overrideText?: string;
      actor?: 'human-admin' | 'auto-reply-policy';
    } = {},
  ): Promise<{ comment: StoredInstagramComment; publishResult: PublishReplyResult }> {
    const config = await this.store.loadConfig();
    if (config.killSwitch) {
      await this.store.appendAudit('reply.blocked_kill_switch', 'warn', { igCommentId });
      throw new Error(
        'Publicación de respuesta detenida: el interruptor Kill Switch de Etapa 5 está activado.',
      );
    }

    const file = await this.commentStore.load();
    const target = file.items.find((c) => c.igCommentId === igCommentId);
    if (!target) {
      throw new Error(`Comentario no encontrado: ${igCommentId}`);
    }

    if (
      target.alreadyRepliedByAccount ||
      target.publishedReplyId ||
      target.workflowStatus === 'replied' ||
      (await this.hasAlreadyPublishedReply(igCommentId))
    ) {
      await this.store.appendAudit('reply.duplicate_blocked', 'warn', { igCommentId });
      throw new Error(
        `Protección anti-duplicados: el comentario ${igCommentId} ya recibió una respuesta publicada.`,
      );
    }

    const actor = options.actor ?? 'human-admin';
    const message = (options.overrideText ?? target.suggestedReply ?? '').trim();
    if (!message) {
      throw new Error('No hay texto de respuesta listo para aprobar. Genera o edita un borrador primero.');
    }

    // For Category H (spam/offensive), block publishing the internal warning placeholder text
    if (message.startsWith('Recomendación de seguridad: NO responder')) {
      throw new Error(
        'Este borrador es una recomendación interna de no responder a spam/ofensivo. Edita un texto real si decides contestar o pulsa Rechazar.',
      );
    }

    const safety = validateReplySafety(message, {
      allowCustomCommercialPriceByHuman: actor === 'human-admin',
    });
    if (!safety.valid) {
      await this.store.appendAudit('reply.safety_blocked', 'error', {
        igCommentId,
        violations: safety.violations,
      });
      throw new Error(`Respuesta bloqueada por validación de seguridad: ${safety.violations.join(' ')}`);
    }

    const adapter = this.customAdapter ?? createReplyPublishAdapter(config);
    const limiter =
      this.customRateLimiter ??
      new SlidingWindowRateLimiter(config.rateLimit, {
        enforceDailyLimit: adapter.mode === 'make-bridge',
      });
    limiter.acquire();

    const idempotencyKey = buildCommentReplyIdempotencyKey(igCommentId);
    const publishResult = await adapter.publishReply({
      igCommentId,
      igMediaId: target.igMediaId,
      message,
      idempotencyKey,
    });

    const updated = await this.commentStore.updateComment(igCommentId, (cur) => ({
      ...cur,
      suggestedReply: message,
      approvedReplyText: message,
      publishedReplyId: publishResult.publishedReplyId,
      repliedAt: publishResult.publishedAt,
      alreadyRepliedByAccount: true,
      workflowStatus: 'replied',
      updatedAt: publishResult.publishedAt,
    }));

    await this.appendReplyHistory({
      idempotencyKey,
      igCommentId,
      igMediaId: target.igMediaId,
      action: 'approved_and_published',
      replyText: message,
      publishedReplyId: publishResult.publishedReplyId,
      mode: publishResult.mode,
      simulated: publishResult.simulated,
      actor,
      ts: publishResult.publishedAt,
    });

    await this.store.appendAudit('reply.published', 'info', {
      igCommentId,
      publishedReplyId: publishResult.publishedReplyId,
      mode: publishResult.mode,
      simulated: publishResult.simulated,
      actor,
    });

    return { comment: updated, publishResult };
  }
}

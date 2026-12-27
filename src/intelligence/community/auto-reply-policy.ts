import {
  HUMAN_MANDATORY_CATEGORIES,
  type CommentCategory,
  type StoredInstagramComment,
} from '../schema/comments.schema';
import {
  AUTO_REPLY_HARD_BLOCKED_CATEGORIES,
  AUTO_REPLY_SAFE_CATEGORIES,
  type AutoReplySafeCategory,
  type IntelligenceConfig,
  type PreApprovedTemplate,
} from '../schema/config.schema';
import { CommentStore } from '../store/comment-store';
import { IntelligenceStore } from '../store/intelligence-store';
import { CommentApprovalService, type ReplyHistoryRecord } from './approval-service';
import { draftContextualReplyLocal, validateReplySafety } from './reply-drafter';

export type AutoReplyDecisionCode =
  | 'auto_reply_allowed'
  | 'blocked_disabled'
  | 'blocked_kill_switch'
  | 'blocked_hard_human_mandatory'
  | 'blocked_category_not_enabled'
  | 'blocked_low_confidence'
  | 'blocked_already_replied'
  | 'blocked_rejected_or_spam'
  | 'blocked_rate_limit_hour'
  | 'blocked_rate_limit_day'
  | 'blocked_cooldown'
  | 'blocked_safety_validation'
  | 'blocked_no_preapproved_template';

export interface AutoReplyUsageCounters {
  repliedLastHour: number;
  repliedLast24h: number;
  lastAutoReplyAt: string | null;
  secondsSinceLastAutoReply: number | null;
}

export interface AutoReplyEvaluation {
  igCommentId: string;
  username: string;
  category: CommentCategory;
  eligible: boolean;
  decision: AutoReplyDecisionCode;
  reason: string;
  candidateReply?: string;
  templateIdUsed?: string;
}

export interface AutoReplyCycleResult {
  startedAt: string;
  finishedAt: string;
  dryRun: boolean;
  autoReplyEnabled: boolean;
  killSwitch: boolean;
  adapterMode: IntelligenceConfig['adapterMode'];
  usageBefore: AutoReplyUsageCounters;
  usageAfter: AutoReplyUsageCounters;
  evaluatedCount: number;
  eligibleCount: number;
  repliedCount: number;
  blockedCount: number;
  evaluations: AutoReplyEvaluation[];
  publishedIds: string[];
  errors: string[];
}

const HARD_BLOCKED_SET = new Set<string>(AUTO_REPLY_HARD_BLOCKED_CATEGORIES);
const SAFE_SET = new Set<string>(AUTO_REPLY_SAFE_CATEGORIES);

export function isCategoryHardBlockedForAutoReply(category: CommentCategory): boolean {
  return (
    HUMAN_MANDATORY_CATEGORIES.has(category) ||
    HARD_BLOCKED_SET.has(category) ||
    !SAFE_SET.has(category)
  );
}

export function renderPreApprovedTemplate(
  template: PreApprovedTemplate,
  comment: StoredInstagramComment,
): string {
  const cleanHandle = comment.username.replace(/^@/, '');
  return template.text
    .replaceAll('{{username}}', cleanHandle)
    .replaceAll('{{postTitle}}', comment.postTitle);
}

export function computeAutoReplyUsage(
  history: ReplyHistoryRecord[],
  now: Date = new Date(),
): AutoReplyUsageCounters {
  const nowMs = now.getTime();
  const oneHourMs = 60 * 60 * 1000;
  const oneDayMs = 24 * 60 * 60 * 1000;

  let repliedLastHour = 0;
  let repliedLast24h = 0;
  let latestTsMs: number | null = null;

  for (const rec of history) {
    if (rec.action !== 'approved_and_published' || rec.actor !== 'auto-reply-policy') {
      continue;
    }
    const tsMs = Date.parse(rec.ts);
    if (!Number.isFinite(tsMs)) continue;
    const ageMs = nowMs - tsMs;
    if (ageMs >= 0 && ageMs <= oneHourMs) {
      repliedLastHour += 1;
    }
    if (ageMs >= 0 && ageMs <= oneDayMs) {
      repliedLast24h += 1;
    }
    if (latestTsMs === null || tsMs > latestTsMs) {
      latestTsMs = tsMs;
    }
  }

  return {
    repliedLastHour,
    repliedLast24h,
    lastAutoReplyAt: latestTsMs !== null ? new Date(latestTsMs).toISOString() : null,
    secondsSinceLastAutoReply:
      latestTsMs !== null ? Math.max(0, Math.floor((nowMs - latestTsMs) / 1000)) : null,
  };
}

/**
 * Pure, deterministic policy evaluator for Stage 5H controlled auto-replies.
 * Never allows F, G, H, I (or D) regardless of config, never bypasses Kill Switch,
 * frequency limits, cooldown, or content safety validation.
 */
export function evaluateCommentForAutoReply(
  comment: StoredInstagramComment,
  config: IntelligenceConfig,
  usage: AutoReplyUsageCounters,
  options: { previewIgnoringGlobalSwitch?: boolean } = {},
): AutoReplyEvaluation {
  const base = {
    igCommentId: comment.igCommentId,
    username: comment.username,
    category: comment.classification.category,
  };

  if (
    comment.alreadyRepliedByAccount ||
    comment.publishedReplyId ||
    comment.workflowStatus === 'replied'
  ) {
    return {
      ...base,
      eligible: false,
      decision: 'blocked_already_replied',
      reason: 'Ya cuenta con una respuesta publicada (protección anti-duplicados).',
    };
  }

  if (comment.workflowStatus === 'rejected' || comment.workflowStatus === 'ignored_spam') {
    return {
      ...base,
      eligible: false,
      decision: 'blocked_rejected_or_spam',
      reason: 'Comentario rechazado o archivado como spam por el administrador.',
    };
  }

  if (config.killSwitch) {
    return {
      ...base,
      eligible: false,
      decision: 'blocked_kill_switch',
      reason: 'Kill Switch de Etapa 5 activo: automatización detenida inmediatamente.',
    };
  }

  const cat = comment.classification.category;
  if (
    isCategoryHardBlockedForAutoReply(cat) ||
    comment.classification.requiresHumanAttention ||
    comment.classification.riskLevel === 'alto' ||
    !comment.classification.autoReplyEligible
  ) {
    return {
      ...base,
      eligible: false,
      decision: 'blocked_hard_human_mandatory',
      reason: `Categoría ${cat} bloqueada por seguridad en código: requiere siempre revisión humana.`,
    };
  }

  if (!config.autoReplyEnabled && !options.previewIgnoringGlobalSwitch) {
    return {
      ...base,
      eligible: false,
      decision: 'blocked_disabled',
      reason: 'Respuestas automáticas desactivadas (autoReplyEnabled = false).',
    };
  }

  const policy = config.autoReplyPolicy;
  const enabledSet = new Set<AutoReplySafeCategory>(policy.enabledCategories);
  if (!enabledSet.has(cat as AutoReplySafeCategory)) {
    return {
      ...base,
      eligible: false,
      decision: 'blocked_category_not_enabled',
      reason: `Categoría ${cat} no está autorizada en la lista blanca activa.`,
    };
  }

  if (comment.classification.confidence < policy.minConfidence) {
    return {
      ...base,
      eligible: false,
      decision: 'blocked_low_confidence',
      reason: `Confianza (${Math.round(comment.classification.confidence * 100)}%) inferior al umbral (${Math.round(policy.minConfidence * 100)}%).`,
    };
  }

  if (usage.repliedLastHour >= policy.maxAutoRepliesPerHour) {
    return {
      ...base,
      eligible: false,
      decision: 'blocked_rate_limit_hour',
      reason: `Límite horario alcanzado (${usage.repliedLastHour}/${policy.maxAutoRepliesPerHour} respuestas/hora).`,
    };
  }

  if (usage.repliedLast24h >= policy.maxAutoRepliesPerDay) {
    return {
      ...base,
      eligible: false,
      decision: 'blocked_rate_limit_day',
      reason: `Límite diario alcanzado (${usage.repliedLast24h}/${policy.maxAutoRepliesPerDay} respuestas/24h).`,
    };
  }

  if (
    policy.minCooldownSecondsBetweenReplies > 0 &&
    usage.secondsSinceLastAutoReply !== null &&
    usage.secondsSinceLastAutoReply < policy.minCooldownSecondsBetweenReplies
  ) {
    const waitSec = policy.minCooldownSecondsBetweenReplies - usage.secondsSinceLastAutoReply;
    return {
      ...base,
      eligible: false,
      decision: 'blocked_cooldown',
      reason: `Enfriamiento activo entre respuestas automáticas (faltan ${waitSec}s).`,
    };
  }

  // Pick candidate text (template if strict mode, otherwise suggestedReply / contextual draft)
  let candidateReply = '';
  let templateIdUsed: string | undefined;

  if (policy.requirePreApprovedTemplateOnly) {
    const tpl = policy.preApprovedTemplates.find((t) => t.active && t.category === cat);
    if (!tpl) {
      return {
        ...base,
        eligible: false,
        decision: 'blocked_no_preapproved_template',
        reason: `Modo estricto activo y no existe plantilla pre-aprobada para la categoría ${cat}.`,
      };
    }
    candidateReply = renderPreApprovedTemplate(tpl, comment);
    templateIdUsed = tpl.id;
  } else {
    candidateReply = (
      comment.suggestedReply ?? draftContextualReplyLocal(comment).suggestedReply
    ).trim();
  }

  const safety = validateReplySafety(candidateReply, {
    allowCustomCommercialPriceByHuman: false,
  });
  if (!safety.valid) {
    return {
      ...base,
      eligible: false,
      decision: 'blocked_safety_validation',
      reason: `Bloqueada por validación de seguridad: ${safety.violations.join(' ')}`,
    };
  }

  return {
    ...base,
    eligible: true,
    decision: 'auto_reply_allowed',
    reason: `Elegible bajo política controlada (Categoría ${cat} · confianza ${Math.round(comment.classification.confidence * 100)}%).`,
    candidateReply,
    templateIdUsed,
  };
}

export interface AutoReplyExecutorOptions {
  store?: IntelligenceStore;
  commentStore?: CommentStore;
  approvalService?: CommentApprovalService;
}

/**
 * Controlled Stage 5H Auto-Reply Executor.
 * Defaults to dryRun = true and strictly routes every real/mock publish through
 * CommentApprovalService so duplicate locks, safety checks, rate limits, and
 * append-only audit logs can never be bypassed.
 */
export class AutoReplyExecutor {
  private readonly store: IntelligenceStore;
  private readonly commentStore: CommentStore;
  private readonly approvalService: CommentApprovalService;

  constructor(options: AutoReplyExecutorOptions = {}) {
    this.store = options.store ?? new IntelligenceStore();
    this.commentStore = options.commentStore ?? new CommentStore(this.store.baseDir);
    this.approvalService =
      options.approvalService ??
      new CommentApprovalService({ store: this.store, commentStore: this.commentStore });
  }

  public async getPolicyStatus(now: Date = new Date()) {
    const [config, commentsFile, history] = await Promise.all([
      this.store.loadConfig(),
      this.commentStore.load(),
      this.approvalService.loadReplyHistory(),
    ]);
    const usage = computeAutoReplyUsage(history, now);
    const preview = commentsFile.items.map((c) =>
      evaluateCommentForAutoReply(c, config, usage, { previewIgnoringGlobalSwitch: false }),
    );
    const previewIfEnabled = commentsFile.items.map((c) =>
      evaluateCommentForAutoReply(c, config, usage, { previewIgnoringGlobalSwitch: true }),
    );

    return {
      autoReplyEnabled: config.autoReplyEnabled,
      killSwitch: config.killSwitch,
      adapterMode: config.adapterMode,
      policy: config.autoReplyPolicy,
      allowedCandidateCategories: [...AUTO_REPLY_SAFE_CATEGORIES],
      hardBlockedCategories: [...AUTO_REPLY_HARD_BLOCKED_CATEGORIES],
      usage,
      eligibleNowCount: preview.filter((p) => p.eligible).length,
      eligibleIfEnabledCount: previewIfEnabled.filter((p) => p.eligible).length,
      preview,
    };
  }

  public async runCycle(
    options: { dryRun?: boolean; now?: Date } = {},
  ): Promise<AutoReplyCycleResult> {
    const startedAt = (options.now ?? new Date()).toISOString();
    const now = options.now ?? new Date();
    const dryRun = options.dryRun ?? true;

    const [config, commentsFile, history] = await Promise.all([
      this.store.loadConfig(),
      this.commentStore.load(),
      this.approvalService.loadReplyHistory(),
    ]);

    const usageBefore = computeAutoReplyUsage(history, now);
    // Live mutable usage tracker during this cycle so limits & cooldown apply immediately
    const runningUsage: AutoReplyUsageCounters = { ...usageBefore };

    const evaluations: AutoReplyEvaluation[] = [];
    const publishedIds: string[] = [];
    const errors: string[] = [];
    let eligibleCount = 0;
    let repliedCount = 0;

    for (const comment of commentsFile.items) {
      const evalResult = evaluateCommentForAutoReply(comment, config, runningUsage, {
        previewIgnoringGlobalSwitch: false,
      });
      evaluations.push(evalResult);

      if (!evalResult.eligible || !evalResult.candidateReply) {
        continue;
      }
      eligibleCount += 1;

      if (dryRun) {
        continue;
      }

      try {
        const res = await this.approvalService.approveAndReply(comment.igCommentId, {
          overrideText: evalResult.candidateReply,
          actor: 'auto-reply-policy',
        });
        repliedCount += 1;
        publishedIds.push(res.publishResult.publishedReplyId);
        runningUsage.repliedLastHour += 1;
        runningUsage.repliedLast24h += 1;
        runningUsage.lastAutoReplyAt = res.publishResult.publishedAt;
        runningUsage.secondsSinceLastAutoReply = 0;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${comment.igCommentId}: ${msg}`);
      }
    }

    const finishedAt = new Date().toISOString();
    const blockedCount = evaluations.filter((e) => !e.eligible).length;

    await this.store.appendAudit('autoreply.cycle_completed', errors.length > 0 ? 'warn' : 'info', {
      dryRun,
      autoReplyEnabled: config.autoReplyEnabled,
      killSwitch: config.killSwitch,
      adapterMode: config.adapterMode,
      evaluatedCount: evaluations.length,
      eligibleCount,
      repliedCount,
      blockedCount,
      errorsCount: errors.length,
    });

    return {
      startedAt,
      finishedAt,
      dryRun,
      autoReplyEnabled: config.autoReplyEnabled,
      killSwitch: config.killSwitch,
      adapterMode: config.adapterMode,
      usageBefore,
      usageAfter: runningUsage,
      evaluatedCount: evaluations.length,
      eligibleCount,
      repliedCount,
      blockedCount,
      evaluations,
      publishedIds,
      errors,
    };
  }
}

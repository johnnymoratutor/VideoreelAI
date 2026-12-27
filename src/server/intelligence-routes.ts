import { type IncomingMessage, type ServerResponse } from 'node:http';
import {
  AnalyticsCollector,
  AutoReplyExecutor,
  autoReplyPolicySchema,
  classifyCommentLocal,
  COMMENT_CATEGORIES,
  COMMENT_CATEGORY_META,
  CommentApprovalService,
  CommentStore,
  CommentSyncService,
  computeSnapshotDelta,
  ContentRecommendationEngine,
  createAnalyticsAdapter,
  editorialObjectiveSchema,
  GeminiAnalyticsInterpreter,
  type InstagramAdapterMode,
  instagramAdapterModeSchema,
  INTELLIGENCE_CATEGORY_LABELS,
  IntelligenceReportStore,
  IntelligenceStore,
  type MediaMetricsSnapshot,
  metaAuthHostSchema,
  recommendationStatusSchema,
  RecommendationStore,
  reportPeriodTypeSchema,
  type SnapshotEvolutionDelta,
  type TrackedMediaItem,
} from '../intelligence';

export interface IntelligenceRouteHelpers {
  sendJson: (res: ServerResponse, statusCode: number, body: unknown) => void;
  readJsonBody: (req: IncomingMessage) => Promise<Record<string, unknown>>;
}

export interface EnrichedReelPerformance {
  media: TrackedMediaItem;
  categoryLabel: string;
  latest: MediaMetricsSnapshot | null;
  delta: SnapshotEvolutionDelta | null;
  snapshotCount: number;
  history: MediaMetricsSnapshot[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function avg(values: number[]): number | null {
  if (values.length === 0) return null;
  return round2(values.reduce((a, b) => a + b, 0) / values.length);
}

export async function buildIntelligenceOverview(store: IntelligenceStore) {
  const [config, mediaIndex, allSnapshots, accountHistory, audit] = await Promise.all([
    store.loadConfig(),
    store.loadMediaIndex(),
    store.loadSnapshots(),
    store.loadAccountHistory(),
    store.loadAuditEvents(40),
  ]);

  const byMedia = new Map<string, MediaMetricsSnapshot[]>();
  for (const snap of allSnapshots) {
    const arr = byMedia.get(snap.igMediaId) ?? [];
    arr.push(snap);
    byMedia.set(snap.igMediaId, arr);
  }

  const posts: EnrichedReelPerformance[] = mediaIndex.items.map((media) => {
    const history = byMedia.get(media.igMediaId) ?? [];
    const latest = history.at(-1) ?? null;
    const prev = history.length >= 2 ? history.at(-2)! : null;
    const delta = prev && latest ? computeSnapshotDelta(prev, latest) : null;
    const categoryLabel = media.category
      ? INTELLIGENCE_CATEGORY_LABELS[media.category]
      : 'Sin clasificar';
    return {
      media,
      categoryLabel,
      latest,
      delta,
      snapshotCount: history.length,
      history,
    };
  });

  let totalViews = 0;
  let totalReach = 0;
  let totalLikes = 0;
  let totalComments = 0;
  let totalShares = 0;
  let totalSaved = 0;
  const engReachList: number[] = [];
  const saveRateList: number[] = [];
  const completionList: number[] = [];
  const watchTimeList: number[] = [];

  for (const p of posts) {
    const s = p.latest;
    if (!s) continue;
    totalViews += s.views ?? 0;
    totalReach += s.reach ?? 0;
    totalLikes += s.likes;
    totalComments += s.comments;
    totalShares += s.shares ?? 0;
    totalSaved += s.saved ?? 0;
    if (s.derived.engagementRateByReachPct !== null) {
      engReachList.push(s.derived.engagementRateByReachPct);
    }
    if (s.derived.saveRateByReachPct !== null) {
      saveRateList.push(s.derived.saveRateByReachPct);
    }
    if (s.derived.completionProxyPct !== null) {
      completionList.push(s.derived.completionProxyPct);
    }
    if (s.avgWatchTimeMs !== null) {
      watchTimeList.push(s.avgWatchTimeMs);
    }
  }

  const totalInteractions = totalLikes + totalComments + totalShares + totalSaved;
  const latestAccount = accountHistory.at(-1) ?? null;
  const firstAccount = accountHistory.length >= 2 ? accountHistory[0]! : null;
  const followersDeltaPeriod =
    latestAccount?.followersCount !== null &&
    latestAccount?.followersCount !== undefined &&
    firstAccount?.followersCount !== null &&
    firstAccount?.followersCount !== undefined
      ? latestAccount.followersCount - firstAccount.followersCount
      : null;

  const lastSyncEvent = [...audit].reverse().find((e) => e.event === 'sync.completed');

  return {
    config,
    credentialsStatus: {
      metaTokenConfigured: Boolean(process.env.INSTAGRAM_ACCESS_TOKEN),
      makeBridgeConfigured: Boolean(process.env.MAKE_STAGE5_READ_WEBHOOK_URL),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    },
    summary: {
      totalPosts: posts.length,
      reconciledStage4Count: posts.filter((p) => p.media.reconciledFromStage4).length,
      totalSnapshots: allSnapshots.length,
      totalViews,
      totalReach,
      totalInteractions,
      totalLikes,
      totalComments,
      totalShares,
      totalSaved,
      avgEngagementRateByReachPct: avg(engReachList),
      avgSaveRateByReachPct: avg(saveRateList),
      avgCompletionProxyPct: avg(completionList),
      avgWatchTimeMs: avg(watchTimeList),
      followersCount: latestAccount?.followersCount ?? null,
      netFollowers24h: latestAccount?.netFollowers24h ?? null,
      follows24h: latestAccount?.follows24h ?? null,
      profileViews24h: latestAccount?.profileViews24h ?? null,
      followersDeltaPeriod,
      below100FollowersLimitation: latestAccount?.below100FollowersLimitation ?? false,
      lastSyncAt: lastSyncEvent?.ts ?? mediaIndex.updatedAt,
    },
    accountEvolution: accountHistory,
    posts,
    categories: INTELLIGENCE_CATEGORY_LABELS,
    audit: [...audit].reverse(),
    stageCapabilities: {
      analyticsActive: true,
      geminiReportsReady: true,
      recommendationsReady: true,
      commentsReady: true,
      autoReplyReady: true,
    },
  };
}

async function buildCommentsPayload(commentStore: CommentStore) {
  const file = await commentStore.load();
  const countsByCategory: Record<string, number> = {};
  for (const code of COMMENT_CATEGORIES) {
    countsByCategory[code] = 0;
  }
  let pending = 0;
  let replied = 0;
  let rejected = 0;
  let requiresHuman = 0;
  for (const item of file.items) {
    countsByCategory[item.classification.category] =
      (countsByCategory[item.classification.category] ?? 0) + 1;
    if (item.alreadyRepliedByAccount || item.workflowStatus === 'replied') {
      replied += 1;
    } else if (item.workflowStatus === 'rejected' || item.workflowStatus === 'ignored_spam') {
      rejected += 1;
    } else {
      pending += 1;
    }
    if (item.classification.requiresHumanAttention) {
      requiresHuman += 1;
    }
  }
  return {
    items: file.items,
    countsByCategory,
    summary: {
      total: file.items.length,
      pending,
      replied,
      rejected,
      requiresHuman,
    },
    categoryMeta: COMMENT_CATEGORY_META,
  };
}

/**
 * Isolated Stage 5 REST API router mounted under /api/intelligence/*.
 * Any error is contained cleanly inside this boundary without affecting Stage 4.
 */
export async function handleIntelligenceRequest(
  req: IncomingMessage,
  res: ServerResponse,
  pathname: string,
  helpers: IntelligenceRouteHelpers,
  options: { dataDir?: string } = {},
): Promise<boolean> {
  if (!pathname.startsWith('/api/intelligence')) {
    return false;
  }

  const method = req.method ?? 'GET';
  const store = new IntelligenceStore(options.dataDir);
  const reportStore = new IntelligenceReportStore(store.baseDir);
  const recommendationStore = new RecommendationStore(store.baseDir);
  const commentStore = new CommentStore(store.baseDir);

  try {
    if (method === 'GET' && pathname === '/api/intelligence/overview') {
      const overview = await buildIntelligenceOverview(store);
      helpers.sendJson(res, 200, overview);
      return true;
    }

    if (method === 'POST' && pathname === '/api/intelligence/sync') {
      const body = await helpers.readJsonBody(req);
      const force = Boolean(body.force);
      const requestedMode =
        typeof body.adapterMode === 'string'
          ? instagramAdapterModeSchema.parse(body.adapterMode)
          : undefined;

      const config = await store.loadConfig();
      const effectiveMode: InstagramAdapterMode = requestedMode ?? config.adapterMode;
      const adapter = createAnalyticsAdapter({
        ...config,
        adapterMode: effectiveMode,
      });

      const collector = new AnalyticsCollector({ store, adapter });
      const summary = await collector.syncAnalytics({ force });
      const overview = await buildIntelligenceOverview(store);
      helpers.sendJson(res, 200, { summary, overview });
      return true;
    }

    if (method === 'POST' && pathname === '/api/intelligence/config') {
      const body = await helpers.readJsonBody(req);
      const patch: Record<string, unknown> = {
        // Hard safety lock in Stage 5C-5F: auto-replies remain disabled until Stage 5H
        autoReplyEnabled: false,
      };
      if (typeof body.killSwitch === 'boolean') {
        patch.killSwitch = body.killSwitch;
      }
      if (typeof body.adapterMode === 'string') {
        patch.adapterMode = instagramAdapterModeSchema.parse(body.adapterMode);
      }
      if (typeof body.metaAuthHost === 'string') {
        patch.metaAuthHost = metaAuthHostSchema.parse(body.metaAuthHost);
      }
      if (body.syncPolicy && typeof body.syncPolicy === 'object') {
        patch.syncPolicy = body.syncPolicy;
      }
      const saved = await store.saveConfig(patch);
      helpers.sendJson(res, 200, { config: saved });
      return true;
    }

    if (method === 'GET' && pathname === '/api/intelligence/reports') {
      const reports = await reportStore.listReports(20);
      helpers.sendJson(res, 200, { reports });
      return true;
    }

    if (method === 'POST' && pathname === '/api/intelligence/reports/generate') {
      const body = await helpers.readJsonBody(req);
      const periodType = reportPeriodTypeSchema.parse(body.periodType ?? 'weekly');
      const provider =
        body.provider === 'gemini' || body.provider === 'local' ? body.provider : 'auto';
      const windowDays =
        typeof body.windowDays === 'number' && body.windowDays >= 1 && body.windowDays <= 90
          ? Math.round(body.windowDays)
          : undefined;

      const interpreter = new GeminiAnalyticsInterpreter({ store, reportStore });
      const report = await interpreter.generateReport({ periodType, provider, windowDays });
      const reports = await reportStore.listReports(20);
      helpers.sendJson(res, 200, { report, reports });
      return true;
    }

    if (method === 'GET' && pathname === '/api/intelligence/recommendations') {
      const recommendations = await recommendationStore.load();
      helpers.sendJson(res, 200, { recommendations });
      return true;
    }

    if (method === 'POST' && pathname === '/api/intelligence/recommendations/generate') {
      const body = await helpers.readJsonBody(req);
      const count =
        typeof body.count === 'number' && body.count >= 3 && body.count <= 12
          ? Math.round(body.count)
          : 8;
      const focusObjective =
        body.focusObjective === 'all' || !body.focusObjective
          ? 'all'
          : editorialObjectiveSchema.parse(body.focusObjective);
      const audienceQuestions = Array.isArray(body.audienceQuestions)
        ? body.audienceQuestions.map((q) => String(q))
        : [];

      const engine = new ContentRecommendationEngine({ store, recommendationStore });
      const recommendations = await engine.generateRecommendations({
        count,
        focusObjective,
        audienceQuestions,
      });
      helpers.sendJson(res, 200, { recommendations });
      return true;
    }

    const recStatusMatch = pathname.match(
      /^\/api\/intelligence\/recommendations\/([a-zA-Z0-9_-]+)\/status$/,
    );
    if (method === 'POST' && recStatusMatch) {
      const recId = recStatusMatch[1]!;
      const body = await helpers.readJsonBody(req);
      const status = recommendationStatusSchema.parse(body.status);
      const note = typeof body.note === 'string' ? body.note : undefined;
      const item = await recommendationStore.updateStatus(recId, status, note);
      await store.appendAudit('recommendations.status_updated', 'info', {
        id: recId,
        status,
        autoApplyToStage4: false,
      });
      const recommendations = await recommendationStore.load();
      helpers.sendJson(res, 200, { item, recommendations });
      return true;
    }

    if (method === 'GET' && pathname === '/api/intelligence/comments') {
      const payload = await buildCommentsPayload(commentStore);
      helpers.sendJson(res, 200, payload);
      return true;
    }

    if (method === 'POST' && pathname === '/api/intelligence/comments/sync') {
      const syncService = new CommentSyncService({ store, commentStore });
      const summary = await syncService.syncComments();
      const comments = await buildCommentsPayload(commentStore);
      helpers.sendJson(res, 200, { summary, comments });
      return true;
    }

    if (method === 'POST' && pathname === '/api/intelligence/comments/classify') {
      const body = await helpers.readJsonBody(req);
      const text = String(body.text ?? '').trim();
      if (!text) {
        helpers.sendJson(res, 400, { error: 'Debes proporcionar el texto del comentario.' });
        return true;
      }
      const classification = classifyCommentLocal(text, {
        postTitle: typeof body.postTitle === 'string' ? body.postTitle : undefined,
      });
      helpers.sendJson(res, 200, { classification });
      return true;
    }

    const approvalService = new CommentApprovalService({ store, commentStore });

    if (method === 'POST' && pathname === '/api/intelligence/comments/draft-all') {
      const stats = await approvalService.draftAllPending();
      const comments = await buildCommentsPayload(commentStore);
      helpers.sendJson(res, 200, { ...stats, comments });
      return true;
    }

    const commentDraftMatch = pathname.match(
      /^\/api\/intelligence\/comments\/([a-zA-Z0-9_-]+)\/draft$/,
    );
    if (method === 'POST' && commentDraftMatch) {
      const igCommentId = commentDraftMatch[1]!;
      const comment = await approvalService.draftReplyForComment(igCommentId);
      const comments = await buildCommentsPayload(commentStore);
      helpers.sendJson(res, 200, { comment, comments });
      return true;
    }

    const commentEditMatch = pathname.match(
      /^\/api\/intelligence\/comments\/([a-zA-Z0-9_-]+)\/edit$/,
    );
    if (method === 'POST' && commentEditMatch) {
      const igCommentId = commentEditMatch[1]!;
      const body = await helpers.readJsonBody(req);
      const text = String(body.text ?? '');
      const comment = await approvalService.editDraft(igCommentId, text);
      const comments = await buildCommentsPayload(commentStore);
      helpers.sendJson(res, 200, { comment, comments });
      return true;
    }

    const commentApproveMatch = pathname.match(
      /^\/api\/intelligence\/comments\/([a-zA-Z0-9_-]+)\/approve$/,
    );
    if (method === 'POST' && commentApproveMatch) {
      const igCommentId = commentApproveMatch[1]!;
      const body = await helpers.readJsonBody(req);
      const overrideText =
        typeof body.text === 'string' && body.text.trim() ? body.text : undefined;
      const result = await approvalService.approveAndReply(igCommentId, {
        overrideText,
        actor: 'human-admin',
      });
      const comments = await buildCommentsPayload(commentStore);
      helpers.sendJson(res, 200, { ...result, comments });
      return true;
    }

    const commentRejectMatch = pathname.match(
      /^\/api\/intelligence\/comments\/([a-zA-Z0-9_-]+)\/reject$/,
    );
    if (method === 'POST' && commentRejectMatch) {
      const igCommentId = commentRejectMatch[1]!;
      const body = await helpers.readJsonBody(req);
      const reason = typeof body.reason === 'string' ? body.reason : undefined;
      const comment = await approvalService.rejectDraft(igCommentId, reason);
      const comments = await buildCommentsPayload(commentStore);
      helpers.sendJson(res, 200, { comment, comments });
      return true;
    }

    const autoReplyExecutor = new AutoReplyExecutor({
      store,
      commentStore,
      approvalService,
    });

    if (method === 'GET' && pathname === '/api/intelligence/auto-reply/policy') {
      const status = await autoReplyExecutor.getPolicyStatus();
      helpers.sendJson(res, 200, status);
      return true;
    }

    if (method === 'POST' && pathname === '/api/intelligence/auto-reply/policy') {
      const body = await helpers.readJsonBody(req);
      const current = await store.loadConfig();

      if (body.autoReplyEnabled === true && current.killSwitch) {
        helpers.sendJson(res, 400, {
          error:
            'No se pueden activar respuestas automáticas mientras el Kill Switch de Etapa 5 esté encendido.',
        });
        return true;
      }

      const patch: Record<string, unknown> = {};
      if (typeof body.autoReplyEnabled === 'boolean') {
        patch.autoReplyEnabled = body.autoReplyEnabled;
      }
      if (body.policy && typeof body.policy === 'object') {
        const mergedPolicy = autoReplyPolicySchema.parse({
          ...current.autoReplyPolicy,
          ...(body.policy as Record<string, unknown>),
        });
        patch.autoReplyPolicy = mergedPolicy;
      }

      const saved = await store.saveConfig(patch);
      const status = await autoReplyExecutor.getPolicyStatus();
      helpers.sendJson(res, 200, { config: saved, status });
      return true;
    }

    if (method === 'POST' && pathname === '/api/intelligence/auto-reply/run') {
      const body = await helpers.readJsonBody(req);
      const dryRun = body.dryRun !== false;
      const result = await autoReplyExecutor.runCycle({ dryRun });
      const [comments, status] = await Promise.all([
        buildCommentsPayload(commentStore),
        autoReplyExecutor.getPolicyStatus(),
      ]);
      helpers.sendJson(res, 200, { result, comments, status });
      return true;
    }

    const mediaHistMatch = pathname.match(/^\/api\/intelligence\/media\/([a-zA-Z0-9_-]+)\/history$/);
    if (method === 'GET' && mediaHistMatch) {
      const igMediaId = mediaHistMatch[1]!;
      const [index, history] = await Promise.all([
        store.loadMediaIndex(),
        store.loadSnapshots(igMediaId),
      ]);
      const media = index.items.find((i) => i.igMediaId === igMediaId) ?? null;
      if (!media && history.length === 0) {
        helpers.sendJson(res, 404, { error: `Publicación ${igMediaId} no encontrada en Etapa 5.` });
        return true;
      }
      const deltas = [];
      for (let i = 1; i < history.length; i += 1) {
        deltas.push(computeSnapshotDelta(history[i - 1]!, history[i]!));
      }
      helpers.sendJson(res, 200, { media, history, deltas });
      return true;
    }

    helpers.sendJson(res, 404, { error: `Ruta de Etapa 5 no encontrada: ${method} ${pathname}` });
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno en módulo de Etapa 5';
    helpers.sendJson(res, 400, { error: message });
    return true;
  }
}

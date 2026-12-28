import { type IncomingMessage, type ServerResponse } from 'node:http';
import {
  getYouTubeCredentialsStatus,
  youtubeAdapterModeSchema,
  YouTubeDistributionService,
  youtubePrivacyStatusSchema,
  YouTubeStore,
} from '../youtube';

export interface YouTubeRouteHelpers {
  sendJson: (res: ServerResponse, statusCode: number, body: unknown) => void;
  readJsonBody: (req: IncomingMessage) => Promise<Record<string, unknown>>;
}

async function buildYouTubeOverview(service: YouTubeDistributionService) {
  const [config, reusableVideos, queue, history, stats, audit, comparison] = await Promise.all([
    service.store.loadConfig(),
    service.listReusableVideos(),
    service.store.loadQueue(),
    service.store.loadHistory(),
    service.store.loadStatsSnapshots(),
    service.store.loadAuditEvents(40),
    service.buildCrossPlatformComparison(),
  ]);

  const latestStatsByVid = new Map<string, (typeof stats)[number]>();
  for (const s of stats) {
    latestStatsByVid.set(s.youtubeVideoId, s);
  }

  let totalViews = 0;
  let totalLikes = 0;
  let totalComments = 0;
  for (const s of latestStatsByVid.values()) {
    totalViews += s.views;
    totalLikes += s.likes;
    totalComments += s.comments;
  }

  const publishedCount = queue.items.filter((i) => Boolean(i.youtubeVideoId)).length;
  const pendingCount = queue.items.filter(
    (i) => i.status === 'ready' || i.status === 'scheduled' || i.status === 'draft',
  ).length;
  const failedCount = queue.items.filter((i) => i.status === 'failed').length;

  return {
    config,
    credentialsStatus: getYouTubeCredentialsStatus(),
    summary: {
      reusableAvailable: reusableVideos.filter((v) => v.mp4ExistsOnDisk || v.fallbackVideoUrl)
        .length,
      queuedTotal: queue.items.length,
      publishedCount,
      pendingCount,
      failedCount,
      totalViews,
      totalLikes,
      totalComments,
      statsSnapshotsCount: stats.length,
    },
    reusableVideos,
    queue: queue.items,
    history: history.entries,
    latestStats: [...latestStatsByVid.values()],
    comparison,
    audit: [...audit].reverse(),
  };
}

/**
 * Isolated Stage 6 YouTube Shorts REST API router mounted under /api/youtube/*.
 * Completely decoupled from Stage 4 (/api/automation/*) and Stage 5 (/api/intelligence/*).
 */
export async function handleYouTubeRequest(
  req: IncomingMessage,
  res: ServerResponse,
  pathname: string,
  helpers: YouTubeRouteHelpers,
  options: { dataDir?: string; stage5DataDir?: string; repoRoot?: string } = {},
): Promise<boolean> {
  if (!pathname.startsWith('/api/youtube')) {
    return false;
  }

  const method = req.method ?? 'GET';
  const store = new YouTubeStore(options.dataDir);
  const service = new YouTubeDistributionService({
    store,
    stage5DataDir: options.stage5DataDir,
    repoRoot: options.repoRoot,
  });

  try {
    if (method === 'GET' && pathname === '/api/youtube/overview') {
      const overview = await buildYouTubeOverview(service);
      helpers.sendJson(res, 200, overview);
      return true;
    }

    if (method === 'POST' && pathname === '/api/youtube/config') {
      const body = await helpers.readJsonBody(req);
      const patch: Record<string, unknown> = {};
      if (typeof body.killSwitch === 'boolean') patch.killSwitch = body.killSwitch;
      if (typeof body.allowPublicPublishing === 'boolean') {
        patch.allowPublicPublishing = body.allowPublicPublishing;
      }
      if (typeof body.adapterMode === 'string') {
        patch.adapterMode = youtubeAdapterModeSchema.parse(body.adapterMode);
      }
      if (typeof body.defaultPrivacyStatus === 'string') {
        const nextPriv = youtubePrivacyStatusSchema.parse(body.defaultPrivacyStatus);
        const current = await store.loadConfig();
        const allowPub =
          typeof body.allowPublicPublishing === 'boolean'
            ? body.allowPublicPublishing
            : current.allowPublicPublishing;
        if (nextPriv === 'public' && !allowPub) {
          helpers.sendJson(res, 400, {
            error:
              'Activa primero allowPublicPublishing tras validar pruebas privadas/no listadas para usar "public" por defecto.',
          });
          return true;
        }
        patch.defaultPrivacyStatus = nextPriv;
      }
      if (typeof body.maxRetries === 'number') {
        patch.maxRetries = Math.max(0, Math.min(5, Math.round(body.maxRetries)));
      }
      if (typeof body.maxUploadsPerDay === 'number') {
        patch.maxUploadsPerDay = Math.max(1, Math.min(100, Math.round(body.maxUploadsPerDay)));
      }

      const config = await store.saveConfig(patch);
      const overview = await buildYouTubeOverview(service);
      helpers.sendJson(res, 200, { config, overview });
      return true;
    }

    if (method === 'POST' && pathname === '/api/youtube/prepare') {
      const body = await helpers.readJsonBody(req);
      const projectSlug = String(body.projectSlug ?? '').trim();
      if (!projectSlug) {
        helpers.sendJson(res, 400, { error: 'Debes indicar projectSlug para preparar el Short.' });
        return true;
      }
      const privacyStatus =
        typeof body.privacyStatus === 'string'
          ? youtubePrivacyStatusSchema.parse(body.privacyStatus)
          : undefined;
      const scheduledPublishAt =
        typeof body.scheduledPublishAt === 'string' && body.scheduledPublishAt.trim()
          ? body.scheduledPublishAt.trim()
          : undefined;

      const prepared = await service.prepareFromReusableVideo(projectSlug, {
        privacyStatus,
        scheduledPublishAt,
      });
      const overview = await buildYouTubeOverview(service);
      helpers.sendJson(res, 200, { ...prepared, overview });
      return true;
    }

    const updateMatch = pathname.match(/^\/api\/youtube\/queue\/([a-zA-Z0-9_-]+)\/update$/);
    if (method === 'POST' && updateMatch) {
      const itemId = updateMatch[1]!;
      const body = await helpers.readJsonBody(req);
      const item = await service.updateQueueItem(itemId, {
        title: typeof body.title === 'string' ? body.title : undefined,
        description: typeof body.description === 'string' ? body.description : undefined,
        tags: Array.isArray(body.tags) ? body.tags.map((t) => String(t)) : undefined,
        hashtags: Array.isArray(body.hashtags) ? body.hashtags.map((h) => String(h)) : undefined,
        privacyStatus:
          typeof body.privacyStatus === 'string'
            ? youtubePrivacyStatusSchema.parse(body.privacyStatus)
            : undefined,
        scheduledPublishAt:
          body.scheduledPublishAt === null
            ? null
            : typeof body.scheduledPublishAt === 'string'
              ? body.scheduledPublishAt
              : undefined,
        status:
          body.status === 'ready' || body.status === 'scheduled' || body.status === 'cancelled'
            ? body.status
            : undefined,
      });
      const overview = await buildYouTubeOverview(service);
      helpers.sendJson(res, 200, { item, overview });
      return true;
    }

    const publishMatch = pathname.match(/^\/api\/youtube\/queue\/([a-zA-Z0-9_-]+)\/publish$/);
    if (method === 'POST' && publishMatch) {
      const itemId = publishMatch[1]!;
      const item = await service.publishQueueItem(itemId);
      const overview = await buildYouTubeOverview(service);
      helpers.sendJson(res, 200, { item, overview });
      return true;
    }

    const verifyMatch = pathname.match(
      /^\/api\/youtube\/queue\/([a-zA-Z0-9_-]+)\/verify-processing$/,
    );
    if (method === 'POST' && verifyMatch) {
      const itemId = verifyMatch[1]!;
      const item = await service.verifyProcessingStatus(itemId);
      const overview = await buildYouTubeOverview(service);
      helpers.sendJson(res, 200, { item, overview });
      return true;
    }

    if (method === 'POST' && pathname === '/api/youtube/dispatch') {
      const body = await helpers.readJsonBody(req);
      const result = await service.dispatchScheduled({
        includeFutureInMock: Boolean(body.includeFutureInMock),
      });
      const overview = await buildYouTubeOverview(service);
      helpers.sendJson(res, 200, { result, overview });
      return true;
    }

    if (method === 'POST' && pathname === '/api/youtube/stats/sync') {
      const result = await service.syncStatistics();
      const overview = await buildYouTubeOverview(service);
      helpers.sendJson(res, 200, { result, overview });
      return true;
    }

    helpers.sendJson(res, 404, { error: `Ruta YouTube no encontrada: ${method} ${pathname}` });
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error interno en módulo YouTube';
    helpers.sendJson(res, 400, { error: message });
    return true;
  }
}

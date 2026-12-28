import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { IntelligenceStore } from '../../intelligence';
import {
  createYouTubeAdapter,
  type YouTubePlatformAdapter,
} from '../api/youtube-adapter';
import {
  buildYouTubeIdempotencyKey,
  evaluateShortsEligibilityFromSpecs,
  validateMp4ForYouTubeShorts,
} from '../metadata/shorts-validator';
import { generateYouTubeMetadata } from '../metadata/youtube-seo';
import {
  type YouTubeMetadataSpec,
  youtubeMetadataSpecSchema,
  type YouTubePrivacyStatus,
  type YouTubeQueueItem,
  youtubeQueueItemSchema,
  type YouTubeStatsSnapshot,
} from '../schema/youtube.schema';
import {
  discoverReusableStage4Videos,
  type ReusableStage4Video,
  YouTubeStore,
} from '../store/youtube-store';

export interface YouTubeServiceOptions {
  store?: YouTubeStore;
  adapter?: YouTubePlatformAdapter;
  repoRoot?: string;
  stage5DataDir?: string;
  sleepFn?: (ms: number) => Promise<void>;
}

export interface CrossPlatformComparisonRow {
  projectSlug: string;
  topicTitle: string;
  category: string;
  instagram: {
    published: boolean;
    permalink?: string;
    views: number | null;
    reach: number | null;
    likes: number | null;
    comments: number | null;
    saved: number | null;
    shares: number | null;
    engagementRateByReachPct: number | null;
  } | null;
  youtube: {
    published: boolean;
    youtubeVideoId?: string;
    youtubeUrl?: string;
    privacyStatus?: YouTubePrivacyStatus;
    processingStatus?: string;
    views: number | null;
    likes: number | null;
    comments: number | null;
    subscribersGained: number | null;
    averageViewDurationSec: number | null;
    averageViewPercentage: number | null;
  } | null;
}

/**
 * Isolated Stage 6 YouTube Shorts Distribution & Analytics Service.
 * Reuses Stage 4 MP4 files strictly read-only, never re-renders videos,
 * enforces private/unlisted lock by default, prevents duplicates, and keeps
 * YouTube failures completely isolated from Instagram (Stage 4 & Stage 5).
 */
export class YouTubeDistributionService {
  public readonly store: YouTubeStore;
  private readonly customAdapter?: YouTubePlatformAdapter;
  private readonly repoRoot: string;
  private readonly stage5DataDir?: string;
  private readonly sleepFn: (ms: number) => Promise<void>;

  constructor(options: YouTubeServiceOptions = {}) {
    this.store = options.store ?? new YouTubeStore();
    this.customAdapter = options.adapter;
    this.repoRoot = options.repoRoot ?? process.cwd();
    this.stage5DataDir = options.stage5DataDir;
    this.sleepFn =
      options.sleepFn ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  public async listReusableVideos(): Promise<ReusableStage4Video[]> {
    return discoverReusableStage4Videos(this.repoRoot);
  }

  /**
   * Reuses an existing Stage 4 / project MP4 without re-rendering, validates Shorts eligibility
   * with ffprobe, generates YouTube-native SEO metadata, and stages it in data/youtube/queue.json
   * with private privacyStatus by default.
   */
  public async prepareFromReusableVideo(
    projectSlug: string,
    options: {
      privacyStatus?: YouTubePrivacyStatus;
      scheduledPublishAt?: string;
    } = {},
  ): Promise<{ item: YouTubeQueueItem; created: boolean }> {
    const config = await this.store.loadConfig();
    const candidates = await this.listReusableVideos();
    const found = candidates.find((c) => c.projectSlug === projectSlug);
    if (!found) {
      throw new Error(`No se encontró ningún video reutilizable con slug "${projectSlug}".`);
    }

    const desiredPrivacy = options.privacyStatus ?? config.defaultPrivacyStatus;
    if (desiredPrivacy === 'public' && !config.allowPublicPublishing) {
      throw new Error(
        'Bloqueo de seguridad: no se permite programar/subir en modo "public" mientras allowPublicPublishing esté desactivado. Usa "private" o "unlisted" primero.',
      );
    }

    let eligibility;
    let mp4Sha256: string | undefined;

    if (found.mp4Path && existsSync(found.mp4Path)) {
      const validated = await validateMp4ForYouTubeShorts(found.mp4Path);
      eligibility = validated.eligibility;
      mp4Sha256 = validated.sha256;
    } else if (found.fallbackVideoUrl) {
      eligibility = evaluateShortsEligibilityFromSpecs({
        width: 1080,
        height: 1920,
        durationSec: 45,
        fileSizeBytes: 20 * 1024 * 1024,
        videoCodec: 'h264',
        audioCodec: 'aac',
        pixFmt: 'yuv420p',
      });
      eligibility.warnings.push(
        'MP4 local no presente; se validará al descargar desde fallbackVideoUrl.',
      );
      mp4Sha256 = createHash('sha256').update(found.fallbackVideoUrl).digest('hex');
    } else {
      throw new Error(
        `El proyecto "${projectSlug}" no tiene un MP4 renderizado disponible para reutilizar.`,
      );
    }

    const ytIdempotencyKey = buildYouTubeIdempotencyKey(
      found.projectSlug,
      mp4Sha256 ?? found.fallbackVideoUrl ?? found.projectSlug,
    );

    const existingQueue = await this.store.loadQueue();
    const alreadyQueued = existingQueue.items.find(
      (i) => i.ytIdempotencyKey === ytIdempotencyKey || i.sourceProjectSlug === found.projectSlug,
    );
    if (alreadyQueued) {
      return { item: alreadyQueued, created: false };
    }

    const metadata = generateYouTubeMetadata({
      topicTitle: found.topicTitle,
      category: found.category,
      sourceCaption: found.sourceCaption,
      learningSummary: found.learningSummary,
      practicalTip: found.practicalTip,
      engagementQuestion: found.engagementQuestion,
      sourceHashtags: found.sourceHashtags,
      isShort: eligibility.isEligibleShort,
      channelHandle: config.channelHandle,
      website: config.website,
    });

    const now = new Date().toISOString();
    const item = youtubeQueueItemSchema.parse({
      id: `yt-${found.projectSlug.slice(0, 32)}-${Date.now().toString(36)}`,
      ytIdempotencyKey,
      sourcePostId: found.sourcePostId,
      sourceIdempotencyKey: found.sourceIdempotencyKey,
      sourceProjectSlug: found.projectSlug,
      sourceCategory: found.category,
      sourceTitle: found.topicTitle,
      mp4Path: found.mp4Path,
      fallbackVideoUrl: found.fallbackVideoUrl,
      mp4Sha256,
      eligibility,
      metadata,
      privacyStatus: options.scheduledPublishAt ? 'private' : desiredPrivacy,
      scheduledPublishAt: options.scheduledPublishAt,
      status: options.scheduledPublishAt ? 'scheduled' : 'ready',
      processingStatus: 'not_uploaded',
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    });

    await this.store.upsertQueueItem(item);
    await this.store.appendAudit('youtube.item_prepared', 'info', {
      itemId: item.id,
      sourceProjectSlug: item.sourceProjectSlug,
      isEligibleShort: item.eligibility.isEligibleShort,
      privacyStatus: item.privacyStatus,
    });

    return { item, created: true };
  }

  public async updateQueueItem(
    itemId: string,
    patch: {
      title?: string;
      description?: string;
      tags?: string[];
      hashtags?: string[];
      privacyStatus?: YouTubePrivacyStatus;
      scheduledPublishAt?: string | null;
      status?: 'ready' | 'scheduled' | 'cancelled';
    },
  ): Promise<YouTubeQueueItem> {
    const [config, queue] = await Promise.all([this.store.loadConfig(), this.store.loadQueue()]);
    const current = queue.items.find((i) => i.id === itemId);
    if (!current) {
      throw new Error(`Elemento de cola YouTube no encontrado: ${itemId}`);
    }
    if (current.status === 'published' && current.youtubeVideoId) {
      throw new Error('Este video ya fue publicado en YouTube; no se puede sobrescribir en cola.');
    }

    const nextPrivacy = patch.privacyStatus ?? current.privacyStatus;
    if (nextPrivacy === 'public' && !config.allowPublicPublishing) {
      throw new Error(
        'Bloqueo de seguridad: habilita allowPublicPublishing tras completar las pruebas en privado/no listado antes de elegir "public".',
      );
    }

    const nextMetadata: YouTubeMetadataSpec = youtubeMetadataSpecSchema.parse({
      ...current.metadata,
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
      ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
      ...(patch.hashtags !== undefined ? { hashtags: patch.hashtags } : {}),
    });

    const nextScheduled =
      patch.scheduledPublishAt === null
        ? undefined
        : patch.scheduledPublishAt !== undefined
          ? patch.scheduledPublishAt
          : current.scheduledPublishAt;

    const updated = youtubeQueueItemSchema.parse({
      ...current,
      metadata: nextMetadata,
      privacyStatus: nextScheduled ? 'private' : nextPrivacy,
      scheduledPublishAt: nextScheduled,
      status: patch.status ?? (nextScheduled ? 'scheduled' : current.status),
      updatedAt: new Date().toISOString(),
    });

    await this.store.upsertQueueItem(updated);
    await this.store.appendAudit('youtube.item_updated', 'info', {
      itemId: updated.id,
      privacyStatus: updated.privacyStatus,
      scheduledPublishAt: updated.scheduledPublishAt ?? null,
    });
    return updated;
  }

  /**
   * Publishes a single queued video to YouTube with full safety guards:
   * - Kill Switch
   * - allowPublicPublishing lock
   * - Duplicate prevention (queue + history)
   * - Daily upload budget cap
   * - Exponential backoff retries
   * - Post-upload processing verification via videos.list(processingDetails)
   */
  public async publishQueueItem(itemId: string): Promise<YouTubeQueueItem> {
    const [config, queue, history] = await Promise.all([
      this.store.loadConfig(),
      this.store.loadQueue(),
      this.store.loadHistory(),
    ]);

    if (config.killSwitch) {
      await this.store.appendAudit('youtube.publish_blocked_kill_switch', 'warn', { itemId });
      throw new Error('Publicación en YouTube detenida: el Kill Switch de YouTube está activo.');
    }

    const item = queue.items.find((i) => i.id === itemId);
    if (!item) {
      throw new Error(`Elemento de cola YouTube no encontrado: ${itemId}`);
    }

    if (item.status === 'cancelled') {
      throw new Error('Este elemento fue cancelado y no se puede publicar.');
    }

    if (item.privacyStatus === 'public' && !config.allowPublicPublishing) {
      await this.store.appendAudit('youtube.publish_blocked_public_lock', 'warn', { itemId });
      throw new Error(
        'Bloqueo de seguridad: las publicaciones públicas están bloqueadas hasta completar pruebas privadas/no listadas y habilitar allowPublicPublishing.',
      );
    }

    // Strict anti-duplicate guard across both queue and history
    const alreadyInHistory = history.entries.some(
      (h) =>
        h.ytIdempotencyKey === item.ytIdempotencyKey &&
        (h.status === 'published' || h.status === 'mock-simulated' || h.status === 'processing'),
    );
    if (item.youtubeVideoId || item.status === 'published' || alreadyInHistory) {
      await this.store.appendAudit('youtube.duplicate_blocked', 'warn', {
        itemId,
        ytIdempotencyKey: item.ytIdempotencyKey,
      });
      throw new Error(
        `Protección anti-duplicados: este video (${item.sourceProjectSlug}) ya fue publicado en YouTube.`,
      );
    }

    // Daily upload budget check (UTC 24h sliding window)
    const oneDayAgoMs = Date.now() - 24 * 60 * 60 * 1000;
    const uploadsLast24h = history.entries.filter(
      (h) =>
        (h.status === 'published' || h.status === 'mock-simulated' || h.status === 'processing') &&
        Date.parse(h.publishedAt) >= oneDayAgoMs,
    ).length;
    if (uploadsLast24h >= config.maxUploadsPerDay) {
      throw new Error(
        `Límite diario de subidas YouTube alcanzado (${uploadsLast24h}/${config.maxUploadsPerDay}).`,
      );
    }

    const adapter = this.customAdapter ?? createYouTubeAdapter(config.adapterMode);
    let lastError = 'Error desconocido subiendo a YouTube';
    let attemptsUsed = 0;

    for (let attempt = 1; attempt <= Math.max(1, config.maxRetries); attempt += 1) {
      attemptsUsed = attempt;
      try {
        const uploadRes = await adapter.uploadVideo({
          mp4Path: item.mp4Path,
          fallbackVideoUrl: item.fallbackVideoUrl,
          metadata: item.metadata,
          privacyStatus: item.privacyStatus,
          scheduledPublishAt: item.scheduledPublishAt,
          isShort: item.eligibility.isEligibleShort,
          ytIdempotencyKey: item.ytIdempotencyKey,
        });

        // Verify processing status after upload
        let procStatus = uploadRes.processingStatus;
        let procFailure: string | undefined;
        try {
          const check = await adapter.checkProcessingStatus(uploadRes.youtubeVideoId);
          procStatus = check.processingStatus;
          procFailure = check.failureReason;
        } catch {
          // Keep initial upload processingStatus if immediate check fails
        }

        const finalStatus =
          procStatus === 'failed' || procStatus === 'terminated'
            ? 'failed'
            : procStatus === 'succeeded'
              ? 'published'
              : 'processing';

        const updated = youtubeQueueItemSchema.parse({
          ...item,
          status: finalStatus,
          processingStatus: procStatus,
          processingFailureReason: procFailure,
          youtubeVideoId: uploadRes.youtubeVideoId,
          youtubeUrl: uploadRes.youtubeUrl,
          channelId: uploadRes.channelId,
          adapterModeUsed: adapter.mode,
          attempts: item.attempts + attemptsUsed,
          lastError: procFailure,
          publishedAt: uploadRes.uploadedAt,
          updatedAt: new Date().toISOString(),
        });

        await this.store.upsertQueueItem(updated);
        await this.store.appendHistory({
          id: `ythist-${Date.now().toString(36)}`,
          queueItemId: updated.id,
          ytIdempotencyKey: updated.ytIdempotencyKey,
          sourceProjectSlug: updated.sourceProjectSlug,
          sourceCategory: updated.sourceCategory,
          title: updated.metadata.title,
          adapterMode: adapter.mode,
          privacyStatus: updated.privacyStatus,
          isShort: updated.eligibility.isEligibleShort,
          status:
            finalStatus === 'failed'
              ? 'failed'
              : uploadRes.simulated
                ? 'mock-simulated'
                : finalStatus === 'processing'
                  ? 'processing'
                  : 'published',
          processingStatus: procStatus,
          youtubeVideoId: uploadRes.youtubeVideoId,
          youtubeUrl: uploadRes.youtubeUrl,
          publishedAt: uploadRes.uploadedAt,
          error: procFailure,
        });
        await this.store.appendAudit('youtube.video_uploaded', 'info', {
          itemId: updated.id,
          youtubeVideoId: uploadRes.youtubeVideoId,
          privacyStatus: updated.privacyStatus,
          processingStatus: procStatus,
          simulated: uploadRes.simulated,
          attemptsUsed,
        });

        return updated;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        if (attempt < config.maxRetries) {
          await this.sleepFn(attempt * 500);
        }
      }
    }

    // All retries failed: record cleanly in YouTube store without affecting Stage 4/5
    const failedItem = youtubeQueueItemSchema.parse({
      ...item,
      status: 'failed',
      processingStatus: 'failed',
      attempts: item.attempts + attemptsUsed,
      lastError,
      updatedAt: new Date().toISOString(),
    });
    await this.store.upsertQueueItem(failedItem);
    await this.store.appendHistory({
      id: `ythist-err-${Date.now().toString(36)}`,
      queueItemId: failedItem.id,
      ytIdempotencyKey: failedItem.ytIdempotencyKey,
      sourceProjectSlug: failedItem.sourceProjectSlug,
      sourceCategory: failedItem.sourceCategory,
      title: failedItem.metadata.title,
      adapterMode: adapter.mode,
      privacyStatus: failedItem.privacyStatus,
      isShort: failedItem.eligibility.isEligibleShort,
      status: 'failed',
      processingStatus: 'failed',
      publishedAt: new Date().toISOString(),
      error: lastError,
    });
    await this.store.appendAudit('youtube.upload_failed', 'error', {
      itemId: failedItem.id,
      attemptsUsed,
      error: lastError,
    });

    return failedItem;
  }

  public async verifyProcessingStatus(itemId: string): Promise<YouTubeQueueItem> {
    const [config, queue] = await Promise.all([this.store.loadConfig(), this.store.loadQueue()]);
    const item = queue.items.find((i) => i.id === itemId);
    if (!item || !item.youtubeVideoId) {
      throw new Error('Este elemento aún no tiene un youtubeVideoId publicado para verificar.');
    }
    const adapter = this.customAdapter ?? createYouTubeAdapter(config.adapterMode);
    const check = await adapter.checkProcessingStatus(item.youtubeVideoId);
    const nextStatus =
      check.processingStatus === 'succeeded'
        ? 'published'
        : check.processingStatus === 'failed' || check.processingStatus === 'terminated'
          ? 'failed'
          : 'processing';
    const updated = youtubeQueueItemSchema.parse({
      ...item,
      status: nextStatus,
      processingStatus: check.processingStatus,
      processingFailureReason: check.failureReason,
      privacyStatus: check.privacyStatus ?? item.privacyStatus,
      updatedAt: new Date().toISOString(),
    });
    await this.store.upsertQueueItem(updated);
    await this.store.appendAudit('youtube.processing_checked', 'info', {
      itemId: updated.id,
      youtubeVideoId: updated.youtubeVideoId,
      processingStatus: check.processingStatus,
    });
    return updated;
  }

  public async dispatchScheduled(
    options: { now?: Date; includeFutureInMock?: boolean } = {},
  ): Promise<{ processed: YouTubeQueueItem[]; skipped: number }> {
    const [config, queue] = await Promise.all([this.store.loadConfig(), this.store.loadQueue()]);
    if (config.killSwitch) return { processed: [], skipped: queue.items.length };

    const nowMs = (options.now ?? new Date()).getTime();
    const processed: YouTubeQueueItem[] = [];
    let skipped = 0;

    for (const item of queue.items) {
      if (item.status !== 'scheduled') continue;
      const dueMs = item.scheduledPublishAt ? Date.parse(item.scheduledPublishAt) : 0;
      const isDue =
        dueMs <= nowMs || (config.adapterMode === 'mock' && Boolean(options.includeFutureInMock));
      if (!isDue) {
        skipped += 1;
        continue;
      }
      const res = await this.publishQueueItem(item.id);
      processed.push(res);
    }

    return { processed, skipped };
  }

  public async syncStatistics(): Promise<{
    syncedCount: number;
    snapshotsAppended: number;
    snapshots: YouTubeStatsSnapshot[];
  }> {
    const [config, queue] = await Promise.all([this.store.loadConfig(), this.store.loadQueue()]);
    if (config.killSwitch) {
      return { syncedCount: 0, snapshotsAppended: 0, snapshots: [] };
    }

    const uploadedItems = queue.items.filter((i) => Boolean(i.youtubeVideoId));
    if (uploadedItems.length === 0) {
      return { syncedCount: 0, snapshotsAppended: 0, snapshots: [] };
    }

    const adapter = this.customAdapter ?? createYouTubeAdapter(config.adapterMode);
    const statsList = await adapter.fetchVideosStatistics(
      uploadedItems.map((i) => i.youtubeVideoId!),
    );
    const itemByVid = new Map(uploadedItems.map((i) => [i.youtubeVideoId!, i]));
    const capturedAt = new Date().toISOString();
    const minuteBucket = capturedAt.slice(0, 16);

    let snapshotsAppended = 0;
    const snapshots: YouTubeStatsSnapshot[] = [];

    for (const st of statsList) {
      const qItem = itemByVid.get(st.youtubeVideoId);
      const snap: YouTubeStatsSnapshot = {
        snapshotId: createHash('sha256')
          .update(`ytstat::${st.youtubeVideoId}::${minuteBucket}`)
          .digest('hex')
          .slice(0, 16),
        youtubeVideoId: st.youtubeVideoId,
        sourceProjectSlug: qItem?.sourceProjectSlug,
        capturedAt,
        source: adapter.mode,
        privacyStatus: st.privacyStatus ?? qItem?.privacyStatus,
        processingStatus: st.processingStatus,
        views: st.views,
        likes: st.likes,
        comments: st.comments,
        subscribersGained: st.subscribersGained,
        estimatedMinutesWatched: st.estimatedMinutesWatched,
        averageViewDurationSec: st.averageViewDurationSec,
        averageViewPercentage: st.averageViewPercentage,
        unavailableMetrics: st.unavailableMetrics,
      };
      const appendRes = await this.store.appendStatsSnapshot(snap);
      if (appendRes.appended) snapshotsAppended += 1;
      snapshots.push(snap);

      // Refresh processing status on queue item if it transitioned to succeeded
      if (qItem && st.processingStatus === 'succeeded' && qItem.processingStatus !== 'succeeded') {
        await this.store.upsertQueueItem({
          ...qItem,
          status: 'published',
          processingStatus: 'succeeded',
          updatedAt: capturedAt,
        });
      }
    }

    await this.store.appendAudit('youtube.stats_synced', 'info', {
      adapterMode: adapter.mode,
      syncedCount: statsList.length,
      snapshotsAppended,
    });

    return { syncedCount: statsList.length, snapshotsAppended, snapshots };
  }

  /**
   * Builds a strictly separated side-by-side comparison between Instagram (Stage 5, read-only)
   * and YouTube Shorts (Stage 6) WITHOUT ever merging or summing metrics that have different
   * platform definitions.
   */
  public async buildCrossPlatformComparison(): Promise<{
    rows: CrossPlatformComparisonRow[];
    methodologyNotes: string[];
  }> {
    const [ytQueue, ytStats] = await Promise.all([
      this.store.loadQueue(),
      this.store.loadStatsSnapshots(),
    ]);

    const latestYtByVid = new Map<string, YouTubeStatsSnapshot>();
    for (const s of ytStats) {
      latestYtByVid.set(s.youtubeVideoId, s);
    }

    // Read Stage 5 IG analytics strictly read-only
    const igBySlug = new Map<string, CrossPlatformComparisonRow['instagram']>();
    const igMetaBySlug = new Map<string, { title: string; category: string }>();
    try {
      const stage5Store = new IntelligenceStore(this.stage5DataDir);
      const [igIndex, igSnaps] = await Promise.all([
        stage5Store.loadMediaIndex(),
        stage5Store.loadSnapshots(),
      ]);
      const latestIgByMedia = new Map(igSnaps.map((s) => [s.igMediaId, s]));
      for (const m of igIndex.items) {
        const slug = m.localProjectSlug;
        if (!slug) continue;
        const s = latestIgByMedia.get(m.igMediaId);
        igMetaBySlug.set(slug, {
          title: m.topicTitle,
          category: m.category ?? 'general',
        });
        igBySlug.set(slug, {
          published: true,
          permalink: m.permalink,
          views: s?.views ?? null,
          reach: s?.reach ?? null,
          likes: s?.likes ?? null,
          comments: s?.comments ?? null,
          saved: s?.saved ?? null,
          shares: s?.shares ?? null,
          engagementRateByReachPct: s?.derived.engagementRateByReachPct ?? null,
        });
      }
    } catch {
      // If Stage 5 has no data yet, comparison still works cleanly
    }

    const slugs = new Set<string>([
      ...ytQueue.items.map((i) => i.sourceProjectSlug),
      ...igBySlug.keys(),
    ]);

    const rows: CrossPlatformComparisonRow[] = [];
    for (const slug of slugs) {
      const ytItem = ytQueue.items.find((i) => i.sourceProjectSlug === slug);
      const ytSnap = ytItem?.youtubeVideoId ? latestYtByVid.get(ytItem.youtubeVideoId) : undefined;
      const igData = igBySlug.get(slug) ?? null;
      const igMeta = igMetaBySlug.get(slug);

      rows.push({
        projectSlug: slug,
        topicTitle: ytItem?.sourceTitle ?? igMeta?.title ?? slug,
        category: ytItem?.sourceCategory ?? igMeta?.category ?? 'general',
        instagram: igData,
        youtube: ytItem
          ? {
              published: Boolean(ytItem.youtubeVideoId),
              youtubeVideoId: ytItem.youtubeVideoId,
              youtubeUrl: ytItem.youtubeUrl,
              privacyStatus: ytItem.privacyStatus,
              processingStatus: ytItem.processingStatus,
              views: ytSnap?.views ?? null,
              likes: ytSnap?.likes ?? null,
              comments: ytSnap?.comments ?? null,
              subscribersGained: ytSnap?.subscribersGained ?? null,
              averageViewDurationSec: ytSnap?.averageViewDurationSec ?? null,
              averageViewPercentage: ytSnap?.averageViewPercentage ?? null,
            }
          : null,
      });
    }

    return {
      rows,
      methodologyNotes: [
        'Las métricas de Instagram Reels y YouTube Shorts se muestran separadas y NUNCA se suman entre sí porque sus definiciones oficiales difieren.',
        'Instagram expone Alcance único (reach), Guardados (saved) y Compartidos (shares); YouTube Data API v3 expone Vistas (views), Me gusta y Comentarios, mientras que Retención y Suscriptores ganados provienen de YouTube Analytics API v2 (con latencia de 24–48 h).',
        'Los videos privados o no listados en YouTube no reciben distribución orgánica en el feed de Shorts hasta pasar a modo público.',
      ],
    };
  }
}

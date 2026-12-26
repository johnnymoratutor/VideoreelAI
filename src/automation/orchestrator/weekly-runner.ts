import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auditProjectContinuity } from '../../core/preproduction/continuity-auditor';
import { approveFullPreProduction } from '../../core/preproduction/gate';
import {
  generatePreProductionPackage,
  savePreProduction,
} from '../../core/preproduction/generator';
import { probeMedia } from '../../media/ffmpeg';
import { renderStoryboardToMp4 } from '../../media/render-service';
import { generateSynchronizedVoiceover } from '../audio/voiceover';
import { generateInstagramCopy } from '../copy/instagram-copy';
import { selectWeeklyTopics } from '../editorial/planner';
import { buildEducationalVideoSpec } from '../editorial/video-builder';
import { createInstagramPublisher, type PublishAttemptResult } from '../instagram/publisher';
import { AutomationStore, buildIdempotencyKey } from '../queue/store';
import {
  type QualityCheckSummary,
  type ScheduledPostItem,
} from '../schema/automation.schema';

export interface WeeklyBatchOptions {
  /** Render full 1080x1920 MP4 videos for all 3 slots (default false for fast dry planning). */
  renderVideos?: boolean;
  /** Generate synchronized Spanish voiceover via local edge-tts (defaults to true when renderVideos=true). */
  generateVoiceover?: boolean;
  /** Force re-rendering MP4 even if an older file already exists. */
  forceRender?: boolean;
  /** Reference date for computing upcoming America/Santo_Domingo slots. */
  referenceDate?: Date;
  /** Concurrency passed to Remotion when rendering. */
  concurrency?: number;
  /** Optional custom AutomationStore (useful in unit tests). */
  store?: AutomationStore;
  /** Optional custom projects output directory. */
  projectsRoot?: string;
  onLog?: (message: string) => void;
}

export interface WeeklyBatchResult {
  weekId: string;
  createdItems: ScheduledPostItem[];
  skippedDuplicates: number;
}

/**
 * Executes Steps 1–7 of the weekly editorial automation flow:
 * 1. Selects 3 non-repeating topics alternating categories A–E
 * 2. Uses verified educational facts & builds 5-scene VideoProjectSpec + PreProductionPackage
 * 3. Generates synchronized natural Spanish voiceover (when enabled) + tailored Instagram Reels copy
 * 4. Optionally renders 1080x1920 H.264 yuv420p MP4s + captures
 * 5. Runs ContinuityAuditor + ffprobe QA checks
 * 6. Schedules items into automation/queue.json in America/Santo_Domingo time with idempotencyKey
 */
export async function runWeeklyEditorialBatch(
  options: WeeklyBatchOptions = {},
): Promise<WeeklyBatchResult> {
  const store = options.store ?? new AutomationStore();
  const projectsRoot = options.projectsRoot ?? path.resolve(process.cwd(), 'projects');
  const config = await store.loadConfig();
  const queue = await store.loadQueue();
  const history = await store.loadHistory();

  const alreadyQueuedTopics = queue.items
    .filter((i) => i.status !== 'cancelled' && i.status !== 'failed')
    .map((i) => i.topicId);

  const plannedSlots = selectWeeklyTopics(
    config,
    history.entries,
    queue.lastCategoryCursor,
    options.referenceDate ?? new Date(),
    alreadyQueuedTopics,
  );

  const createdItems: ScheduledPostItem[] = [];
  let skippedDuplicates = 0;
  let updatedItems = [...queue.items];
  let lastCursor = queue.lastCategoryCursor;

  for (const slot of plannedSlots) {
    const projectSlug = `${slot.topic.slug}-${slot.weekId.toLowerCase()}`;
    const idempotencyKey = buildIdempotencyKey(projectSlug, slot.scheduledIso);

    if (updatedItems.some((item) => item.idempotencyKey === idempotencyKey)) {
      skippedDuplicates += 1;
      continue;
    }

    options.onLog?.(
      `[${slot.slotIndex + 1}/${plannedSlots.length}] Preparando "${slot.topic.title}" (${slot.category}) · ${slot.scheduledLocalLabel}`,
    );

    const projectDir = path.join(projectsRoot, projectSlug);
    await mkdir(projectDir, { recursive: true });
    const storyboardPath = path.join(projectDir, 'storyboard.json');

    let spec = buildEducationalVideoSpec(slot.topic, config, projectSlug);

    const shouldVoiceover = options.generateVoiceover ?? Boolean(options.renderVideos);
    if (shouldVoiceover) {
      const vo = await generateSynchronizedVoiceover(spec, projectDir, {
        onLog: options.onLog,
      });
      spec = vo.spec;
    }

    await writeFile(storyboardPath, JSON.stringify(spec, null, 2), 'utf-8');

    // Generate & auto-approve Stage 3 pre-production for automated educational templates after auditing
    const rawPreprod = generatePreProductionPackage(spec);
    const approvedPreprod = approveFullPreProduction(rawPreprod, 'Automatización Editorial Etapa 4');
    await savePreProduction(storyboardPath, approvedPreprod);

    const copy = generateInstagramCopy(slot.topic, config.igHandle);
    await writeFile(
      path.join(projectDir, 'instagram-copy.txt'),
      copy.fullCaption,
      'utf-8',
    );

    const audit = auditProjectContinuity(spec, approvedPreprod);
    const qualityCheck: QualityCheckSummary = {
      passed: audit.passedForFinalRender,
      ffprobeValid: false,
      continuityScore: audit.score,
      durationSec: spec.meta.totalDurationSec,
      errors: audit.issues.filter((i) => i.severity === 'error').map((i) => i.title),
    };

    let mp4Path: string | undefined;
    let status: ScheduledPostItem['status'] = audit.passedForFinalRender ? 'ready' : 'failed';

    if (options.renderVideos && audit.passedForFinalRender) {
      try {
        const expectedMp4Path = path.join(projectDir, `${projectSlug}-9x16.mp4`);
        let reusedExisting = false;
        if (!options.forceRender && existsSync(expectedMp4Path)) {
          try {
            const existingProbe = await probeMedia(expectedMp4Path);
            if (
              existingProbe.video?.width === 1080 &&
              existingProbe.video?.height === 1920 &&
              existingProbe.video?.pixFmt === 'yuv420p' &&
              existingProbe.audio?.codec === 'aac'
            ) {
              mp4Path = expectedMp4Path;
              reusedExisting = true;
              options.onLog?.(`   ↳ MP4 existente validado con ffprobe (reutilizado): ${expectedMp4Path}`);
            }
          } catch {
            reusedExisting = false;
          }
        }

        if (!reusedExisting) {
          options.onLog?.(`   ↳ Renderizando MP4 1080×1920 para ${projectSlug}...`);
          const rendered = await renderStoryboardToMp4(storyboardPath, {
            concurrency: options.concurrency ?? 3,
            onProgress: (ev) => {
              if (ev.phase === 'done' || ev.percent % 25 === 0) {
                options.onLog?.(`      [${ev.percent}%] ${ev.message}`);
              }
            },
          });
          mp4Path = rendered.mp4Path;
        }

        const probed = await probeMedia(mp4Path!);
        qualityCheck.ffprobeValid =
          probed.video?.width === 1080 &&
          probed.video?.height === 1920 &&
          probed.video?.pixFmt === 'yuv420p' &&
          probed.audio?.codec === 'aac';
        qualityCheck.durationSec = Number(probed.durationSeconds.toFixed(2));
        qualityCheck.fileSizeMb = Number((probed.fileSizeBytes / 1024 / 1024).toFixed(2));
        qualityCheck.width = probed.video?.width;
        qualityCheck.height = probed.video?.height;
        qualityCheck.pixFmt = probed.video?.pixFmt;
        qualityCheck.passed = qualityCheck.ffprobeValid && audit.passedForFinalRender;
        status = qualityCheck.passed ? 'scheduled' : 'failed';
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        qualityCheck.passed = false;
        qualityCheck.errors.push(msg);
        status = 'failed';
      }
    }

    const now = new Date().toISOString();
    const postItem: ScheduledPostItem = {
      id: `post-${slot.weekId.toLowerCase()}-${slot.slotIndex + 1}-${slot.category}`,
      idempotencyKey,
      weekId: slot.weekId,
      slotIndex: slot.slotIndex,
      category: slot.category,
      topicId: slot.topic.id,
      topicTitle: slot.topic.title,
      projectSlug,
      storyboardPath,
      mp4Path,
      scheduledIso: slot.scheduledIso,
      scheduledLocalLabel: slot.scheduledLocalLabel,
      timezone: config.timezone,
      status,
      publishMode: config.publishMode,
      copy,
      qualityCheck,
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    };

    createdItems.push(postItem);
    updatedItems = [...updatedItems, postItem];
    lastCursor = slot.nextCategoryCursor;

    // Persist incrementally after every slot so partial progress is never lost
    await store.saveQueue({
      version: '4.0.0',
      updatedAt: new Date().toISOString(),
      lastCategoryCursor: lastCursor,
      items: updatedItems,
    });
  }

  await store.appendLog('weekly_batch.completed', {
    createdCount: createdItems.length,
    skippedDuplicates,
    renderVideos: Boolean(options.renderVideos),
  });

  return {
    weekId: plannedSlots[0]?.weekId ?? 'unknown',
    createdItems,
    skippedDuplicates,
  };
}

export interface DispatchOptions {
  /** Force processing all scheduled items (useful for dry-run verification without waiting for Monday/Wednesday/Friday). */
  includeFutureInDryRun?: boolean;
  now?: Date;
  store?: AutomationStore;
}

export interface DispatchOutcome {
  processed: Array<{ postId: string; result: PublishAttemptResult }>;
  skippedAlreadyPublished: number;
}

/**
 * Steps 8–9: Dispatches due scheduled posts with strict idempotency protection,
 * defaulting to DryRunInstagramPublisher unless INSTAGRAM_PUBLISH_MODE=live is explicitly authorized.
 */
export async function dispatchScheduledPublications(
  options: DispatchOptions = {},
): Promise<DispatchOutcome> {
  const store = options.store ?? new AutomationStore();
  const config = await store.loadConfig();
  const queue = await store.loadQueue();
  const history = await store.loadHistory();
  const publisher = createInstagramPublisher(config);
  const nowMs = (options.now ?? new Date()).getTime();

  const alreadyPublishedKeys = new Set(
    history.entries
      .filter((e) => e.status === 'published' || e.status === 'dry-run-simulated')
      .map((e) => e.idempotencyKey),
  );

  const processed: Array<{ postId: string; result: PublishAttemptResult }> = [];
  let skippedAlreadyPublished = 0;
  const nextItems = [...queue.items];

  for (let i = 0; i < nextItems.length; i += 1) {
    const item = nextItems[i]!;
    if (item.status !== 'scheduled') continue;

    const scheduledMs = Date.parse(item.scheduledIso);
    const isDue = scheduledMs <= nowMs || (publisher.mode === 'dry-run' && options.includeFutureInDryRun);
    if (!isDue) continue;

    if (alreadyPublishedKeys.has(item.idempotencyKey) || item.publishedMediaId) {
      skippedAlreadyPublished += 1;
      continue;
    }

    const result = await publisher.publishReel(item, config);
    processed.push({ postId: item.id, result });

    const updatedItem: ScheduledPostItem = {
      ...item,
      publishMode: publisher.mode,
      attempts: item.attempts + result.attemptsUsed,
      status: result.success ? 'published' : 'failed',
      publishedMediaId: result.mediaId,
      permalink: result.permalink,
      publishedAt: result.publishedAt,
      lastError: result.error,
      updatedAt: new Date().toISOString(),
    };
    nextItems[i] = updatedItem;

    await store.appendHistory({
      id: `hist-${Date.now().toString(36)}-${i}`,
      postId: item.id,
      idempotencyKey: item.idempotencyKey,
      topicId: item.topicId,
      category: item.category,
      topicTitle: item.topicTitle,
      projectSlug: item.projectSlug,
      publishMode: publisher.mode,
      status: result.success
        ? publisher.mode === 'live'
          ? 'published'
          : 'dry-run-simulated'
        : 'failed',
      mediaId: result.mediaId,
      permalink: result.permalink,
      publishedAt: result.publishedAt ?? new Date().toISOString(),
      error: result.error,
    });
    alreadyPublishedKeys.add(item.idempotencyKey);
  }

  await store.saveQueue({
    ...queue,
    items: nextItems,
  });

  await store.appendLog('dispatch.completed', {
    mode: publisher.mode,
    processedCount: processed.length,
    skippedAlreadyPublished,
  });

  return { processed, skippedAlreadyPublished };
}

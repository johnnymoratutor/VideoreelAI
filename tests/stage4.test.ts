import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { generateInstagramCopy } from '../src/automation/copy/instagram-copy';
import {
  computeUpcomingWeeklySlots,
  selectWeeklyTopics,
} from '../src/automation/editorial/planner';
import { EDITORIAL_TOPIC_BANK } from '../src/automation/editorial/topic-bank';
import { buildEducationalVideoSpec } from '../src/automation/editorial/video-builder';
import { fetchReelInsights } from '../src/automation/instagram/insights';
import {
  createInstagramPublisher,
  MetaGraphReelsPublisher,
} from '../src/automation/instagram/publisher';
import {
  dispatchScheduledPublications,
  runWeeklyEditorialBatch,
} from '../src/automation/orchestrator/weekly-runner';
import { AutomationStore, buildIdempotencyKey } from '../src/automation/queue/store';
import {
  CONTENT_CATEGORIES,
  editorialConfigSchema,
  type PublicationHistoryEntry,
} from '../src/automation/schema/automation.schema';
import { auditProjectContinuity } from '../src/core/preproduction/continuity-auditor';
import { approveFullPreProduction } from '../src/core/preproduction/gate';
import { generatePreProductionPackage } from '../src/core/preproduction/generator';

const tempDirs: string[] = [];

async function makeTempDir(prefix: string): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  delete process.env.INSTAGRAM_PUBLISH_MODE;
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) await rm(dir, { recursive: true, force: true });
  }
});

describe('Etapa 4A — Automatización editorial y publicación segura en Instagram', () => {
  it('mantiene las 5 categorías fotográficas (A-E) con temas y datos verificados', () => {
    for (const category of CONTENT_CATEGORIES) {
      const items = EDITORIAL_TOPIC_BANK.filter((t) => t.category === category);
      expect(items.length).toBeGreaterThanOrEqual(3);
      for (const topic of items) {
        expect(topic.verifiedFacts.length).toBeGreaterThanOrEqual(2);
        expect(topic.steps).toHaveLength(3);
        expect(topic.targetDurationSec).toBeGreaterThanOrEqual(30);
        expect(topic.targetDurationSec).toBeLessThanOrEqual(60);
      }
    }
  });

  it('alterna las 5 categorías sin repetir categoría en la misma semana y respeta anti-repetición', () => {
    const cfg = editorialConfigSchema.parse({});
    const refDate = new Date('2026-12-24T19:00:00Z'); // Thursday afternoon RD

    const week1 = selectWeeklyTopics(cfg, [], 0, refDate);
    expect(week1).toHaveLength(3);
    expect(week1.map((w) => w.category)).toEqual([
      'camaras',
      'fotografia-escolar',
      'retoque',
    ]);

    const historyFromWeek1: PublicationHistoryEntry[] = week1.map((slot, idx) => ({
      id: `h-${idx}`,
      postId: `p-${idx}`,
      idempotencyKey: `key-${idx}`,
      topicId: slot.topic.id,
      category: slot.category,
      topicTitle: slot.topic.title,
      projectSlug: slot.topic.slug,
      publishMode: 'dry-run',
      status: 'dry-run-simulated',
      publishedAt: refDate.toISOString(),
    }));

    const nextCursor = week1[week1.length - 1]!.nextCategoryCursor;
    const week2 = selectWeeklyTopics(
      cfg,
      historyFromWeek1,
      nextCursor,
      new Date('2026-12-31T19:00:00Z'),
    );
    expect(week2.map((w) => w.category)).toEqual(['cultura', 'consejos', 'camaras']);

    // Ensure the week 2 camaras topic is NOT the same topic published in week 1
    const week1CamarasTopic = week1[0]!.topic.id;
    const week2CamarasTopic = week2[2]!.topic.id;
    expect(week2CamarasTopic).not.toBe(week1CamarasTopic);
  });

  it('calcula horarios en zona horaria de República Dominicana (America/Santo_Domingo, UTC-4)', () => {
    const cfg = editorialConfigSchema.parse({
      slots: [
        { dayOfWeek: 1, timeHHmm: '12:00' }, // Lunes 12:00 RD -> 16:00Z
        { dayOfWeek: 3, timeHHmm: '18:00' }, // Miércoles 18:00 RD -> 22:00Z
        { dayOfWeek: 5, timeHHmm: '12:00' }, // Viernes 12:00 RD -> 16:00Z
      ],
    });
    const refDate = new Date('2026-12-24T19:00:00Z'); // Thu Dec 24 2026 15:00 RD
    const slots = computeUpcomingWeeklySlots(cfg, refDate);
    expect(slots).toHaveLength(3);

    // Every scheduled timestamp must be strictly in the future and formatted with RD UTC-4
    for (const s of slots) {
      expect(Date.parse(s.scheduledIso)).toBeGreaterThan(refDate.getTime());
      expect(s.scheduledLocalLabel).toContain('(RD · UTC-4)');
    }
    // Check chronological order
    expect(Date.parse(slots[0]!.scheduledIso)).toBeLessThan(Date.parse(slots[1]!.scheduledIso));
    expect(Date.parse(slots[1]!.scheduledIso)).toBeLessThan(Date.parse(slots[2]!.scheduledIso));
  });

  it('genera copy de Instagram natural, educativo, <= 2200 caracteres y con CTA @fotoaprendizaje', () => {
    for (const topic of EDITORIAL_TOPIC_BANK.slice(0, 5)) {
      const copy = generateInstagramCopy(topic, '@fotoaprendizaje');
      expect(copy.characterCount).toBe(copy.fullCaption.length);
      expect(copy.characterCount).toBeLessThanOrEqual(2200);
      expect(copy.fullCaption).toContain('@fotoaprendizaje');
      expect(copy.hashtags.length).toBeGreaterThanOrEqual(5);
      expect(copy.hashtags.length).toBeLessThanOrEqual(7);
      expect(copy.hashtags.every((h) => h.startsWith('#'))).toBe(true);
    }
  });

  it('construye un VideoProjectSpec dinámico 9:16 de 30–60s que aprueba la auditoría de continuidad', () => {
    const cfg = editorialConfigSchema.parse({});
    const topic = EDITORIAL_TOPIC_BANK[0]!;
    const spec = buildEducationalVideoSpec(topic, cfg, 'test-edu-video');

    expect(spec.meta.width).toBe(1080);
    expect(spec.meta.height).toBe(1920);
    expect(spec.meta.fps).toBe(30);
    expect(spec.scenes).toHaveLength(5);
    expect(spec.meta.totalDurationSec ?? 0).toBeGreaterThanOrEqual(30);
    expect(spec.meta.totalDurationSec ?? 0).toBeLessThanOrEqual(60);

    const preprod = approveFullPreProduction(generatePreProductionPackage(spec), 'Test QA');
    const audit = auditProjectContinuity(spec, preprod);
    expect(audit.passedForFinalRender).toBe(true);
    expect(audit.score).toBeGreaterThanOrEqual(90);
  });

  it('ejecuta flujo semanal, permite editar copy/video/cancelar y bloquea publicación live sin autorización', async () => {
    const autoDir = await makeTempDir('fa-auto-');
    const projDir = await makeTempDir('fa-proj-');
    const store = new AutomationStore(autoDir);

    // Security guard: cannot silently switch to live without INSTAGRAM_PUBLISH_MODE=live
    const cfgAttempt = await store.saveConfig({ publishMode: 'live' });
    expect(cfgAttempt.publishMode).toBe('dry-run');
    expect(createInstagramPublisher(cfgAttempt).mode).toBe('dry-run');

    // Direct MetaGraphReelsPublisher must throw if INSTAGRAM_PUBLISH_MODE !== 'live'
    const metaPub = new MetaGraphReelsPublisher();
    const batch = await runWeeklyEditorialBatch({
      renderVideos: false,
      store,
      projectsRoot: projDir,
      referenceDate: new Date('2026-12-24T19:00:00Z'),
    });

    expect(batch.createdItems).toHaveLength(3);
    expect(batch.skippedDuplicates).toBe(0);

    const firstPost = batch.createdItems[0]!;
    await expect(metaPub.publishReel(firstPost, cfgAttempt)).rejects.toThrow(/bloqueada por seguridad/i);

    // Editing copy works before publish
    const edited = await store.updatePostCopy(
      firstPost.id,
      'Nuevo copy editado manualmente para @fotoaprendizaje #FotoAprendizaje',
    );
    expect(edited.copy.fullCaption).toContain('editado manualmente');

    // Swapping video works before publish
    const secondPost = batch.createdItems[1]!;
    const swapped = await store.replacePostVideo(
      secondPost.id,
      firstPost.projectSlug,
      firstPost.storyboardPath,
    );
    expect(swapped.projectSlug).toBe(firstPost.projectSlug);

    // Cancelling post works before publish
    const thirdPost = batch.createdItems[2]!;
    const cancelled = await store.cancelPost(thirdPost.id, 'Cambio de agenda');
    expect(cancelled.status).toBe('cancelled');

    // Idempotency key is deterministic
    expect(buildIdempotencyKey('slug-a', '2026-12-28T16:00:00.000Z')).toBe(
      buildIdempotencyKey('slug-a', '2026-12-28T16:00:00.000Z'),
    );

    // Insights in dry-run makes zero network calls
    const snap = await fetchReelInsights('dryrun-media-123', cfgAttempt);
    expect(snap.source).toBe('dry-run-unavailable');
    expect(snap.views).toBe(0);

    // Dispatch on items without rendered MP4 (status 'ready', not 'scheduled') processes 0
    const dispatch = await dispatchScheduledPublications({
      includeFutureInDryRun: true,
      store,
    });
    expect(dispatch.processed).toHaveLength(0);
  });
});

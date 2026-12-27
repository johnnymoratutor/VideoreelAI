import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AnalyticsCollector,
  computeSnapshotDelta,
  IntelligenceStore,
  MakeBridgeAnalyticsAdapter,
  MetaDirectAnalyticsAdapter,
  MockInstagramAnalyticsAdapter,
  SlidingWindowRateLimiter,
  Stage4HistoryReconciler,
} from '../src/intelligence';

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'fa-stage5b-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    if (existsSync(dir)) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe('FotoAprendizaje AI — Etapa 5B (Analítica Histórica e Integración Instagram)', () => {
  it('recopila estadísticas en modo mock, conserva historial append-only sin sobrescribir y reconcilia Etapa 4 en solo lectura', async () => {
    const dataDir = await makeTempDir();
    const store = new IntelligenceStore(dataDir);

    // Hash real Stage 4 history.json before running Stage 5B to prove 0 mutation
    const stage4HistoryPath = path.resolve(process.cwd(), 'automation', 'history.json');
    const stage4BeforeHash = createHash('sha256')
      .update(await readFile(stage4HistoryPath, 'utf-8'))
      .digest('hex');

    let currentClock = new Date('2026-12-27T19:00:00.000Z');
    const adapter = new MockInstagramAnalyticsAdapter({ nowFn: () => currentClock });
    const collector = new AnalyticsCollector({
      store,
      adapter,
      reconciler: new Stage4HistoryReconciler(),
      nowFn: () => currentClock,
    });

    // Sync #1 (T0): discovers all 4 mock Reels, reconciles the 3 live Stage 4 Reels, appends 4 snapshots + 1 account snapshot
    const run1 = await collector.syncAnalytics();
    expect(run1.skippedByKillSwitch).toBe(false);
    expect(run1.mediaDiscovered).toBe(4);
    expect(run1.newMediaAdded).toBe(4);
    expect(run1.reconciledWithStage4).toBe(3);
    expect(run1.snapshotsAppended).toBe(4);
    expect(run1.accountSnapshotAppended).toBe(true);
    expect(run1.errors).toEqual([]);

    const index = await store.loadMediaIndex();
    const retoqueItem = index.items.find((m) => m.igMediaId === '18054192001000003');
    expect(retoqueItem).toBeDefined();
    expect(retoqueItem!.reconciledFromStage4).toBe(true);
    expect(retoqueItem!.localPostId).toBe('post-retoque-piel-3d-lowpoly-v1');
    expect(retoqueItem!.category).toBe('photoshop-y-retoque');
    expect(retoqueItem!.hashtags).toContain('#FotoAprendizaje');

    // Sync #2 (T0 + 20 minutes): adaptive cooldown skips ALL 4 Reels and account (0 wasted insight calls!)
    currentClock = new Date('2026-12-27T19:20:00.000Z');
    const run2 = await collector.syncAnalytics();
    expect(run2.newMediaAdded).toBe(0);
    expect(run2.snapshotsAppended).toBe(0);
    expect(run2.skippedByCooldown).toBe(4);
    expect(run2.accountSnapshotAppended).toBe(false);
    expect(run2.apiCallsUsed).toBe(1); // Only listMedia

    // Sync #3 (T0 + 7 hours): refreshes the 3 NEW (<72h) Reels, still skips the 17-day-old archive Reel
    currentClock = new Date('2026-12-28T02:05:00.000Z');
    const run3 = await collector.syncAnalytics();
    expect(run3.snapshotsAppended).toBe(3);
    expect(run3.skippedByCooldown).toBe(1);

    // Verify append-only historical preservation (2 snapshots for Retoque Reel, growing metrics)
    const retoqueHistory = await store.loadSnapshots('18054192001000003');
    expect(retoqueHistory).toHaveLength(2);
    const delta = computeSnapshotDelta(retoqueHistory[0]!, retoqueHistory[1]!);
    expect(delta.hoursElapsed).toBeGreaterThan(6.5);
    expect(delta.viewsDelta).toBeGreaterThan(0);
    expect(delta.reachDelta).toBeGreaterThan(0);
    expect(retoqueHistory[1]!.derived.replayRatio).toBeGreaterThan(1);
    expect(retoqueHistory[1]!.derived.completionProxyPct).toBeGreaterThan(40);
    expect(retoqueHistory[1]!.derived.saveRateByReachPct).toBeGreaterThan(0);

    // Verify Stage 4 history.json remained 100% untouched byte-for-byte
    const stage4AfterHash = createHash('sha256')
      .update(await readFile(stage4HistoryPath, 'utf-8'))
      .digest('hex');
    expect(stage4AfterHash).toBe(stage4BeforeHash);
  });

  it('evita snapshots duplicados cuando se fuerza reintento en el mismo minuto y aísla fallos parciales por Reel', async () => {
    const dataDir = await makeTempDir();
    const store = new IntelligenceStore(dataDir);
    const fixedNow = new Date('2026-12-27T20:10:05.000Z');

    const adapter = new MockInstagramAnalyticsAdapter({
      nowFn: () => fixedNow,
      failMediaIds: ['18054192001000002'],
    });

    const collector = new AnalyticsCollector({
      store,
      adapter,
      nowFn: () => fixedNow,
      sleepFn: async () => {},
    });

    const first = await collector.syncAnalytics({ force: true });
    expect(first.snapshotsAppended).toBe(3);
    expect(first.errors).toHaveLength(1);
    expect(first.errors[0]).toContain('18054192001000002');

    // Forced retry inside the exact same minute must NOT append duplicate rows
    const retry = await collector.syncAnalytics({ force: true });
    expect(retry.snapshotsAppended).toBe(0);
    expect(retry.skippedDuplicateSnapshots).toBe(3);

    const allSnaps = await store.loadSnapshots();
    expect(allSnaps).toHaveLength(3);
  });

  it('detiene toda consulta inmediatamente cuando killSwitch está activo y lo registra en auditoría', async () => {
    const dataDir = await makeTempDir();
    const store = new IntelligenceStore(dataDir);
    await store.saveConfig({ killSwitch: true });

    const collector = new AnalyticsCollector({ store });
    const summary = await collector.syncAnalytics({ force: true });

    expect(summary.skippedByKillSwitch).toBe(true);
    expect(summary.apiCallsUsed).toBe(0);
    expect(summary.snapshotsAppended).toBe(0);

    const audit = await store.loadAuditEvents();
    expect(audit.some((e) => e.event === 'sync.skipped_kill_switch')).toBe(true);
  });

  it('MetaDirectAnalyticsAdapter soporta Instagram Login, fallback por Error #100, límite <100 seguidores y redacción de secretos', async () => {
    const seenUrls: string[] = [];
    const seenAuthHeaders: string[] = [];
    const fakeToken = 'IGAA_SECRET_DO_NOT_LEAK_1234567890';

    const mockFetch = async (url: string, init?: { headers?: Record<string, string> }) => {
      seenUrls.push(url);
      seenAuthHeaders.push(init?.headers?.Authorization ?? '');

      if (url.includes('/me?fields=')) {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ id: '99887766', username: 'fotoaprendizaje' }),
        };
      }
      if (url.includes('/99887766/media?')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              data: [
                {
                  id: '1799990001',
                  media_type: 'VIDEO',
                  media_product_type: 'REELS',
                  caption: 'Domina el enfoque en retratos #FotoAprendizaje',
                  timestamp: '2026-12-27T14:00:00+0000',
                  permalink: 'https://www.instagram.com/reel/abc123/',
                  like_count: 42,
                  comments_count: 7,
                },
              ],
            }),
        };
      }
      if (url.includes('/1799990001/insights?') && url.includes('reels_skip_rate')) {
        // Simulate Meta Error #100 for beta metric
        return {
          ok: false,
          status: 400,
          text: async () =>
            JSON.stringify({
              error: {
                code: 100,
                message: `(#100) reels_skip_rate not supported for token Bearer ${fakeToken}`,
              },
            }),
        };
      }
      if (url.includes('/1799990001/insights?')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              data: [
                { name: 'views', values: [{ value: 1200 }] },
                { name: 'reach', values: [{ value: 850 }] },
                { name: 'likes', values: [{ value: 42 }] },
                { name: 'comments', values: [{ value: 7 }] },
                { name: 'shares', values: [{ value: 15 }] },
                { name: 'saved', values: [{ value: 39 }] },
                { name: 'total_interactions', values: [{ value: 103 }] },
              ],
            }),
        };
      }
      if (url.includes('/99887766?fields=username')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({ username: 'fotoaprendizaje', followers_count: 85, media_count: 4 }),
        };
      }
      if (url.includes('/99887766/insights?')) {
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              data: [
                { name: 'reach', total_value: { value: 400 } },
                { name: 'views', total_value: { value: 620 } },
                { name: 'profile_views', total_value: { value: 18 } },
              ],
            }),
        };
      }
      return { ok: false, status: 404, text: async () => 'not found' };
    };

    const adapter = new MetaDirectAnalyticsAdapter({
      accessToken: fakeToken,
      authHost: 'instagram-login',
      fetchFn: mockFetch,
    });

    const dataDir = await makeTempDir();
    const store = new IntelligenceStore(dataDir);
    const collector = new AnalyticsCollector({ store, adapter });
    const summary = await collector.syncAnalytics({ force: true });

    expect(summary.errors).toEqual([]);
    expect(summary.snapshotsAppended).toBe(1);
    expect(summary.accountSnapshotAppended).toBe(true);

    // Security check: token MUST NEVER appear in any URL
    expect(seenUrls.every((u) => !u.includes(fakeToken))).toBe(true);
    expect(seenUrls[0]).toContain('https://graph.instagram.com/');
    expect(seenAuthHeaders.every((h) => h === `Bearer ${fakeToken}`)).toBe(true);

    const snaps = await store.loadSnapshots('1799990001');
    expect(snaps[0]!.views).toBe(1200);
    expect(snaps[0]!.saved).toBe(39);
    expect(snaps[0]!.unavailableMetrics).toContain('reels_skip_rate');

    const acc = await store.loadAccountHistory();
    expect(acc[0]!.below100FollowersLimitation).toBe(true);
    expect(acc[0]!.follows24h).toBeNull();
    expect(acc[0]!.unavailableMetrics).toContain('follows_and_unfollows');
  });

  it('protege la cuota diaria de Make.com y redacta credenciales en errores HTTP 401', async () => {
    const dataDir = await makeTempDir();
    const store = new IntelligenceStore(dataDir);

    const badMeta = new MetaDirectAnalyticsAdapter({
      accessToken: 'IGAA_EXPIRED_SECRET_TOKEN_999999',
      fetchFn: async () => ({
        ok: false,
        status: 401,
        text: async () =>
          '{"error":{"message":"Invalid OAuth access_token=IGAA_EXPIRED_SECRET_TOKEN_999999"}}',
      }),
    });

    const failCollector = new AnalyticsCollector({
      store,
      adapter: badMeta,
      sleepFn: async () => {},
    });
    const failSummary = await failCollector.syncAnalytics({ force: true });
    expect(failSummary.errors).toHaveLength(1);
    expect(failSummary.errors[0]).not.toContain('IGAA_EXPIRED_SECRET_TOKEN_999999');
    expect(failSummary.errors[0]).toContain('[REDACTED');

    // Enforce Make.com Free Tier daily call cap (e.g., maxMakeCallsPerDay = 2)
    const limiter = new SlidingWindowRateLimiter(
      { maxApiCallsPerHour: 60, maxMakeCallsPerDay: 2, maxRetries: 0, baseBackoffMs: 10 },
      { enforceDailyLimit: true },
    );

    const makeAdapter = new MakeBridgeAnalyticsAdapter({
      readWebhookUrl: 'https://hook.us2.make.com/stage5-read-mock',
      fetchFn: async (_url, init) => {
        const body = JSON.parse(init?.body ?? '{}') as { action?: string };
        if (body.action === 'list_media') {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                items: [
                  {
                    igMediaId: 'm1',
                    mediaType: 'VIDEO',
                    mediaProductType: 'REELS',
                    caption: 'Reel 1',
                    publishedAt: '2026-12-27T10:00:00.000Z',
                  },
                  {
                    igMediaId: 'm2',
                    mediaType: 'VIDEO',
                    mediaProductType: 'REELS',
                    caption: 'Reel 2',
                    publishedAt: '2026-12-27T11:00:00.000Z',
                  },
                ],
              }),
          };
        }
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ views: 300, reach: 200, likes: 20, comments: 3 }),
        };
      },
    });

    const makeDataDir = await makeTempDir();
    const makeStore = new IntelligenceStore(makeDataDir);
    const makeCollector = new AnalyticsCollector({
      store: makeStore,
      adapter: makeAdapter,
      rateLimiter: limiter,
    });
    // Call 1 = listMedia, Call 2 = m1 insights, Call 3 = blocked by daily Make cap!
    const makeSummary = await makeCollector.syncAnalytics({ force: true, includeAccount: false });
    expect(makeSummary.snapshotsAppended).toBe(1);
    expect(makeSummary.errors.some((e) => e.includes('Presupuesto diario de Make.com alcanzado'))).toBe(true);
  });
});

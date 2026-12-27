import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AnalyticsCollector,
  AUTO_REPLY_HARD_BLOCKED_CATEGORIES,
  AutoReplyExecutor,
  autoReplyPolicySchema,
  CommentStore,
  CommentSyncService,
  IntelligenceStore,
  MockInstagramAnalyticsAdapter,
  isCategoryHardBlockedForAutoReply,
} from '../src/intelligence';
import { createStudioApiServer } from '../src/server/api-server';

const tempDirs: string[] = [];
const openServers: http.Server[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'fa-stage5h-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (openServers.length > 0) {
    const s = openServers.pop()!;
    await new Promise<void>((resolve) => s.close(() => resolve()));
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    if (existsSync(dir)) {
      await rm(dir, { recursive: true, force: true });
    }
  }
});

describe('FotoAprendizaje AI — Etapa 5H (Respuestas Automáticas Controladas)', () => {
  it('bloquea en esquema Zod y en código cualquier intento de habilitar categorías D, F, G, H o I', () => {
    for (const forbidden of AUTO_REPLY_HARD_BLOCKED_CATEGORIES) {
      expect(isCategoryHardBlockedForAutoReply(forbidden)).toBe(true);
      expect(() =>
        autoReplyPolicySchema.parse({
          enabledCategories: [forbidden],
        }),
      ).toThrow();
    }

    const valid = autoReplyPolicySchema.parse({
      enabledCategories: ['E', 'A', 'B', 'C'],
      maxAutoRepliesPerHour: 5,
      maxAutoRepliesPerDay: 20,
      minCooldownSecondsBetweenReplies: 60,
    });
    expect(valid.enabledCategories).toEqual(['E', 'A', 'B', 'C']);
  });

  it('mantiene autoReplyEnabled=false por defecto, respeta Dry-Run, límites de frecuencia, cooldown y bloqueo duro F/G/H/I', async () => {
    const dir = await makeTempDir();
    const store = new IntelligenceStore(dir);
    const commentStore = new CommentStore(dir);

    await new AnalyticsCollector({
      store,
      adapter: new MockInstagramAnalyticsAdapter(),
    }).syncAnalytics({ force: true });
    await new CommentSyncService({ store, commentStore }).syncComments();

    const executor = new AutoReplyExecutor({ store, commentStore });

    // 1. By default autoReplyEnabled is false -> 0 eligible, 0 replied
    const defaultRun = await executor.runCycle({ dryRun: false });
    expect(defaultRun.autoReplyEnabled).toBe(false);
    expect(defaultRun.eligibleCount).toBe(0);
    expect(defaultRun.repliedCount).toBe(0);

    // 2. Enable controlled auto-reply ONLY for E & C with max 2/hour and 0s cooldown to test cap
    await store.saveConfig({
      autoReplyEnabled: true,
      autoReplyPolicy: {
        enabledCategories: ['E', 'C'],
        minConfidence: 0.75,
        maxAutoRepliesPerHour: 1,
        maxAutoRepliesPerDay: 5,
        minCooldownSecondsBetweenReplies: 0,
        requirePreApprovedTemplateOnly: true,
        preApprovedTemplates: (await store.loadConfig()).autoReplyPolicy.preApprovedTemplates,
      },
    });

    // Dry-run reports eligible items without sending ANY reply
    const dry = await executor.runCycle({ dryRun: true });
    expect(dry.dryRun).toBe(true);
    expect(dry.eligibleCount).toBe(2); // 1 E + 1 C
    expect(dry.repliedCount).toBe(0);
    // All D, F, G, H, I MUST be hard-blocked
    for (const ev of dry.evaluations) {
      if (['D', 'F', 'G', 'H', 'I'].includes(ev.category)) {
        expect(ev.eligible).toBe(false);
        expect(ev.decision).toBe('blocked_hard_human_mandatory');
      }
    }

    // Controlled real/mock run hits hourly cap (max 1/hr) -> replies to exactly 1, blocks the 2nd!
    const live1 = await executor.runCycle({ dryRun: false });
    expect(live1.repliedCount).toBe(1);
    expect(live1.publishedIds).toHaveLength(1);
    expect(live1.evaluations.some((e) => e.decision === 'blocked_rate_limit_hour')).toBe(true);

    // Running again immediately MUST reply to 0 because hourly limit + duplicate lock hold
    const live2 = await executor.runCycle({ dryRun: false });
    expect(live2.repliedCount).toBe(0);
  });

  it('enforce cooldown entre respuestas consecutivas y Kill Switch detiene todo inmediatamente', async () => {
    const dir = await makeTempDir();
    const store = new IntelligenceStore(dir);
    const commentStore = new CommentStore(dir);

    await new AnalyticsCollector({
      store,
      adapter: new MockInstagramAnalyticsAdapter(),
    }).syncAnalytics({ force: true });
    await new CommentSyncService({ store, commentStore }).syncComments();

    const baseCfg = await store.loadConfig();
    await store.saveConfig({
      autoReplyEnabled: true,
      autoReplyPolicy: {
        ...baseCfg.autoReplyPolicy,
        enabledCategories: ['E', 'A', 'B', 'C'],
        maxAutoRepliesPerHour: 10,
        maxAutoRepliesPerDay: 20,
        minCooldownSecondsBetweenReplies: 120,
      },
    });

    const executor = new AutoReplyExecutor({ store, commentStore });
    const runWithCooldown = await executor.runCycle({ dryRun: false });
    // First eligible gets answered, remaining safe comments in the same instant get blocked_cooldown
    expect(runWithCooldown.repliedCount).toBe(1);
    expect(runWithCooldown.evaluations.some((e) => e.decision === 'blocked_cooldown')).toBe(true);

    // Enable Kill Switch -> even if cooldown passes, zero replies allowed
    await store.saveConfig({ killSwitch: true });
    const futureDate = new Date(Date.now() + 10 * 60 * 1000);
    const killRun = await executor.runCycle({ dryRun: false, now: futureDate });
    expect(killRun.repliedCount).toBe(0);
    expect(killRun.evaluations.some((e) => e.decision === 'blocked_kill_switch')).toBe(true);
  });

  it('expone endpoints HTTP /auto-reply/policy y /auto-reply/run rechazando categorías prohibidas y Kill Switch', async () => {
    const dir = await makeTempDir();
    const server = createStudioApiServer({ intelligenceDataDir: dir });
    openServers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    await fetch(`${baseUrl}/api/intelligence/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    });
    await fetch(`${baseUrl}/api/intelligence/comments/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    // Rejects forbidden category G in policy
    const badPolicy = await fetch(`${baseUrl}/api/intelligence/auto-reply/policy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        autoReplyEnabled: true,
        policy: { enabledCategories: ['E', 'G'] },
      }),
    });
    expect(badPolicy.status).toBe(400);

    // Rejects enabling autoReply while Kill Switch is ON
    await fetch(`${baseUrl}/api/intelligence/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ killSwitch: true }),
    });
    const blockedByKill = await fetch(`${baseUrl}/api/intelligence/auto-reply/policy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ autoReplyEnabled: true }),
    });
    expect(blockedByKill.status).toBe(400);

    // Turn Kill Switch off, enable safe category E, and verify dry-run + controlled run
    await fetch(`${baseUrl}/api/intelligence/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ killSwitch: false }),
    });
    const okPolicy = await fetch(`${baseUrl}/api/intelligence/auto-reply/policy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        autoReplyEnabled: true,
        policy: { enabledCategories: ['E'], maxAutoRepliesPerHour: 3 },
      }),
    });
    expect(okPolicy.status).toBe(200);

    const dryRes = await fetch(`${baseUrl}/api/intelligence/auto-reply/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dryRun: true }),
    });
    expect(dryRes.status).toBe(200);
    const dryJson = (await dryRes.json()) as {
      result: { eligibleCount: number; repliedCount: number };
    };
    expect(dryJson.result.eligibleCount).toBe(1);
    expect(dryJson.result.repliedCount).toBe(0);

    const runRes = await fetch(`${baseUrl}/api/intelligence/auto-reply/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dryRun: false }),
    });
    expect(runRes.status).toBe(200);
    const runJson = (await runRes.json()) as {
      result: { repliedCount: number; publishedIds: string[] };
    };
    expect(runJson.result.repliedCount).toBe(1);
    expect(runJson.result.publishedIds[0]).toContain('mock-reply-');
  });
});

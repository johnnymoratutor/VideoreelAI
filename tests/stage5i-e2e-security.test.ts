import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AnalyticsCollector,
  AutoReplyExecutor,
  CommentApprovalService,
  CommentStore,
  IntelligenceStore,
  type InstagramAnalyticsAdapter,
} from '../src/intelligence';
import { createStudioApiServer } from '../src/server/api-server';

const tempDirs: string[] = [];
const openServers: http.Server[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'fa-stage5i-e2e-'));
  tempDirs.push(dir);
  return dir;
}

async function sha256IfExists(filePath: string): Promise<string | null> {
  if (!existsSync(filePath)) return null;
  const buf = await readFile(filePath);
  return createHash('sha256').update(buf).digest('hex');
}

async function collectFilesRecursive(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFilesRecursive(full)));
    } else if (entry.isFile() && /\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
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

describe('FotoAprendizaje AI — Etapa 5I (Pruebas Integrales E2E, Seguridad y Aislamiento Etapa 4)', () => {
  it('ejecuta el flujo completo 5B→5C→5D→5E→5F→5G→5H de extremo a extremo con trazabilidad de auditoría y sin alterar Etapa 4', async () => {
    const repoRoot = process.cwd();
    const stage4Files = [
      path.join(repoRoot, 'automation', 'config.json'),
      path.join(repoRoot, 'automation', 'queue.json'),
      path.join(repoRoot, 'automation', 'history.json'),
      path.join(repoRoot, 'automation', 'logs.jsonl'),
    ];
    const stage4HashesBefore = await Promise.all(stage4Files.map(sha256IfExists));

    const dir = await makeTempDir();
    const server = createStudioApiServer({ intelligenceDataDir: dir });
    openServers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    // 5B: Sync analytics twice -> zero duplicate media items, historical snapshots preserved
    const sync1 = await fetch(`${baseUrl}/api/intelligence/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    });
    expect(sync1.status).toBe(200);
    const sync1Json = (await sync1.json()) as {
      overview: {
        summary: { totalPosts: number; totalSnapshots: number };
        stageCapabilities: Record<string, boolean>;
      };
    };
    expect(sync1Json.overview.summary.totalPosts).toBe(4);
    expect(sync1Json.overview.summary.totalSnapshots).toBe(4);
    expect(sync1Json.overview.stageCapabilities).toEqual({
      analyticsActive: true,
      geminiReportsReady: true,
      recommendationsReady: true,
      commentsReady: true,
      autoReplyReady: true,
    });

    const sync2 = await fetch(`${baseUrl}/api/intelligence/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    });
    expect(sync2.status).toBe(200);
    const sync2Json = (await sync2.json()) as {
      overview: { summary: { totalPosts: number; totalSnapshots: number } };
    };
    // Still 4 unique Reels (zero duplicates) and historical snapshots preserved without overwriting
    expect(sync2Json.overview.summary.totalPosts).toBe(4);
    expect(sync2Json.overview.summary.totalSnapshots).toBeGreaterThanOrEqual(4);

    // 5D: Generate verified monthly report grounded in snapshots (covers all 4 mock Reels)
    const repRes = await fetch(`${baseUrl}/api/intelligence/reports/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periodType: 'monthly', provider: 'local' }),
    });
    expect(repRes.status).toBe(200);
    const repJson = (await repRes.json()) as {
      report: {
        postsAnalyzed: number;
        grounding: { verified: boolean };
        performanceSummary: string;
        newContentProposals: unknown[];
      };
    };
    expect(repJson.report.grounding.verified).toBe(true);
    expect(repJson.report.postsAnalyzed).toBe(4);
    expect(repJson.report.newContentProposals.length).toBeGreaterThanOrEqual(3);

    // 5E: Generate content recommendations across 8 categories (never mutating Stage 4!)
    const recRes = await fetch(`${baseUrl}/api/intelligence/recommendations/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count: 8, focusObjective: 'all' }),
    });
    expect(recRes.status).toBe(200);
    const recJson = (await recRes.json()) as {
      recommendations: {
        autoApplyToStage4: boolean;
        items: Array<{ id: string; category: string }>;
      };
    };
    expect(recJson.recommendations.autoApplyToStage4).toBe(false);
    expect(recJson.recommendations.items).toHaveLength(8);
    expect(new Set(recJson.recommendations.items.map((i) => i.category)).size).toBe(8);

    // 5F: Sync and classify comments across A–I
    const comSync = await fetch(`${baseUrl}/api/intelligence/comments/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(comSync.status).toBe(200);
    const comJson = (await comSync.json()) as {
      comments: { summary: { total: number; requiresHuman: number } };
    };
    expect(comJson.comments.summary.total).toBe(9);
    expect(comJson.comments.summary.requiresHuman).toBe(4);

    // 5G: Draft all -> Edit -> Approve -> Duplicate block -> Reject spam
    const draftAll = await fetch(`${baseUrl}/api/intelligence/comments/draft-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(draftAll.status).toBe(200);

    const approve1 = await fetch(`${baseUrl}/api/intelligence/comments/17988001000000001/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(approve1.status).toBe(200);

    // Second approval for same comment MUST fail with HTTP 400 anti-duplicate error
    const approveDup = await fetch(
      `${baseUrl}/api/intelligence/comments/17988001000000001/approve`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      },
    );
    expect(approveDup.status).toBe(400);

    // Reject spam
    const rejectSpam = await fetch(
      `${baseUrl}/api/intelligence/comments/17988001000000003/reject`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Spam verificado en E2E' }),
      },
    );
    expect(rejectSpam.status).toBe(200);

    // 5H: Enable controlled auto-reply for E only, run dry-run then controlled cycle
    const setPol = await fetch(`${baseUrl}/api/intelligence/auto-reply/policy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        autoReplyEnabled: true,
        policy: { enabledCategories: ['E'], maxAutoRepliesPerHour: 2 },
      }),
    });
    expect(setPol.status).toBe(200);

    const runAuto = await fetch(`${baseUrl}/api/intelligence/auto-reply/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dryRun: false }),
    });
    expect(runAuto.status).toBe(200);
    const runAutoJson = (await runAuto.json()) as {
      result: { repliedCount: number; evaluations: Array<{ category: string; eligible: boolean }> };
    };
    expect(runAutoJson.result.repliedCount).toBe(1);
    for (const ev of runAutoJson.result.evaluations) {
      if (['D', 'F', 'G', 'H', 'I'].includes(ev.category)) {
        expect(ev.eligible).toBe(false);
      }
    }

    // Verify full audit trail exists in audit.jsonl + reply-history.jsonl
    const store = new IntelligenceStore(dir);
    const auditEvents = await store.loadAuditEvents(200);
    const eventNames = new Set(auditEvents.map((e) => e.event));
    expect(eventNames.has('sync.completed')).toBe(true);
    expect(eventNames.has('report.generated')).toBe(true);
    expect(eventNames.has('recommendations.generated')).toBe(true);
    expect(eventNames.has('comments.synced')).toBe(true);
    expect(eventNames.has('reply.drafted')).toBe(true);
    expect(eventNames.has('reply.published')).toBe(true);
    expect(eventNames.has('reply.duplicate_blocked')).toBe(true);
    expect(eventNames.has('reply.rejected')).toBe(true);
    expect(eventNames.has('autoreply.cycle_completed')).toBe(true);

    const approvalSvc = new CommentApprovalService({ store, commentStore: new CommentStore(dir) });
    const replyHist = await approvalSvc.loadReplyHistory();
    expect(replyHist.some((r) => r.actor === 'human-admin' && r.action === 'approved_and_published')).toBe(true);
    expect(replyHist.some((r) => r.actor === 'auto-reply-policy' && r.action === 'approved_and_published')).toBe(true);

    // Stage 4 files MUST be byte-for-byte identical after full Stage 5 E2E execution
    const stage4HashesAfter = await Promise.all(stage4Files.map(sha256IfExists));
    expect(stage4HashesAfter).toEqual(stage4HashesBefore);
  });

  it('auditoría de seguridad: cero filtración de credenciales en API/frontend y cero operaciones destructivas (borrar/bloquear)', async () => {
    const repoRoot = process.cwd();
    const dir = await makeTempDir();

    // Inject fake canary secrets in env during this test and ensure ZERO endpoints leak them
    const prevIg = process.env.INSTAGRAM_ACCESS_TOKEN;
    const prevGem = process.env.GEMINI_API_KEY;
    const prevMake = process.env.MAKE_STAGE5_READ_WEBHOOK_URL;
    const canaryIg = 'CANARY_IG_TOKEN_NEVER_LEAK_998877';
    const canaryGem = 'CANARY_GEMINI_KEY_NEVER_LEAK_665544';
    const canaryMake = 'https://hook.us2.make.com/CANARY_STAGE5_NEVER_LEAK';
    process.env.INSTAGRAM_ACCESS_TOKEN = canaryIg;
    process.env.GEMINI_API_KEY = canaryGem;
    process.env.MAKE_STAGE5_READ_WEBHOOK_URL = canaryMake;

    try {
      const server = createStudioApiServer({ intelligenceDataDir: dir });
      openServers.push(server);
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      const baseUrl = `http://127.0.0.1:${port}`;

      const endpoints = [
        '/api/intelligence/overview',
        '/api/intelligence/reports',
        '/api/intelligence/recommendations',
        '/api/intelligence/comments',
        '/api/intelligence/auto-reply/policy',
      ];
      for (const ep of endpoints) {
        const res = await fetch(`${baseUrl}${ep}`);
        expect(res.status).toBe(200);
        const rawText = await res.text();
        expect(rawText).not.toContain(canaryIg);
        expect(rawText).not.toContain(canaryGem);
        expect(rawText).not.toContain(canaryMake);
      }
    } finally {
      if (prevIg === undefined) delete process.env.INSTAGRAM_ACCESS_TOKEN;
      else process.env.INSTAGRAM_ACCESS_TOKEN = prevIg;
      if (prevGem === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevGem;
      if (prevMake === undefined) delete process.env.MAKE_STAGE5_READ_WEBHOOK_URL;
      else process.env.MAKE_STAGE5_READ_WEBHOOK_URL = prevMake;
    }

    // Static security scan on Stage 5 backend & frontend source code
    const backendFiles = [
      ...(await collectFilesRecursive(path.join(repoRoot, 'src', 'intelligence'))),
      path.join(repoRoot, 'src', 'server', 'intelligence-routes.ts'),
    ];
    for (const file of backendFiles) {
      const rawContent = await readFile(file, 'utf-8');
      const codeOnly = rawContent
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      // Zero destructive Meta calls (never delete comments or block users)
      expect(codeOnly).not.toMatch(/method\s*:\s*['"]DELETE['"]/i);
      expect(codeOnly).not.toMatch(/\b(deleteComment|blockUser|restrictUser)\b/);
      // Stage 5 never writes to automation/ Stage 4 files
      expect(codeOnly).not.toMatch(/writeFile\([^)]*automation/);
    }

    const frontendFiles = await collectFilesRecursive(
      path.join(repoRoot, 'src', 'web', 'components', 'intelligence'),
    );
    expect(frontendFiles.length).toBeGreaterThanOrEqual(5);
    for (const file of frontendFiles) {
      const content = await readFile(file, 'utf-8');
      // Frontend must never read env secrets, send Bearer tokens, or hardcode real API keys
      expect(content).not.toContain('process.env');
      expect(content).not.toContain('import.meta.env');
      expect(content).not.toMatch(/Authorization\s*:\s*['"`]Bearer/i);
      expect(content).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
      expect(content).not.toMatch(/cloudinary:\/\/[^\s'"]+/);
    }
  });

  it('aislamiento ante fallos: si Stage 5 falla por error de API o archivo corrupto, Etapa 4 sigue operando normalmente', async () => {
    const dir = await makeTempDir();
    const store = new IntelligenceStore(dir);

    // 1. Failing external analytics adapter is captured safely without crashing collector
    const failingAdapter: InstagramAnalyticsAdapter = {
      mode: 'meta-direct',
      async listMedia() {
        throw new Error('HTTP 503 Meta Graph API temporalmente no disponible');
      },
      async fetchMediaInsights() {
        throw new Error('HTTP 503');
      },
      async fetchAccountInsights() {
        throw new Error('HTTP 503');
      },
    };
    const collector = new AnalyticsCollector({ store, adapter: failingAdapter });
    const failedSummary = await collector.syncAnalytics({ force: true });
    expect(failedSummary.errors.length).toBeGreaterThan(0);

    // 2. Corrupt Stage 5 config file triggers clean HTTP 400 on Stage 5, while Stage 4 returns HTTP 200
    await writeFile(store.configPath, '{ invalid json !!!', 'utf-8');
    const server = createStudioApiServer({ intelligenceDataDir: dir });
    openServers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    const brokenStage5 = await fetch(`${baseUrl}/api/intelligence/overview`);
    expect(brokenStage5.status).toBe(400);

    const healthyStage4 = await fetch(`${baseUrl}/api/automation/state`);
    expect(healthyStage4.status).toBe(200);
    const stage4Json = (await healthyStage4.json()) as {
      config: { igHandle: string; timezone: string };
    };
    expect(stage4Json.config.igHandle).toBe('@fotoaprendizaje');
    expect(stage4Json.config.timezone).toBe('America/Santo_Domingo');

    // AutoReplyExecutor with clean dir also enforces safe defaults
    const cleanDir = await makeTempDir();
    const cleanStatus = await new AutoReplyExecutor({
      store: new IntelligenceStore(cleanDir),
    }).getPolicyStatus();
    expect(cleanStatus.autoReplyEnabled).toBe(false);
    expect(cleanStatus.adapterMode).toBe('mock');
    expect(cleanStatus.hardBlockedCategories).toEqual(['D', 'F', 'G', 'H', 'I']);
  });
});

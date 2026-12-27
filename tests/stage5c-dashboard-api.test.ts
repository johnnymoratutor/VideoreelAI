import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createStudioApiServer } from '../src/server/api-server';

const tempDirs: string[] = [];
const openServers: http.Server[] = [];

async function startTestServer() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'fa-stage5c-api-'));
  tempDirs.push(dir);
  const server = createStudioApiServer({ intelligenceDataDir: dir });
  openServers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return { baseUrl: `http://127.0.0.1:${port}`, dataDir: dir };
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

describe('FotoAprendizaje AI — Etapa 5C (API /api/intelligence/* y compatibilidad Etapa 4)', () => {
  it('sirve overview, sincroniza en modo mock, expone historial por Reel y protege secretos', async () => {
    const { baseUrl } = await startTestServer();

    // 1. Empty initial overview works with HTTP 200 and exposes zero secrets
    const initRes = await fetch(`${baseUrl}/api/intelligence/overview`);
    expect(initRes.status).toBe(200);
    const initText = await initRes.text();
    const initJson = JSON.parse(initText) as {
      config: { adapterMode: string; autoReplyEnabled: boolean; killSwitch: boolean };
      summary: { totalPosts: number };
      credentialsStatus: { metaTokenConfigured: boolean; geminiConfigured: boolean };
    };
    expect(initJson.config.adapterMode).toBe('mock');
    expect(initJson.config.autoReplyEnabled).toBe(false);
    expect(initJson.summary.totalPosts).toBe(0);
    expect(initText).not.toContain('cloudinary://');
    expect(initText).not.toContain('hook.us2.make.com');

    // 2. Trigger mock sync via POST /api/intelligence/sync
    const syncRes = await fetch(`${baseUrl}/api/intelligence/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: false }),
    });
    expect(syncRes.status).toBe(200);
    const syncJson = (await syncRes.json()) as {
      summary: { snapshotsAppended: number; mediaDiscovered: number; reconciledWithStage4: number };
      overview: {
        summary: { totalPosts: number; totalViews: number; totalReach: number };
        posts: Array<{ media: { igMediaId: string }; snapshotCount: number }>;
      };
    };
    expect(syncJson.summary.mediaDiscovered).toBe(4);
    expect(syncJson.summary.snapshotsAppended).toBe(4);
    expect(syncJson.summary.reconciledWithStage4).toBe(3);
    expect(syncJson.overview.summary.totalPosts).toBe(4);
    expect(syncJson.overview.summary.totalViews).toBeGreaterThan(0);

    // 3. Query per-Reel history endpoint
    const mediaId = syncJson.overview.posts[0]!.media.igMediaId;
    const histRes = await fetch(`${baseUrl}/api/intelligence/media/${mediaId}/history`);
    expect(histRes.status).toBe(200);
    const histJson = (await histRes.json()) as {
      media: { igMediaId: string };
      history: Array<{ snapshotId: string }>;
    };
    expect(histJson.media.igMediaId).toBe(mediaId);
    expect(histJson.history).toHaveLength(1);
  });

  it('respeta Kill Switch vía API, mantiene autoReplyEnabled bloqueado y no afecta Etapa 4 (/api/automation/state)', async () => {
    const { baseUrl } = await startTestServer();

    // Activate Kill Switch and attempt to enable autoReplyEnabled (must remain locked false!)
    const cfgRes = await fetch(`${baseUrl}/api/intelligence/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ killSwitch: true, autoReplyEnabled: true }),
    });
    expect(cfgRes.status).toBe(200);
    const cfgJson = (await cfgRes.json()) as {
      config: { killSwitch: boolean; autoReplyEnabled: boolean };
    };
    expect(cfgJson.config.killSwitch).toBe(true);
    expect(cfgJson.config.autoReplyEnabled).toBe(false);

    // Sync must be halted by Kill Switch
    const haltedSync = await fetch(`${baseUrl}/api/intelligence/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    });
    expect(haltedSync.status).toBe(200);
    const haltedJson = (await haltedSync.json()) as {
      summary: { skippedByKillSwitch: boolean; apiCallsUsed: number };
    };
    expect(haltedJson.summary.skippedByKillSwitch).toBe(true);
    expect(haltedJson.summary.apiCallsUsed).toBe(0);

    // Stage 4 endpoint must remain 100% healthy and unaffected even when Stage 5 Kill Switch is on
    const stage4Res = await fetch(`${baseUrl}/api/automation/state`);
    expect(stage4Res.status).toBe(200);
    const stage4Json = (await stage4Res.json()) as {
      config: { igHandle: string; publishMode: string };
      history: { entries: unknown[] };
    };
    expect(stage4Json.config.igHandle).toBe('@fotoaprendizaje');
    expect(stage4Json.config.publishMode).toBe('dry-run');
    expect(stage4Json.history.entries.length).toBeGreaterThanOrEqual(3);
  });
});

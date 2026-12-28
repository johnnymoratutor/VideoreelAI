import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildYouTubeOAuthConsentUrl,
  evaluateShortsEligibilityFromSpecs,
  generateYouTubeMetadata,
  OfficialYouTubeDataApiAdapter,
  sanitizeYouTubeSecrets,
  YOUTUBE_MINIMAL_UPLOAD_SCOPES,
  YouTubeDistributionService,
  YouTubeOAuthTokenManager,
  YouTubeStore,
  type YouTubePlatformAdapter,
} from '../src/youtube';
import { createStudioApiServer } from '../src/server/api-server';

const tempDirs: string[] = [];
const openServers: http.Server[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'fa-stage6-yt-'));
  tempDirs.push(dir);
  return dir;
}

async function sha256IfExists(filePath: string): Promise<string | null> {
  if (!existsSync(filePath)) return null;
  return createHash('sha256').update(await readFile(filePath)).digest('hex');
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

describe('FotoAprendizaje AI — Etapa 6 (Distribución Automática en YouTube Shorts)', () => {
  it('valida elegibilidad de YouTube Shorts (9:16 <= 180s, alerta >60s, horizontal como video estándar)', () => {
    const idealShort = evaluateShortsEligibilityFromSpecs({
      width: 1080,
      height: 1920,
      durationSec: 49.2,
      fileSizeBytes: 22 * 1024 * 1024,
      videoCodec: 'h264',
      audioCodec: 'aac',
      pixFmt: 'yuv420p',
    });
    expect(idealShort.isEligibleShort).toBe(true);
    expect(idealShort.formatClassification).toBe('short');
    expect(idealShort.warnings).toHaveLength(0);

    const longShort = evaluateShortsEligibilityFromSpecs({
      width: 1080,
      height: 1920,
      durationSec: 95,
      fileSizeBytes: 35 * 1024 * 1024,
      videoCodec: 'h264',
      audioCodec: 'aac',
      pixFmt: 'yuv420p',
    });
    expect(longShort.isEligibleShort).toBe(true);
    expect(longShort.warnings.some((w) => w.includes('>60s'))).toBe(true);

    const horizontal = evaluateShortsEligibilityFromSpecs({
      width: 1920,
      height: 1080,
      durationSec: 45,
      fileSizeBytes: 25 * 1024 * 1024,
      videoCodec: 'h264',
      audioCodec: 'aac',
    });
    expect(horizontal.isEligibleShort).toBe(false);
    expect(horizontal.formatClassification).toBe('standard_video');
  });

  it('genera metadatos específicos de YouTube Shorts (título <=100, descripción sin copy IG, tags <=500, #Shorts y CTA suscripción)', () => {
    const meta = generateYouTubeMetadata({
      topicTitle: 'Retoque Natural de Piel en Photoshop <Separación de Frecuencias>',
      category: 'retoque',
      sourceCaption:
        'Guarda este Reel para tu próxima sesión. Sigue a @fotoaprendizaje para más consejos. #RetoqueDePiel',
      practicalTip: 'Baja la opacidad del grupo de retoque al 70% para conservar textura real.',
      engagementQuestion: '¿Prefieres Separación de Frecuencias o Dodge & Burn?',
      isShort: true,
    });

    expect(meta.title.length).toBeLessThanOrEqual(100);
    expect(meta.title).not.toMatch(/[<>]/);
    expect(meta.description).toContain('Suscríbete al canal de FotoAprendizaje');
    expect(meta.description).toContain('#Shorts');
    expect(meta.description).not.toContain('Guarda este Reel');
    expect(meta.tags.join(',').length).toBeLessThanOrEqual(500);
    expect(meta.categoryId).toBe('27');
    expect(meta.selfDeclaredMadeForKids).toBe(false);
  });

  it('OAuth 2.0 usa scopes mínimos, oculta secretos y OfficialYouTubeDataApiAdapter ejecuta videos.insert resumible + processingDetails + videos.list sin método borrar', async () => {
    const consentUrl = buildYouTubeOAuthConsentUrl({
      clientId: 'test-client-id.apps.googleusercontent.com',
      redirectUri: 'http://127.0.0.1:4177/api/youtube/oauth/callback',
    });
    const parsedConsent = new URL(consentUrl);
    expect(parsedConsent.searchParams.get('scope')).toBe(YOUTUBE_MINIMAL_UPLOAD_SCOPES.join(' '));
    expect(consentUrl).not.toContain('youtube.force-ssl');

    expect(
      sanitizeYouTubeSecrets('error ya29.SECRET_ACCESS_12345 GOCSPX-SECRET_999 1//REFRESH_888'),
    ).not.toMatch(/SECRET_ACCESS_12345|SECRET_999|REFRESH_888/);

    const dir = await makeTempDir();
    const dummyMp4 = path.join(dir, 'sample.mp4');
    await writeFile(dummyMp4, Buffer.from('FAKE_MP4_BYTES_FOR_RESUMABLE_TEST'));

    const calls: Array<{ url: string; method: string; auth?: string }> = [];
    const tokenManager = new YouTubeOAuthTokenManager(
      {
        clientId: 'client-123',
        clientSecret: 'GOCSPX-secret-abc',
        refreshToken: '1//refresh-xyz',
      },
      async (url, init) => {
        calls.push({ url, method: init?.method ?? 'GET' });
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ access_token: 'ya29.mock-access-token', expires_in: 3600 }),
        };
      },
    );

    const adapter = new OfficialYouTubeDataApiAdapter({
      tokenManager,
      fetchFn: async (url, init) => {
        calls.push({ url, method: init?.method ?? 'GET', auth: init?.headers?.Authorization });
        if (url.includes('uploadType=resumable')) {
          return {
            ok: true,
            status: 200,
            headers: {
              get: (name: string) =>
                name.toLowerCase() === 'location'
                  ? 'https://youtube.googleapis.com/upload/youtube/v3/videos?upload_id=session-99'
                  : null,
            },
            text: async () => '',
          };
        }
        if (url.includes('upload_id=session-99')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                id: 'ytRealId_777',
                snippet: { channelId: 'UC_REAL_FA' },
                status: { privacyStatus: 'private', uploadStatus: 'uploaded' },
              }),
          };
        }
        if (url.includes('part=status,processingDetails')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                items: [
                  {
                    status: { uploadStatus: 'processed', privacyStatus: 'private' },
                    processingDetails: { processingStatus: 'succeeded' },
                  },
                ],
              }),
          };
        }
        if (url.includes('part=statistics,status,processingDetails')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              JSON.stringify({
                items: [
                  {
                    id: 'ytRealId_777',
                    status: { privacyStatus: 'private', uploadStatus: 'processed' },
                    processingDetails: { processingStatus: 'succeeded' },
                    statistics: { viewCount: '912', likeCount: '64', commentCount: '5' },
                  },
                ],
              }),
          };
        }
        if (url.includes('youtubeanalytics.googleapis.com')) {
          return {
            ok: true,
            status: 200,
            text: async () => JSON.stringify({ rows: [['ytRealId_777', 410.5, 33.2, 76.4, 9]] }),
          };
        }
        return { ok: false, status: 404, text: async () => 'not found' };
      },
    });

    expect('deleteVideo' in adapter).toBe(false);

    const meta = generateYouTubeMetadata({
      topicTitle: 'Prueba Privada YouTube Shorts',
      category: 'camaras',
      isShort: true,
    });
    const uploaded = await adapter.uploadVideo({
      mp4Path: dummyMp4,
      metadata: meta,
      privacyStatus: 'private',
      isShort: true,
      ytIdempotencyKey: 'test-key-1234567890abcdef',
    });

    expect(uploaded.youtubeVideoId).toBe('ytRealId_777');
    expect(uploaded.youtubeUrl).toBe('https://www.youtube.com/shorts/ytRealId_777');
    expect(uploaded.privacyStatus).toBe('private');
    expect(uploaded.simulated).toBe(false);

    const proc = await adapter.checkProcessingStatus('ytRealId_777');
    expect(proc.processingStatus).toBe('succeeded');

    const stats = await adapter.fetchVideosStatistics(['ytRealId_777']);
    expect(stats).toHaveLength(1);
    expect(stats[0]!.views).toBe(912);
    expect(stats[0]!.subscribersGained).toBe(9);
    expect(stats[0]!.averageViewDurationSec).toBe(33.2);
    expect(calls.every((c) => c.method !== 'DELETE')).toBe(true);
  });

  it('reutiliza MP4 de Etapa 4 sin re-renderizar, bloquea público/duplicados, reintenta fallos y mantiene Etapas 4 y 5 intactas (SHA-256)', async () => {
    const repoRoot = process.cwd();
    const stage4Files = [
      path.join(repoRoot, 'automation', 'config.json'),
      path.join(repoRoot, 'automation', 'queue.json'),
      path.join(repoRoot, 'automation', 'history.json'),
      path.join(repoRoot, 'automation', 'logs.jsonl'),
    ];
    const stage4HashesBefore = await Promise.all(stage4Files.map(sha256IfExists));

    const ytDir = await makeTempDir();
    const store = new YouTubeStore(ytDir);
    const service = new YouTubeDistributionService({
      store,
      repoRoot,
      sleepFn: async () => {},
    });

    // Discover real Stage 4 videos without modifying anything
    const reusable = await service.listReusableVideos();
    const target = reusable.find(
      (r) => r.projectSlug === 'auto-a1-triangulo-exposicion-2026-w52' && r.mp4ExistsOnDisk,
    );
    expect(target).toBeDefined();

    // Public publishing MUST be blocked by default
    await expect(
      service.prepareFromReusableVideo(target!.projectSlug, { privacyStatus: 'public' }),
    ).rejects.toThrow(/allowPublicPublishing/i);

    // Prepare in private mode (validates real MP4 via ffprobe!)
    const prep = await service.prepareFromReusableVideo(target!.projectSlug, {
      privacyStatus: 'private',
    });
    expect(prep.created).toBe(true);
    expect(prep.item.eligibility.isEligibleShort).toBe(true);
    expect(prep.item.eligibility.width).toBe(1080);
    expect(prep.item.eligibility.height).toBe(1920);
    expect(prep.item.privacyStatus).toBe('private');

    // Re-preparing same video returns existing item (no duplicate queue item)
    const prepAgain = await service.prepareFromReusableVideo(target!.projectSlug);
    expect(prepAgain.created).toBe(false);

    // Publish in safe mock mode (private)
    const pub = await service.publishQueueItem(prep.item.id);
    expect(pub.status).toBe('published');
    expect(pub.processingStatus).toBe('succeeded');
    expect(pub.youtubeUrl).toContain('https://www.youtube.com/shorts/ytmock_');

    // Duplicate upload MUST be blocked
    await expect(service.publishQueueItem(prep.item.id)).rejects.toThrow(/anti-duplicados/i);

    // Sync stats + cross-platform comparison without mixing metrics
    const statsRes = await service.syncStatistics();
    expect(statsRes.syncedCount).toBe(1);
    const comparison = await service.buildCrossPlatformComparison();
    expect(comparison.methodologyNotes.some((n) => n.includes('NUNCA se suman'))).toBe(true);

    // Test retry behavior + isolated failure (never crashes Instagram)
    const failingDir = await makeTempDir();
    let uploadCalls = 0;
    const flakyAdapter: YouTubePlatformAdapter = {
      mode: 'mock',
      async uploadVideo() {
        uploadCalls += 1;
        throw new Error('HTTP 503 YouTube temporalmente saturado');
      },
      async checkProcessingStatus() {
        return { youtubeVideoId: 'x', processingStatus: 'failed' };
      },
      async fetchVideosStatistics() {
        return [];
      },
      async fetchChannelInfo() {
        return {
          channelId: 'x',
          title: 'x',
          subscriberCount: null,
          viewCount: null,
          videoCount: null,
          simulated: true,
        };
      },
    };
    const failingSvc = new YouTubeDistributionService({
      store: new YouTubeStore(failingDir),
      adapter: flakyAdapter,
      repoRoot,
      sleepFn: async () => {},
    });
    const p2 = await failingSvc.prepareFromReusableVideo(target!.projectSlug, {
      privacyStatus: 'unlisted',
    });
    const failedPub = await failingSvc.publishQueueItem(p2.item.id);
    expect(failedPub.status).toBe('failed');
    expect(uploadCalls).toBe(3); // maxRetries default = 3

    // Verify Stage 4 files are byte-for-byte untouched!
    const stage4HashesAfter = await Promise.all(stage4Files.map(sha256IfExists));
    expect(stage4HashesAfter).toEqual(stage4HashesBefore);
  });

  it('expone endpoints HTTP /api/youtube/* protegiendo secretos OAuth y aislando Etapa 4 y 5', async () => {
    const ytDir = await makeTempDir();
    const igDir = await makeTempDir();

    const prevSecret = process.env.YOUTUBE_CLIENT_SECRET;
    const prevRefresh = process.env.YOUTUBE_REFRESH_TOKEN;
    process.env.YOUTUBE_CLIENT_SECRET = 'GOCSPX-CANARY_NEVER_LEAK_YT_999';
    process.env.YOUTUBE_REFRESH_TOKEN = '1//CANARY_REFRESH_NEVER_LEAK_888';

    try {
      const server = createStudioApiServer({ intelligenceDataDir: igDir, youtubeDataDir: ytDir });
      openServers.push(server);
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      const baseUrl = `http://127.0.0.1:${port}`;

      const ovRes = await fetch(`${baseUrl}/api/youtube/overview`);
      expect(ovRes.status).toBe(200);
      const ovText = await ovRes.text();
      expect(ovText).not.toContain('GOCSPX-CANARY_NEVER_LEAK_YT_999');
      expect(ovText).not.toContain('1//CANARY_REFRESH_NEVER_LEAK_888');

      // Prepare + update to unlisted + publish mock + verify processing + stats sync
      const prepRes = await fetch(`${baseUrl}/api/youtube/prepare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectSlug: 'auto-a1-triangulo-exposicion-2026-w52',
          privacyStatus: 'private',
        }),
      });
      expect(prepRes.status).toBe(200);
      const prepJson = (await prepRes.json()) as { item: { id: string } };

      // Attempting to switch to public while locked MUST fail HTTP 400
      const badPublic = await fetch(`${baseUrl}/api/youtube/queue/${prepJson.item.id}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ privacyStatus: 'public' }),
      });
      expect(badPublic.status).toBe(400);

      // Switching to unlisted succeeds
      const okUnlisted = await fetch(`${baseUrl}/api/youtube/queue/${prepJson.item.id}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ privacyStatus: 'unlisted' }),
      });
      expect(okUnlisted.status).toBe(200);

      const pubRes = await fetch(`${baseUrl}/api/youtube/queue/${prepJson.item.id}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(pubRes.status).toBe(200);

      const statsRes = await fetch(`${baseUrl}/api/youtube/stats/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(statsRes.status).toBe(200);

      // Activate YouTube Kill Switch -> Stage 4 & Stage 5 remain HTTP 200 healthy
      await fetch(`${baseUrl}/api/youtube/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ killSwitch: true }),
      });
      const stage4Res = await fetch(`${baseUrl}/api/automation/state`);
      const stage5Res = await fetch(`${baseUrl}/api/intelligence/overview`);
      expect(stage4Res.status).toBe(200);
      expect(stage5Res.status).toBe(200);
    } finally {
      if (prevSecret === undefined) delete process.env.YOUTUBE_CLIENT_SECRET;
      else process.env.YOUTUBE_CLIENT_SECRET = prevSecret;
      if (prevRefresh === undefined) delete process.env.YOUTUBE_REFRESH_TOKEN;
      else process.env.YOUTUBE_REFRESH_TOKEN = prevRefresh;
    }
  });
});

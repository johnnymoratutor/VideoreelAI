import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AnalyticsCollector,
  classifyCommentLocal,
  COMMENT_CATEGORIES,
  CommentStore,
  CommentSyncService,
  IntelligenceStore,
  MetaDirectCommentsAdapter,
  MockInstagramAnalyticsAdapter,
} from '../src/intelligence';
import { createStudioApiServer } from '../src/server/api-server';

const tempDirs: string[] = [];
const openServers: http.Server[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'fa-stage5f-'));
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

describe('FotoAprendizaje AI — Etapa 5F (Lectura y Clasificación de Comentarios A–I)', () => {
  it('clasifica con precisión las 9 categorías A–I y prioriza riesgo en quejas, spam y casos sensibles', () => {
    const cases: Array<{ expected: string; text: string; mustRequireHuman: boolean }> = [
      {
        expected: 'A',
        text: '¿Si subo mucho el ISO de noche siempre aparece ruido en la foto?',
        mustRequireHuman: false,
      },
      {
        expected: 'B',
        text: '¿Qué cámara y lente 50mm recomiendan para empezar fotografía?',
        mustRequireHuman: false,
      },
      {
        expected: 'C',
        text: '¿En Photoshop qué desenfoque gaussiano usan en separación de frecuencias?',
        mustRequireHuman: false,
      },
      {
        expected: 'D',
        text: 'Hola, ¿cuándo abre el próximo curso de fotografía de FotoAprendizaje online?',
        mustRequireHuman: false,
      },
      {
        expected: 'E',
        text: 'Excelente explicación Johnny, al fin entendí. ¡Muchas gracias, sigan así! 👏',
        mustRequireHuman: false,
      },
      {
        expected: 'F',
        text: 'Queremos cotizar una sesión escolar para 280 estudiantes en mayo, ¿cuál es el precio?',
        mustRequireHuman: true,
      },
      {
        expected: 'G',
        // Mentions Photoshop, yet MUST be classified as G (complaint) due to risk-first precedence!
        text: 'Muy mala experiencia con el retoque en Photoshop, tardaron demasiado y nadie responde mi reclamo.',
        mustRequireHuman: true,
      },
      {
        expected: 'H',
        text: 'Gana US$500 diarios invirtiendo en cripto, visita http://spam-fake.biz',
        mustRequireHuman: true,
      },
      {
        expected: 'I',
        text: 'Aparece mi hijo menor de edad sin mi autorización firmada, necesito hablar con dirección urgente.',
        mustRequireHuman: true,
      },
    ];

    const seen = new Set<string>();
    for (const tc of cases) {
      const res = classifyCommentLocal(tc.text);
      expect(res.category).toBe(tc.expected);
      expect(res.requiresHumanAttention).toBe(tc.mustRequireHuman);
      if (tc.mustRequireHuman) {
        expect(res.autoReplyEligible).toBe(false);
      }
      seen.add(res.category);
    }
    expect(seen.size).toBe(COMMENT_CATEGORIES.length); // All 9 A-I verified!
  });

  it('sincroniza comentarios sin duplicados, detecta respuestas previas de @fotoaprendizaje y respeta killSwitch', async () => {
    const dir = await makeTempDir();
    const store = new IntelligenceStore(dir);
    const commentStore = new CommentStore(dir);

    // Seed tracked Reels first
    const analyticsCollector = new AnalyticsCollector({
      store,
      adapter: new MockInstagramAnalyticsAdapter(),
    });
    await analyticsCollector.syncAnalytics({ force: true });

    const syncService = new CommentSyncService({ store, commentStore });
    const run1 = await syncService.syncComments();
    expect(run1.skippedByKillSwitch).toBe(false);
    expect(run1.newCommentsAdded).toBe(9);
    expect(run1.duplicatesSkipped).toBe(0);
    expect(run1.flaggedForHumanAttention).toBe(4); // F, G, H, I

    // Second sync must add 0 duplicates
    const run2 = await syncService.syncComments();
    expect(run2.newCommentsAdded).toBe(0);
    expect(run2.duplicatesSkipped).toBe(9);

    // Kill Switch must block comment sync completely
    await store.saveConfig({ killSwitch: true });
    const halted = await syncService.syncComments();
    expect(halted.skippedByKillSwitch).toBe(true);
    expect(halted.apiCallsUsed).toBe(0);
  });

  it('MetaDirectCommentsAdapter envía token solo por Authorization header, lee hilos y no expone borrar/bloquear', async () => {
    const token = 'IGAA_COMMENT_READ_SECRET_987654';
    const seenUrls: string[] = [];
    const seenHeaders: string[] = [];

    const adapter = new MetaDirectCommentsAdapter({
      accessToken: token,
      authHost: 'instagram-login',
      fetchFn: async (url, init) => {
        seenUrls.push(url);
        seenHeaders.push(init?.headers?.Authorization ?? '');
        return {
          ok: true,
          status: 200,
          text: async () =>
            JSON.stringify({
              data: [
                {
                  id: 'c_101',
                  username: 'alumno_foto',
                  text: '¿Qué apertura recomiendan para retrato?',
                  timestamp: '2026-12-27T15:00:00+0000',
                  like_count: 2,
                  replies: {
                    data: [
                      {
                        id: 'r_201',
                        username: 'fotoaprendizaje',
                        text: '¡Hola! Prueba entre f/1.8 y f/2.8.',
                        timestamp: '2026-12-27T15:10:00+0000',
                      },
                    ],
                  },
                },
              ],
            }),
        };
      },
    });

    // Ensure no delete or block methods exist on the read adapter
    expect('deleteComment' in adapter).toBe(false);
    expect('blockUser' in adapter).toBe(false);

    const res = await adapter.listCommentsForMedia('18054192001000002');
    expect(res.items).toHaveLength(1);
    expect(res.items[0]!.replies).toHaveLength(1);
    expect(seenUrls[0]).not.toContain(token);
    expect(seenHeaders[0]).toBe(`Bearer ${token}`);
  });

  it('expone endpoints HTTP /api/intelligence/comments, /sync y /classify', async () => {
    const dir = await makeTempDir();
    const server = createStudioApiServer({ intelligenceDataDir: dir });
    openServers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    // Sync Reels then comments
    await fetch(`${baseUrl}/api/intelligence/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    });

    const syncRes = await fetch(`${baseUrl}/api/intelligence/comments/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(syncRes.status).toBe(200);
    const syncJson = (await syncRes.json()) as {
      summary: { newCommentsAdded: number };
      comments: { summary: { total: number; requiresHuman: number } };
    };
    expect(syncJson.summary.newCommentsAdded).toBe(9);
    expect(syncJson.comments.summary.total).toBe(9);
    expect(syncJson.comments.summary.requiresHuman).toBe(4);

    // Test classifier utility endpoint
    const clsRes = await fetch(`${baseUrl}/api/intelligence/comments/classify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Queremos cotizar una sesión para 150 alumnos' }),
    });
    expect(clsRes.status).toBe(200);
    const clsJson = (await clsRes.json()) as {
      classification: { category: string; requiresHumanAttention: boolean };
    };
    expect(clsJson.classification.category).toBe('F');
    expect(clsJson.classification.requiresHumanAttention).toBe(true);
  });
});

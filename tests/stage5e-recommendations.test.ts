import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AnalyticsCollector,
  ContentRecommendationEngine,
  INTELLIGENCE_CATEGORIES,
  IntelligenceStore,
  MockInstagramAnalyticsAdapter,
  RecommendationStore,
  STAGE5_RECOMMENDATION_CATALOG,
} from '../src/intelligence';
import { createStudioApiServer } from '../src/server/api-server';

const tempDirs: string[] = [];
const openServers: http.Server[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'fa-stage5e-'));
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

describe('FotoAprendizaje AI — Etapa 5E (Aprendizaje y Recomendación en 8 Categorías)', () => {
  it('cubre las 8 categorías, detecta temas repetidos, incorpora preguntas frecuentes y no modifica Etapa 4', async () => {
    const dir = await makeTempDir();
    const store = new IntelligenceStore(dir);
    const recStore = new RecommendationStore(dir);

    const queuePath = path.resolve(process.cwd(), 'automation', 'queue.json');
    const historyPath = path.resolve(process.cwd(), 'automation', 'history.json');
    const queueBefore = createHash('sha256').update(await readFile(queuePath, 'utf-8')).digest('hex');
    const historyBefore = createHash('sha256').update(await readFile(historyPath, 'utf-8')).digest('hex');

    const collector = new AnalyticsCollector({
      store,
      adapter: new MockInstagramAnalyticsAdapter(),
    });
    await collector.syncAnalytics({ force: true });

    // Inject an intentional duplicate candidate to prove anti-repetition blocks it
    const customCatalog = [
      ...STAGE5_RECOMMENDATION_CATALOG,
      {
        slug: 'duplicado-retoque-piel-natural-photoshop',
        title: 'Retoque Natural de Piel en Photoshop con Separación de Frecuencias',
        category: 'photoshop-y-retoque' as const,
        objective: 'educativo' as const,
        targetDurationSec: 45,
        suggestedFormat: 'Reel',
        hookIdea: 'Duplicado de prueba',
        keyPoints: ['Alta frecuencia', 'Baja frecuencia'],
        ctaIdea: 'Comenta RETOQUE',
        keywords: ['retoque', 'piel', 'photoshop', 'frecuencias', 'natural'],
      },
    ];

    const engine = new ContentRecommendationEngine({
      store,
      recommendationStore: recStore,
      catalog: customCatalog,
    });

    const result = await engine.generateRecommendations({
      count: 8,
      audienceQuestions: [
        '¿Cómo tomo fotos nocturnas nítidas con mi teléfono móvil sin ruido?',
        '¿Cómo calcular cuánto cobrar por una sesión fotográfica?',
      ],
    });

    expect(result.autoApplyToStage4).toBe(false);
    expect(result.categoryCoverage).toHaveLength(INTELLIGENCE_CATEGORIES.length); // All 8 categories
    expect(result.excludedDuplicatesCount).toBeGreaterThanOrEqual(1);
    expect(result.items.some((i) => i.id === 'rec-duplicado-retoque-piel-natural-photoshop')).toBe(
      false,
    );

    // Balanced across all 8 distinct categories when count = 8
    const distinctCategories = new Set(result.items.map((i) => i.category));
    expect(distinctCategories.size).toBe(8);

    // Audience FAQ boosted matching mobile & pricing recommendations
    const mobileRec = result.items.find((i) => i.category === 'fotografia-movil');
    expect(mobileRec).toBeDefined();
    expect(mobileRec!.matchedAudienceQuestions.length).toBeGreaterThanOrEqual(1);

    const businessRec = result.items.find((i) => i.category === 'negocio-y-emprendimiento');
    expect(businessRec).toBeDefined();
    expect(businessRec!.matchedAudienceQuestions.length).toBeGreaterThanOrEqual(1);

    // Approve one idea in Stage 5 and prove Stage 4 queue.json + history.json are 100% UNCHANGED
    const approved = await recStore.updateStatus(result.items[0]!.id, 'accepted', 'Prioridad lunes');
    expect(approved.status).toBe('accepted');

    const queueAfter = createHash('sha256').update(await readFile(queuePath, 'utf-8')).digest('hex');
    const historyAfter = createHash('sha256').update(await readFile(historyPath, 'utf-8')).digest('hex');
    expect(queueAfter).toBe(queueBefore);
    expect(historyAfter).toBe(historyBefore);
  });

  it('expone endpoints HTTP /api/intelligence/recommendations* y conserva decisiones humanas', async () => {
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

    const genRes = await fetch(`${baseUrl}/api/intelligence/recommendations/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        count: 8,
        focusObjective: 'all',
        audienceQuestions: ['¿Qué lente 50mm o 85mm recomiendan para retratos?'],
      }),
    });
    expect(genRes.status).toBe(200);
    const genJson = (await genRes.json()) as {
      recommendations: {
        autoApplyToStage4: boolean;
        items: Array<{ id: string; status: string }>;
      };
    };
    expect(genJson.recommendations.autoApplyToStage4).toBe(false);
    expect(genJson.recommendations.items).toHaveLength(8);

    const targetId = genJson.recommendations.items[0]!.id;
    const statusRes = await fetch(
      `${baseUrl}/api/intelligence/recommendations/${targetId}/status`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'accepted', note: 'Listo para guionizar' }),
      },
    );
    expect(statusRes.status).toBe(200);
    const statusJson = (await statusRes.json()) as {
      item: { id: string; status: string; reviewerNote?: string };
    };
    expect(statusJson.item.status).toBe('accepted');
    expect(statusJson.item.reviewerNote).toBe('Listo para guionizar');
  });
});

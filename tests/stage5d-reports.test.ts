import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AnalyticsCollector,
  GeminiAnalyticsInterpreter,
  GroundingViolationError,
  IntelligenceReportStore,
  IntelligenceStore,
  MockInstagramAnalyticsAdapter,
} from '../src/intelligence';
import { createStudioApiServer } from '../src/server/api-server';

const tempDirs: string[] = [];
const openServers: http.Server[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'fa-stage5d-'));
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

describe('FotoAprendizaje AI — Etapa 5D (Análisis Inteligente Gemini + Informes Verificados)', () => {
  it('genera informes semanal, mensual y comparativo en modo local $0 con las 7 secciones obligatorias y limitaciones honestas', async () => {
    const dir = await makeTempDir();
    const store = new IntelligenceStore(dir);
    const reportStore = new IntelligenceReportStore(dir);
    const fixedNow = new Date('2026-12-27T20:00:00.000Z');

    const collector = new AnalyticsCollector({
      store,
      adapter: new MockInstagramAnalyticsAdapter({ nowFn: () => fixedNow }),
      nowFn: () => fixedNow,
    });
    await collector.syncAnalytics({ force: true });

    const interpreter = new GeminiAnalyticsInterpreter({
      store,
      reportStore,
      nowFn: () => fixedNow,
    });

    const weekly = await interpreter.generateReport({ periodType: 'weekly', provider: 'local' });
    expect(weekly.provider).toBe('local-statistical');
    expect(weekly.estimatedCostUsd).toBe(0);
    expect(weekly.grounding.verified).toBe(true);
    expect(weekly.postsAnalyzed).toBe(3); // 3 recent Reels within 7 days
    expect(weekly.performanceSummary.length).toBeGreaterThan(40);
    expect(weekly.topPosts.length).toBeGreaterThanOrEqual(1);
    expect(weekly.underperformingPosts.length).toBe(1);
    expect(weekly.detectedPatterns.length).toBeGreaterThanOrEqual(4);
    expect(weekly.possibleCauses.length).toBeGreaterThanOrEqual(1);
    expect(weekly.concreteRecommendations.length).toBeGreaterThanOrEqual(3);
    expect(weekly.newContentProposals.length).toBeGreaterThanOrEqual(1);
    // Honest timing caveat because weekly window only has 3 posts (< 4 threshold)
    expect(
      weekly.metricLimitations.some((m) => m.toLowerCase().includes('muestra insuficiente')),
    ).toBe(true);

    // Comparative report (14d current vs 14d previous — includes Dec 10 Reel in previous window!)
    const comparative = await interpreter.generateReport({
      periodType: 'comparative',
      windowDays: 14,
      provider: 'local',
    });
    expect(comparative.periodComparison).toBeDefined();
    expect(comparative.periodComparison!.hasComparableData).toBe(true);
    expect(comparative.periodComparison!.previousPostCount).toBe(1);
    expect(comparative.periodComparison!.reachChangePct).not.toBeNull();

    // Monthly report covers all 4 Reels and persists cleanly in reportStore
    const monthly = await interpreter.generateReport({ periodType: 'monthly', provider: 'local' });
    expect(monthly.postsAnalyzed).toBe(4);

    const savedList = await reportStore.listReports();
    expect(savedList).toHaveLength(3);
  });

  it('integra Gemini via clientFactory con verificación estricta y bloquea respuestas con IDs o cifras alucinadas', async () => {
    const dir = await makeTempDir();
    const store = new IntelligenceStore(dir);
    const reportStore = new IntelligenceReportStore(dir);
    const fixedNow = new Date('2026-12-27T20:00:00.000Z');

    const collector = new AnalyticsCollector({
      store,
      adapter: new MockInstagramAnalyticsAdapter({ nowFn: () => fixedNow }),
      nowFn: () => fixedNow,
    });
    await collector.syncAnalytics({ force: true });

    const snaps = await store.loadSnapshots();
    const realPostSnap = snaps.find((s) => s.igMediaId === '18054192001000003')!;

    // Case A: Grounded valid Gemini JSON response passes verification
    const validGemini = new GeminiAnalyticsInterpreter({
      store,
      reportStore,
      apiKey: 'FAKE_TEST_GEMINI_KEY',
      allowGeminiExternal: true,
      nowFn: () => fixedNow,
      clientFactory: () => ({
        models: {
          generateContent: async () => ({
            text: JSON.stringify({
              performanceSummary:
                'Rendimiento sólido en educación fotográfica evaluado por alcance, guardados y comentarios.',
              metricLimitations: ['Reproducciones incluye repeticiones; evaluar junto a guardados.'],
              topPosts: [
                {
                  igMediaId: realPostSnap.igMediaId,
                  topicTitle: 'Retoque Natural de Piel en Photoshop',
                  views: realPostSnap.views,
                  reach: realPostSnap.reach,
                  saved: realPostSnap.saved,
                  shares: realPostSnap.shares,
                  comments: realPostSnap.comments,
                  reason: 'Alta tasa de guardados y comentarios por CTA directo.',
                },
              ],
              underperformingPosts: [],
              detectedPatterns: ['Los tutoriales paso a paso lideran en guardados.'],
              possibleCauses: ['Aplicabilidad inmediata en Photoshop.'],
              concreteRecommendations: ['Replicar estructura de 3 pasos concretos.'],
              newContentProposals: [
                {
                  title: 'Dodge & Burn para principiantes en 40 segundos',
                  category: 'photoshop-y-retoque',
                  rationale: 'Complementa la serie de retoque natural.',
                  targetDurationSec: 40,
                  hookIdea: 'Cómo dar volumen real al rostro sin manchar la piel.',
                },
              ],
            }),
          }),
        },
      }),
    });

    const groundedReport = await validGemini.generateReport({
      periodType: 'weekly',
      provider: 'gemini',
    });
    expect(groundedReport.provider).toBe('google-gemini');
    expect(groundedReport.grounding.verified).toBe(true);
    expect(groundedReport.grounding.checkedPostIds).toContain('18054192001000003');

    // Case B: Hallucinated Gemini response (fake ID + fabricated views) MUST be rejected!
    const hallucinatingGemini = new GeminiAnalyticsInterpreter({
      store,
      reportStore,
      apiKey: 'FAKE_TEST_GEMINI_KEY',
      allowGeminiExternal: true,
      nowFn: () => fixedNow,
      clientFactory: () => ({
        models: {
          generateContent: async () => ({
            text: JSON.stringify({
              performanceSummary: 'Informe con cifras inventadas.',
              metricLimitations: ['Nota.'],
              topPosts: [
                {
                  igMediaId: '99999999999999999', // Non-existent ID!
                  topicTitle: 'Video inventado',
                  views: 999999,
                  reason: 'Inventado',
                },
                {
                  igMediaId: realPostSnap.igMediaId,
                  topicTitle: 'Retoque Natural',
                  views: (realPostSnap.views ?? 0) + 50000, // Fabricated count!
                  reason: 'Cifra alterada',
                },
              ],
              underperformingPosts: [],
              detectedPatterns: ['Patrón.'],
              possibleCauses: ['Causa.'],
              concreteRecommendations: ['Rec.'],
              newContentProposals: [],
            }),
          }),
        },
      }),
    });

    await expect(
      hallucinatingGemini.generateReport({ periodType: 'weekly', provider: 'gemini' }),
    ).rejects.toThrow(GroundingViolationError);

    const audit = await store.loadAuditEvents();
    expect(audit.some((e) => e.event === 'report.grounding_violation_blocked')).toBe(true);
  });

  it('expone GET /api/intelligence/reports y POST /api/intelligence/reports/generate sin afectar Etapa 4', async () => {
    const dir = await makeTempDir();
    const server = createStudioApiServer({ intelligenceDataDir: dir });
    openServers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const baseUrl = `http://127.0.0.1:${port}`;

    // Sync mock data first
    const syncRes = await fetch(`${baseUrl}/api/intelligence/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    });
    expect(syncRes.status).toBe(200);

    // Generate weekly report via HTTP API
    const genRes = await fetch(`${baseUrl}/api/intelligence/reports/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periodType: 'weekly', provider: 'auto' }),
    });
    expect(genRes.status).toBe(200);
    const genJson = (await genRes.json()) as {
      report: { reportId: string; grounding: { verified: boolean }; postsAnalyzed: number };
      reports: unknown[];
    };
    expect(genJson.report.grounding.verified).toBe(true);
    expect(genJson.report.postsAnalyzed).toBeGreaterThan(0);
    expect(genJson.reports).toHaveLength(1);

    // List saved reports
    const listRes = await fetch(`${baseUrl}/api/intelligence/reports`);
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as { reports: Array<{ reportId: string }> };
    expect(listJson.reports[0]!.reportId).toBe(genJson.report.reportId);
  });
});

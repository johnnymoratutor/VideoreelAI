import { createHash } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import {
  type AnalyticsReportDataset,
  type AnalyzedPostRecord,
  buildAnalyticsReportDataset,
} from '../analytics/report-dataset';
import { sanitizeSecrets } from '../instagram/rate-limiter';
import {
  INTELLIGENCE_CATEGORIES,
  INTELLIGENCE_CATEGORY_LABELS,
  type IntelligenceCategory,
} from '../schema/config.schema';
import {
  type CitedPostInsight,
  citedPostInsightSchema,
  GEMINI_ANALYTICS_REPORT_JSON_SCHEMA,
  type GroundingVerification,
  type IntelligenceReport,
  intelligenceReportSchema,
  type ReportContentProposal,
  type ReportPeriodType,
} from '../schema/reports.schema';
import { IntelligenceStore } from '../store/intelligence-store';
import { IntelligenceReportStore } from '../store/report-store';

export interface GeminiAnalyticsClient {
  models: {
    generateContent(params: {
      model: string;
      contents: string;
      config: {
        responseMimeType: string;
        responseJsonSchema: unknown;
        temperature: number;
      };
    }): Promise<{ text?: string }>;
  };
}

export interface AnalyticsInterpreterOptions {
  store?: IntelligenceStore;
  reportStore?: IntelligenceReportStore;
  apiKey?: string;
  model?: string;
  allowGeminiExternal?: boolean;
  clientFactory?: (apiKey: string) => GeminiAnalyticsClient;
  nowFn?: () => Date;
}

export interface GenerateReportParams {
  periodType: ReportPeriodType;
  windowDays?: number;
  provider?: 'auto' | 'gemini' | 'local';
}

export class GroundingViolationError extends Error {
  public readonly violations: string[];
  constructor(violations: string[]) {
    super(`Respuesta de IA bloqueada por datos no respaldados: ${violations.join('; ')}`);
    this.name = 'GroundingViolationError';
    this.violations = violations;
  }
}

interface RawGeminiCitedPost {
  igMediaId?: string;
  topicTitle?: string;
  reason?: string;
  views?: number | null;
  reach?: number | null;
  saved?: number | null;
  shares?: number | null;
  comments?: number;
}

interface RawGeminiReportDraft {
  performanceSummary?: string;
  metricLimitations?: string[];
  topPosts?: RawGeminiCitedPost[];
  underperformingPosts?: RawGeminiCitedPost[];
  detectedPatterns?: string[];
  possibleCauses?: string[];
  concreteRecommendations?: string[];
  newContentProposals?: Array<{
    title?: string;
    category?: string;
    rationale?: string;
    targetDurationSec?: number;
    hookIdea?: string;
  }>;
}

function toCitedPost(post: AnalyzedPostRecord, reason: string): CitedPostInsight {
  return citedPostInsightSchema.parse({
    igMediaId: post.igMediaId,
    topicTitle: post.topicTitle,
    category: post.categoryLabel,
    views: post.views,
    reach: post.reach,
    likes: post.likes,
    comments: post.comments,
    shares: post.shares,
    saved: post.saved,
    saveRateByReachPct: post.saveRateByReachPct,
    completionProxyPct: post.completionProxyPct,
    engagementRateByReachPct: post.engagementRateByReachPct,
    reason,
  });
}

/**
 * Post-generation anti-hallucination guard.
 * Verifies every cited igMediaId exists in the input dataset and that no cited
 * integer metric contradicts the verified ground-truth measurement.
 */
export function validateGeminiDraftAgainstDataset(
  draft: RawGeminiReportDraft,
  dataset: AnalyticsReportDataset,
): {
  topPosts: CitedPostInsight[];
  underperformingPosts: CitedPostInsight[];
  grounding: GroundingVerification;
} {
  const byId = new Map(dataset.posts.map((p) => [p.igMediaId, p]));
  const violations: string[] = [];
  const checkedPostIds: string[] = [];

  const checkList = (
    items: RawGeminiCitedPost[] | undefined,
    section: 'topPosts' | 'underperformingPosts',
  ): CitedPostInsight[] => {
    const validated: CitedPostInsight[] = [];
    for (const item of items ?? []) {
      const id = String(item.igMediaId ?? '').trim();
      const real = byId.get(id);
      if (!real) {
        violations.push(`${section}: igMediaId inexistente "${id}"`);
        continue;
      }
      checkedPostIds.push(id);

      const checkInt = (field: 'views' | 'reach' | 'saved' | 'shares' | 'comments') => {
        const cited = item[field];
        const actual = real[field];
        if (typeof cited === 'number' && actual !== null && cited !== actual) {
          violations.push(
            `${section}[${id}].${field} citado=${cited} contradice dato real=${actual}`,
          );
        }
      };
      checkInt('views');
      checkInt('reach');
      checkInt('saved');
      checkInt('shares');
      checkInt('comments');

      validated.push(
        toCitedPost(real, item.reason?.trim() || 'Respaldado por métricas del período.'),
      );
    }
    return validated;
  };

  const topPosts = checkList(draft.topPosts, 'topPosts');
  const underperformingPosts = checkList(draft.underperformingPosts, 'underperformingPosts');

  return {
    topPosts,
    underperformingPosts,
    grounding: {
      verified: violations.length === 0,
      checkedPostIds: Array.from(new Set(checkedPostIds)),
      violations,
    },
  };
}

export function buildGeminiAnalyticsPrompt(dataset: AnalyticsReportDataset): string {
  const compactDataset = {
    periodType: dataset.periodType,
    periodLabel: dataset.periodLabel,
    periodStart: dataset.periodStart,
    periodEnd: dataset.periodEnd,
    totals: dataset.totals,
    byCategory: dataset.byCategory,
    byDuration: dataset.byDuration,
    byFormat: dataset.byFormat,
    timingSampleSufficient: dataset.timingSampleSufficient,
    timingSlots: dataset.timingSlots,
    similarComparisons: dataset.similarComparisons,
    periodComparison: dataset.periodComparison ?? null,
    metricLimitations: dataset.metricLimitations,
    posts: dataset.posts.map((p) => ({
      igMediaId: p.igMediaId,
      topicTitle: p.topicTitle,
      category: p.category,
      categoryLabel: p.categoryLabel,
      durationSec: p.durationSec,
      publishedDayRd: p.publishedDayRd,
      publishedHourRd: p.publishedHourRd,
      views: p.views,
      reach: p.reach,
      likes: p.likes,
      comments: p.comments,
      shares: p.shares,
      saved: p.saved,
      saveRateByReachPct: p.saveRateByReachPct,
      shareRateByReachPct: p.shareRateByReachPct,
      commentRateByReachPct: p.commentRateByReachPct,
      completionProxyPct: p.completionProxyPct,
      skipRatePct: p.skipRatePct,
      replayRatio: p.replayRatio,
      qualityScore: p.qualityScore,
    })),
  };

  return [
    'Eres un analista senior de estrategia educativa en Instagram para FotoAprendizaje (@fotoaprendizaje, República Dominicana).',
    'Tu tarea es generar un informe claro, accionable y 100 % honesto basado EXCLUSIVAMENTE en el JSON de datos verificados que aparece abajo.',
    'REGLAS ESTRICTAS ANTI-ALUCINACIÓN:',
    '1. NUNCA inventes estadísticas, porcentajes, IDs de publicaciones ni tendencias que no estén en el JSON.',
    '2. NO confundas reproducciones (views) con éxito real: evalúa alcance único, tasa de guardados (valor educativo), compartidos, comentarios y retención aproximada.',
    '3. Si timingSampleSufficient es false, NO afirmes qué día u hora funciona mejor; indica explícitamente que aún no hay muestra suficiente.',
    '4. Si periodComparison.hasComparableData es false, NO inventes porcentajes de crecimiento frente al período anterior.',
    '5. En topPosts y underperformingPosts cita exactamente el igMediaId y los números reales del JSON.',
    '6. Completa las 7 secciones obligatorias en español natural y profesional para FotoAprendizaje.',
    'DATOS VERIFICADOS:',
    JSON.stringify(compactDataset),
  ].join('\n');
}

function buildLocalProposals(dataset: AnalyticsReportDataset): ReportContentProposal[] {
  const existingTitles = new Set(dataset.posts.map((p) => p.topicTitle.toLowerCase()));
  const existingCats = new Set(dataset.posts.map((p) => p.category).filter(Boolean));
  const bestCat = dataset.byCategory[0];

  const catalog: ReportContentProposal[] = [
    {
      title: 'Separación de frecuencias vs. Dodge & Burn: cuándo usar cada técnica en retratos',
      category: 'photoshop-y-retoque',
      rationale:
        bestCat?.category === 'photoshop-y-retoque'
          ? `Profundiza en la categoría líder actual (${bestCat.label}, tasa de guardados ${bestCat.avgSaveRatePct ?? 0}%) sin repetir el tutorial básico.`
          : 'Alta intención de guardado en tutoriales prácticos paso a paso de edición en Photoshop.',
      targetDurationSec: 45,
      hookIdea: '¿Cuándo conviene usar Separación de Frecuencias y cuándo Dodge & Burn?',
    },
    {
      title: '3 errores de luz natural que arruinan tus retratos junto a una ventana',
      category: 'iluminacion-y-composicion',
      rationale:
        'Los tutoriales prácticos con antes/después visual suelen maximizar guardados y retención en los primeros 3 segundos.',
      targetDurationSec: 38,
      hookIdea: 'Si tus retratos con ventana salen planos, revisa este ángulo en 10 segundos.',
    },
    {
      title: 'Cómo cotizar una sesión de fotografía escolar sin regalar tu trabajo',
      category: 'negocio-y-emprendimiento',
      rationale:
        'Conecta el interés de fotografía escolar con preguntas frecuentes sobre rentabilidad y precios.',
      targetDurationSec: 48,
      hookIdea: 'El error al poner precios en fotografía escolar que hace perder dinero a muchos fotógrafos.',
    },
    {
      title: 'Cómo lograr fondo desenfocado real usando solo la cámara de tu teléfono móvil',
      category: 'fotografia-movil',
      rationale:
        'Cubre una categoría aún poco explorada en el período reciente y amplía el alcance hacia principiantes.',
      targetDurationSec: 35,
      hookIdea: 'No necesitas el modo retrato artificial: usa esta distancia física con tu celular.',
    },
    {
      title: 'Regla de los tercios vs. simetría central: guía visual para elegir en 3 segundos',
      category: 'consejos-principiantes',
      rationale:
        'Contenido educativo directo que invita a guardar el Reel como referencia rápida antes de salir a fotografiar.',
      targetDurationSec: 40,
      hookIdea: 'Deja de centrar todo por costumbre: así eliges el encuadre correcto.',
    },
  ];

  // Prioritize uncovered categories + best-performing category without duplicating recent titles
  const filtered = catalog.filter((c) => !existingTitles.has(c.title.toLowerCase()));
  filtered.sort((a, b) => {
    const aNewCat = !existingCats.has(a.category) ? 1 : 0;
    const bNewCat = !existingCats.has(b.category) ? 1 : 0;
    return bNewCat - aNewCat;
  });

  // Guarantee valid IntelligenceCategory enum entries
  return filtered.slice(0, 3).map((p) => ({
    ...p,
    category: INTELLIGENCE_CATEGORIES.includes(p.category)
      ? p.category
      : 'consejos-principiantes',
  }));
}

/**
 * Deterministic zero-cost statistical report generator ($0, 100% grounded in real stored snapshots).
 */
export function buildLocalStatisticalReport(
  dataset: AnalyticsReportDataset,
  now: Date,
): IntelligenceReport {
  const generatedAt = now.toISOString();
  const reportId = `rep-${dataset.periodType}-${createHash('sha256')
    .update(`${dataset.periodType}:${generatedAt}:${dataset.posts.length}`)
    .digest('hex')
    .slice(0, 10)}`;

  if (dataset.posts.length === 0) {
    return intelligenceReportSchema.parse({
      reportId,
      generatedAt,
      periodType: dataset.periodType,
      periodLabel: dataset.periodLabel,
      periodStart: dataset.periodStart,
      periodEnd: dataset.periodEnd,
      provider: 'local-statistical',
      modelUsed: 'fotoaprendizaje-statistical-v1',
      estimatedCostUsd: 0,
      dataSourceMode: dataset.dataSourceMode,
      postsAnalyzed: 0,
      snapshotsAnalyzed: 0,
      performanceSummary:
        'Todavía no existen publicaciones sincronizadas con métricas en este período. Ejecuta una sincronización de estadísticas antes de generar el informe.',
      metricLimitations: dataset.metricLimitations,
      topPosts: [],
      underperformingPosts: [],
      detectedPatterns: ['Sin datos suficientes en el período seleccionado para detectar patrones.'],
      possibleCauses: ['No se han capturado snapshots históricos en data/stage5/snapshots.jsonl.'],
      concreteRecommendations: [
        'Ejecutar al menos una sincronización de estadísticas y esperar 24–72 h tras publicar nuevos Reels para comparar evolución real.',
      ],
      newContentProposals: buildLocalProposals(dataset),
      periodComparison: dataset.periodComparison,
      grounding: { verified: true, checkedPostIds: [], violations: [] },
    });
  }

  const sortedByQuality = [...dataset.posts].sort((a, b) => b.qualityScore - a.qualityScore);
  const topPosts = sortedByQuality.slice(0, Math.min(2, sortedByQuality.length)).map((p) =>
    toCitedPost(
      p,
      `Destaca por índice compuesto de valor (${p.qualityScore}): ${p.reach ?? 0} de alcance único, ${p.saveRateByReachPct ?? 0}% guardados/alcance, ${p.comments} comentarios y ${p.completionProxyPct ?? 0}% retención aproximada.`,
    ),
  );

  const bottomCandidate = sortedByQuality.length > 2 ? sortedByQuality.at(-1)! : null;
  const underperformingPosts = bottomCandidate
    ? [
        toCitedPost(
          bottomCandidate,
          `Menor rendimiento relativo del período (índice ${bottomCandidate.qualityScore}): ${bottomCandidate.saveRateByReachPct ?? 0}% guardados/alcance, ${bottomCandidate.shareRateByReachPct ?? 0}% compartidos/alcance y ${bottomCandidate.completionProxyPct ?? 0}% retención aproximada.`,
        ),
      ]
    : [];

  const { totals, leaders } = dataset;
  const summaryParts = [
    `Se analizaron ${dataset.posts.length} publicaciones (${dataset.totalSnapshotsInPeriod} mediciones históricas) en ${dataset.periodLabel}.`,
    `El alcance único acumulado fue de ${totals.reach.toLocaleString('es-DO')} cuentas y ${totals.views.toLocaleString('es-DO')} reproducciones (relación de repetición promedio: ${totals.avgReplayRatio ?? 'N/D'}x), generando ${totals.interactions.toLocaleString('es-DO')} interacciones (${totals.saved} guardados, ${totals.shares} compartidos, ${totals.comments} comentarios y ${totals.likes} me gusta).`,
    `El engagement promedio sobre alcance fue de ${totals.avgEngagementByReachPct ?? 0}% y la tasa promedio de guardados alcanzó ${totals.avgSaveRatePct ?? 0}%.`,
  ];
  if (dataset.periodComparison) {
    summaryParts.push(dataset.periodComparison.summaryNote);
  }

  const detectedPatterns: string[] = [];
  if (leaders.byReach) {
    detectedPatterns.push(
      `Mayor alcance único: "${leaders.byReach.topicTitle}" (${leaders.byReach.reach ?? 0} cuentas alcanzadas, ${leaders.byReach.views ?? 0} vistas).`,
    );
  }
  if (leaders.bySaveRate) {
    detectedPatterns.push(
      `Mayor valor educativo (guardados/alcance): "${leaders.bySaveRate.topicTitle}" con ${leaders.bySaveRate.saveRateByReachPct ?? 0}% (${leaders.bySaveRate.saved ?? 0} guardados).`,
    );
  }
  if (leaders.byComments) {
    detectedPatterns.push(
      `Mayor conversación generada: "${leaders.byComments.topicTitle}" con ${leaders.byComments.comments} comentarios (${leaders.byComments.commentRateByReachPct ?? 0}% sobre alcance).`,
    );
  }
  if (leaders.byShares) {
    detectedPatterns.push(
      `Contenido más compartido: "${leaders.byShares.topicTitle}" con ${leaders.byShares.shares ?? 0} compartidos.`,
    );
  }
  if (leaders.byCompletion) {
    detectedPatterns.push(
      `Mejor retención aproximada: "${leaders.byCompletion.topicTitle}" con ${leaders.byCompletion.completionProxyPct ?? 0}% de duración vista en promedio (skip 3s: ${leaders.byCompletion.skipRatePct ?? 'N/D'}%).`,
    );
  }
  if (dataset.byDuration.length > 0) {
    const durSummary = dataset.byDuration
      .map(
        (d) =>
          `${d.bucket}: ${d.postCount} Reel(s), alcance prom. ${d.avgReach}, retención aprox. ${d.avgCompletionPct ?? 'N/D'}%`,
      )
      .join(' | ');
    detectedPatterns.push(`Rendimiento por duración: ${durSummary}.`);
  }
  if (dataset.timingSampleSufficient && dataset.timingSlots.length > 0) {
    const bestSlot = dataset.timingSlots[0]!;
    detectedPatterns.push(
      `Franja horaria con mejor alcance observado (RD UTC-4): ${bestSlot.dayLabel} ${bestSlot.hourWindow} (${bestSlot.avgReach} alcance promedio en ${bestSlot.postCount} publicación/es).`,
    );
  } else {
    detectedPatterns.push(
      'Horarios y días: aún no existen suficientes publicaciones distribuidas en múltiples franjas para determinar un horario ganador estadísticamente sólido.',
    );
  }
  for (const pair of dataset.similarComparisons.slice(0, 2)) {
    detectedPatterns.push(`Comparativa entre contenidos similares (${pair.sharedBasis}): ${pair.summary}`);
  }

  const possibleCauses: string[] = [];
  if (leaders.bySaveRate && bottomCandidate && leaders.bySaveRate.igMediaId !== bottomCandidate.igMediaId) {
    possibleCauses.push(
      `"${leaders.bySaveRate.topicTitle}" consiguió mayor tasa de guardados (${leaders.bySaveRate.saveRateByReachPct ?? 0}% vs ${bottomCandidate.saveRateByReachPct ?? 0}%), lo que suele corresponder a pasos técnicos concretos aplicables de inmediato.`,
    );
  }
  if (leaders.byComments) {
    possibleCauses.push(
      `La presencia de una llamada a la acción directa en comentarios (como palabra clave o pregunta específica) favorece la tasa de conversación observada en "${leaders.byComments.topicTitle}" (${leaders.byComments.comments} comentarios).`,
    );
  }
  if (leaders.byCompletion && leaders.byCompletion.durationSec) {
    possibleCauses.push(
      `Los videos con ritmo compacto y ejemplo visual temprano tienden a sostener una mayor retención aproximada (${leaders.byCompletion.completionProxyPct ?? 0}% en ${Math.round(leaders.byCompletion.durationSec)}s).`,
    );
  }
  if (possibleCauses.length === 0) {
    possibleCauses.push(
      'Con un conjunto pequeño de publicaciones, las variaciones pueden deberse tanto al gancho inicial de los primeros 3 segundos como al interés específico del tema.',
    );
  }

  const bestDuration = [...dataset.byDuration].sort(
    (a, b) => (b.avgCompletionPct ?? 0) - (a.avgCompletionPct ?? 0),
  )[0];
  const concreteRecommendations: string[] = [
    `Priorizar la métrica de guardados/alcance (actual: ${totals.avgSaveRatePct ?? 0}%) y compartidos sobre las vistas brutas al decidir qué serie educativa continuar.`,
    bestDuration
      ? `Mantener la mayoría de próximos Reels educativos dentro del rango de duración ${bestDuration.bucket}, donde se registró mejor retención aproximada (${bestDuration.avgCompletionPct ?? 'N/D'}%).`
      : 'Probar duraciones entre 35 y 48 segundos con estructura gancho (3 s) + 3 pasos claros + CTA concreto.',
    'Incluir una pregunta concreta o palabra clave accionable en los últimos 5 segundos y en el copy para replicar el nivel de comentarios de las piezas líderes.',
    'Capturar al menos 3 mediciones periódicas por cada Reel nuevo (6 h, 24 h y 72 h) antes de sacar conclusiones definitivas debido a la latencia de 48 h de Meta.',
  ];

  const checkedPostIds = Array.from(
    new Set([...topPosts, ...underperformingPosts].map((p) => p.igMediaId)),
  );

  return intelligenceReportSchema.parse({
    reportId,
    generatedAt,
    periodType: dataset.periodType,
    periodLabel: dataset.periodLabel,
    periodStart: dataset.periodStart,
    periodEnd: dataset.periodEnd,
    provider: 'local-statistical',
    modelUsed: 'fotoaprendizaje-statistical-v1',
    estimatedCostUsd: 0,
    dataSourceMode: dataset.dataSourceMode,
    postsAnalyzed: dataset.posts.length,
    snapshotsAnalyzed: dataset.totalSnapshotsInPeriod,
    performanceSummary: summaryParts.join(' '),
    metricLimitations: dataset.metricLimitations,
    topPosts,
    underperformingPosts,
    detectedPatterns,
    possibleCauses,
    concreteRecommendations,
    newContentProposals: buildLocalProposals(dataset),
    periodComparison: dataset.periodComparison,
    grounding: {
      verified: true,
      checkedPostIds,
      violations: [],
    },
  });
}

/**
 * Stage 5D Intelligent Analytics Engine powered by Gemini (@google/genai)
 * with strict anti-hallucination grounding verification and zero-cost local fallback.
 */
export class GeminiAnalyticsInterpreter {
  private readonly store: IntelligenceStore;
  private readonly reportStore: IntelligenceReportStore;
  private readonly apiKey?: string;
  private readonly model: string;
  private readonly allowGeminiExternal: boolean;
  private readonly clientFactory: (apiKey: string) => GeminiAnalyticsClient;
  private readonly nowFn: () => Date;

  constructor(options: AnalyticsInterpreterOptions = {}) {
    this.store = options.store ?? new IntelligenceStore();
    this.reportStore = options.reportStore ?? new IntelligenceReportStore(this.store.baseDir);
    this.apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
    this.model = options.model ?? process.env.GOOGLE_AI_ANALYTICS_MODEL ?? 'gemini-2.5-flash';
    this.allowGeminiExternal =
      options.allowGeminiExternal ??
      (process.env.ENABLE_STAGE5_GEMINI === 'true' ||
        (process.env.MOTION_AI_MODE === 'google' && process.env.MOTION_AI_ALLOW_PAID_APIS === 'true'));
    this.clientFactory =
      options.clientFactory ??
      ((key: string) => new GoogleGenAI({ apiKey: key }) as unknown as GeminiAnalyticsClient);
    this.nowFn = options.nowFn ?? (() => new Date());
  }

  public async generateReport(params: GenerateReportParams): Promise<IntelligenceReport> {
    const now = this.nowFn();
    const [mediaIndex, snapshots, accountHistory] = await Promise.all([
      this.store.loadMediaIndex(),
      this.store.loadSnapshots(),
      this.store.loadAccountHistory(),
    ]);

    const dataset = buildAnalyticsReportDataset({
      mediaItems: mediaIndex.items,
      snapshots,
      accountHistory,
      periodType: params.periodType,
      windowDays: params.windowDays,
      now,
    });

    const requested = params.provider ?? 'auto';
    const shouldUseGemini =
      requested === 'gemini' ||
      (requested === 'auto' && Boolean(this.apiKey) && this.allowGeminiExternal);

    let finalReport: IntelligenceReport;

    if (!shouldUseGemini || dataset.posts.length === 0) {
      finalReport = buildLocalStatisticalReport(dataset, now);
    } else {
      if (!this.apiKey || !this.apiKey.trim()) {
        throw new Error(
          'GEMINI_API_KEY no está configurada. Usa el motor local ($0) o configura tu clave gratuita de Google AI Studio cuando autorices Gemini.',
        );
      }

      const client = this.clientFactory(this.apiKey.trim());
      const prompt = buildGeminiAnalyticsPrompt(dataset);
      const response = await client.models.generateContent({
        model: this.model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseJsonSchema: GEMINI_ANALYTICS_REPORT_JSON_SCHEMA,
          temperature: 0.25,
        },
      });

      if (!response.text) {
        throw new Error('Gemini devolvió una respuesta vacía al generar el informe analítico.');
      }

      const draft = JSON.parse(response.text) as RawGeminiReportDraft;
      const grounded = validateGeminiDraftAgainstDataset(draft, dataset);

      if (!grounded.grounding.verified) {
        await this.store.appendAudit('report.grounding_violation_blocked', 'error', {
          model: this.model,
          violations: grounded.grounding.violations,
        });
        throw new GroundingViolationError(grounded.grounding.violations);
      }

      const generatedAt = now.toISOString();
      const reportId = `rep-${params.periodType}-${createHash('sha256')
        .update(`gemini:${params.periodType}:${generatedAt}`)
        .digest('hex')
        .slice(0, 10)}`;

      const proposals: ReportContentProposal[] = (draft.newContentProposals ?? [])
        .filter((p) => p.title && p.rationale && p.hookIdea)
        .map((p) => ({
          title: p.title!.trim(),
          category: INTELLIGENCE_CATEGORIES.includes(p.category as IntelligenceCategory)
            ? (p.category as IntelligenceCategory)
            : 'consejos-principiantes',
          rationale: p.rationale!.trim(),
          targetDurationSec: Math.min(90, Math.max(15, Number(p.targetDurationSec ?? 40))),
          hookIdea: p.hookIdea!.trim(),
        }));

      finalReport = intelligenceReportSchema.parse({
        reportId,
        generatedAt,
        periodType: dataset.periodType,
        periodLabel: dataset.periodLabel,
        periodStart: dataset.periodStart,
        periodEnd: dataset.periodEnd,
        provider: 'google-gemini',
        modelUsed: this.model,
        estimatedCostUsd: 0,
        dataSourceMode: dataset.dataSourceMode,
        postsAnalyzed: dataset.posts.length,
        snapshotsAnalyzed: dataset.totalSnapshotsInPeriod,
        performanceSummary: draft.performanceSummary?.trim() || 'Resumen generado sobre datos verificados.',
        metricLimitations:
          Array.isArray(draft.metricLimitations) && draft.metricLimitations.length > 0
            ? draft.metricLimitations
            : dataset.metricLimitations,
        topPosts: grounded.topPosts,
        underperformingPosts: grounded.underperformingPosts,
        detectedPatterns:
          Array.isArray(draft.detectedPatterns) && draft.detectedPatterns.length > 0
            ? draft.detectedPatterns
            : ['Sin patrones concluyentes adicionales en el período.'],
        possibleCauses:
          Array.isArray(draft.possibleCauses) && draft.possibleCauses.length > 0
            ? draft.possibleCauses
            : ['Variaciones atribuidas al gancho inicial y relevancia temática del período.'],
        concreteRecommendations:
          Array.isArray(draft.concreteRecommendations) && draft.concreteRecommendations.length > 0
            ? draft.concreteRecommendations
            : ['Mantener seguimiento histórico de guardados y retención aproximada.'],
        newContentProposals:
          proposals.length > 0 ? proposals : buildLocalProposals(dataset),
        periodComparison: dataset.periodComparison,
        grounding: grounded.grounding,
      });
    }

    const saved = await this.reportStore.saveReport(finalReport);
    await this.store.appendAudit('report.generated', 'info', {
      reportId: saved.reportId,
      periodType: saved.periodType,
      provider: saved.provider,
      modelUsed: saved.modelUsed,
      postsAnalyzed: saved.postsAnalyzed,
      groundingVerified: saved.grounding.verified,
    });
    return saved;
  }

  public async listReports(limit = 20): Promise<IntelligenceReport[]> {
    return this.reportStore.listReports(limit);
  }
}

export function formatCategoryName(cat: IntelligenceCategory): string {
  return INTELLIGENCE_CATEGORY_LABELS[cat];
}

export function formatSafeError(err: unknown): string {
  return sanitizeSecrets(err instanceof Error ? err.message : String(err));
}

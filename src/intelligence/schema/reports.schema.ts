import { z } from 'zod';
import { intelligenceCategorySchema } from './config.schema';

export const reportPeriodTypeSchema = z.enum(['weekly', 'monthly', 'comparative']);
export type ReportPeriodType = z.infer<typeof reportPeriodTypeSchema>;

export const reportProviderSchema = z.enum(['google-gemini', 'local-statistical']);
export type ReportProvider = z.infer<typeof reportProviderSchema>;

export const citedPostInsightSchema = z.object({
  igMediaId: z.string().min(1),
  topicTitle: z.string().min(1),
  category: z.string().default('Sin clasificar'),
  views: z.number().int().min(0).nullable(),
  reach: z.number().int().min(0).nullable(),
  likes: z.number().int().min(0),
  comments: z.number().int().min(0),
  shares: z.number().int().min(0).nullable(),
  saved: z.number().int().min(0).nullable(),
  saveRateByReachPct: z.number().nullable().default(null),
  completionProxyPct: z.number().nullable().default(null),
  engagementRateByReachPct: z.number().nullable().default(null),
  reason: z.string().min(1),
});

export type CitedPostInsight = z.infer<typeof citedPostInsightSchema>;

export const reportContentProposalSchema = z.object({
  title: z.string().min(1),
  category: intelligenceCategorySchema,
  rationale: z.string().min(1),
  targetDurationSec: z.number().int().min(15).max(90).default(40),
  hookIdea: z.string().min(1),
});

export type ReportContentProposal = z.infer<typeof reportContentProposalSchema>;

export const periodComparisonSchema = z.object({
  previousPeriodStart: z.string(),
  previousPeriodEnd: z.string(),
  previousPostCount: z.number().int().min(0),
  hasComparableData: z.boolean(),
  reachChangePct: z.number().nullable().default(null),
  viewsChangePct: z.number().nullable().default(null),
  interactionsChangePct: z.number().nullable().default(null),
  avgSaveRateChangePts: z.number().nullable().default(null),
  summaryNote: z.string().min(1),
});

export type PeriodComparison = z.infer<typeof periodComparisonSchema>;

export const groundingVerificationSchema = z.object({
  verified: z.boolean(),
  checkedPostIds: z.array(z.string()).default([]),
  violations: z.array(z.string()).default([]),
});

export type GroundingVerification = z.infer<typeof groundingVerificationSchema>;

/**
 * Full structured Stage 5D Intelligence Report with the 7 mandatory sections
 * plus explicit metric limitation disclaimers and anti-hallucination verification.
 */
export const intelligenceReportSchema = z.object({
  reportId: z.string().min(1),
  version: z.literal('5.0.0').default('5.0.0'),
  generatedAt: z.string().min(1),
  periodType: reportPeriodTypeSchema,
  periodLabel: z.string().min(1),
  periodStart: z.string().min(1),
  periodEnd: z.string().min(1),
  provider: reportProviderSchema,
  modelUsed: z.string().min(1),
  estimatedCostUsd: z.number().min(0).default(0),
  dataSourceMode: z.enum(['mock', 'meta-direct', 'make-bridge']).default('mock'),
  postsAnalyzed: z.number().int().min(0),
  snapshotsAnalyzed: z.number().int().min(0),
  /** Section 1: Resumen del rendimiento */
  performanceSummary: z.string().min(1),
  /** Explicit multi-indicator disclaimer (views != success) & API limitations */
  metricLimitations: z.array(z.string().min(1)).min(1),
  /** Section 2: Publicaciones destacadas */
  topPosts: z.array(citedPostInsightSchema),
  /** Section 3: Publicaciones con bajo rendimiento */
  underperformingPosts: z.array(citedPostInsightSchema),
  /** Section 4: Patrones detectados (tema, duración, formato, horarios si hay datos, similares) */
  detectedPatterns: z.array(z.string().min(1)).min(1),
  /** Section 5: Explicación de posibles causas */
  possibleCauses: z.array(z.string().min(1)).min(1),
  /** Section 6: Recomendaciones concretas */
  concreteRecommendations: z.array(z.string().min(1)).min(1),
  /** Section 7: Propuestas de nuevos contenidos */
  newContentProposals: z.array(reportContentProposalSchema).min(1),
  /** Optional period-over-period delta for comparative reports */
  periodComparison: periodComparisonSchema.optional(),
  /** Post-generation verification proving zero fabricated IDs or metrics */
  grounding: groundingVerificationSchema,
});

export type IntelligenceReport = z.infer<typeof intelligenceReportSchema>;

export const reportIndexEntrySchema = z.object({
  reportId: z.string().min(1),
  generatedAt: z.string().min(1),
  periodType: reportPeriodTypeSchema,
  periodLabel: z.string().min(1),
  provider: reportProviderSchema,
  modelUsed: z.string().min(1),
  postsAnalyzed: z.number().int().min(0),
  groundingVerified: z.boolean(),
});

export type ReportIndexEntry = z.infer<typeof reportIndexEntrySchema>;

export const reportIndexFileSchema = z.object({
  version: z.literal('5.0.0').default('5.0.0'),
  updatedAt: z.string(),
  entries: z.array(reportIndexEntrySchema).default([]),
});

export type ReportIndexFile = z.infer<typeof reportIndexFileSchema>;

/**
 * JSON Schema passed to @google/genai Structured Outputs so Gemini returns
 * strict, machine-verifiable JSON with the 7 mandatory sections.
 */
export const GEMINI_ANALYTICS_REPORT_JSON_SCHEMA = {
  type: 'object',
  required: [
    'performanceSummary',
    'metricLimitations',
    'topPosts',
    'underperformingPosts',
    'detectedPatterns',
    'possibleCauses',
    'concreteRecommendations',
    'newContentProposals',
  ],
  properties: {
    performanceSummary: { type: 'string' },
    metricLimitations: { type: 'array', items: { type: 'string' } },
    topPosts: {
      type: 'array',
      items: {
        type: 'object',
        required: ['igMediaId', 'topicTitle', 'reason'],
        properties: {
          igMediaId: { type: 'string' },
          topicTitle: { type: 'string' },
          reason: { type: 'string' },
          views: { type: ['integer', 'null'] },
          reach: { type: ['integer', 'null'] },
          saved: { type: ['integer', 'null'] },
          shares: { type: ['integer', 'null'] },
          comments: { type: 'integer' },
        },
      },
    },
    underperformingPosts: {
      type: 'array',
      items: {
        type: 'object',
        required: ['igMediaId', 'topicTitle', 'reason'],
        properties: {
          igMediaId: { type: 'string' },
          topicTitle: { type: 'string' },
          reason: { type: 'string' },
          views: { type: ['integer', 'null'] },
          reach: { type: ['integer', 'null'] },
          saved: { type: ['integer', 'null'] },
          shares: { type: ['integer', 'null'] },
          comments: { type: 'integer' },
        },
      },
    },
    detectedPatterns: { type: 'array', items: { type: 'string' } },
    possibleCauses: { type: 'array', items: { type: 'string' } },
    concreteRecommendations: { type: 'array', items: { type: 'string' } },
    newContentProposals: {
      type: 'array',
      items: {
        type: 'object',
        required: ['title', 'category', 'rationale', 'targetDurationSec', 'hookIdea'],
        properties: {
          title: { type: 'string' },
          category: {
            type: 'string',
            enum: [
              'fotografia-y-camara',
              'fotografia-escolar',
              'photoshop-y-retoque',
              'iluminacion-y-composicion',
              'fotografia-movil',
              'cultura-fotografica',
              'consejos-principiantes',
              'negocio-y-emprendimiento',
            ],
          },
          rationale: { type: 'string' },
          targetDurationSec: { type: 'integer' },
          hookIdea: { type: 'string' },
        },
      },
    },
  },
} as const;

import { z } from 'zod';
import { intelligenceCategorySchema } from './config.schema';

export const editorialObjectiveSchema = z.enum(['educativo', 'comercial', 'hibrido']);
export type EditorialObjective = z.infer<typeof editorialObjectiveSchema>;

export const recommendationStatusSchema = z.enum(['pending', 'accepted', 'dismissed']);
export type RecommendationStatus = z.infer<typeof recommendationStatusSchema>;

export const repetitionAlertSchema = z.object({
  kind: z.enum(['similar-topic', 'category-saturation']),
  category: intelligenceCategorySchema.optional(),
  message: z.string().min(1),
  relatedTitles: z.array(z.string()).default([]),
  similarityScore: z.number().min(0).max(1).optional(),
});

export type RepetitionAlert = z.infer<typeof repetitionAlertSchema>;

export const categoryCoverageStatSchema = z.object({
  category: intelligenceCategorySchema,
  label: z.string().min(1),
  publishedCount: z.number().int().min(0),
  avgReach: z.number().min(0).nullable().default(null),
  avgSaveRatePct: z.number().min(0).nullable().default(null),
  status: z.enum(['lider', 'equilibrada', 'subrepresentada', 'sin-cobertura']),
});

export type CategoryCoverageStat = z.infer<typeof categoryCoverageStatSchema>;

export const contentRecommendationSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: intelligenceCategorySchema,
  categoryLabel: z.string().min(1),
  objective: editorialObjectiveSchema,
  priorityScore: z.number().min(0).max(100),
  targetDurationSec: z.number().int().min(15).max(90),
  suggestedFormat: z.string().min(1),
  hookIdea: z.string().min(1),
  keyPoints: z.array(z.string().min(1)).min(2).max(5),
  ctaIdea: z.string().min(1),
  rationale: z.string().min(1),
  dataSignals: z.array(z.string().min(1)).min(1),
  matchedAudienceQuestions: z.array(z.string()).default([]),
  maxSimilarityToRecent: z.number().min(0).max(1),
  status: recommendationStatusSchema.default('pending'),
  reviewerNote: z.string().optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export type ContentRecommendation = z.infer<typeof contentRecommendationSchema>;

export const recommendationsFileSchema = z.object({
  version: z.literal('5.0.0').default('5.0.0'),
  generatedAt: z.string(),
  updatedAt: z.string(),
  /** Hard architectural note: Stage 5 recommendations never auto-modify Stage 4 queue */
  autoApplyToStage4: z.literal(false).default(false),
  categoryCoverage: z.array(categoryCoverageStatSchema).default([]),
  repetitionAlerts: z.array(repetitionAlertSchema).default([]),
  excludedDuplicatesCount: z.number().int().min(0).default(0),
  audienceQuestionsAnalyzed: z.array(z.string()).default([]),
  items: z.array(contentRecommendationSchema).default([]),
});

export type RecommendationsFile = z.infer<typeof recommendationsFileSchema>;

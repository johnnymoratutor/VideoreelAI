import { z } from 'zod';
import { instagramAdapterModeSchema } from './config.schema';

/**
 * Exact 9 mandatory comment categories A-I defined for FotoAprendizaje AI Stage 5F.
 */
export const COMMENT_CATEGORIES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] as const;
export const commentCategorySchema = z.enum(COMMENT_CATEGORIES);
export type CommentCategory = z.infer<typeof commentCategorySchema>;

export const COMMENT_CATEGORY_META: Record<
  CommentCategory,
  {
    code: CommentCategory;
    label: string;
    alwaysRequiresHuman: boolean;
    autoReplyEligible: boolean;
    riskLevel: 'bajo' | 'medio' | 'alto';
  }
> = {
  A: {
    code: 'A',
    label: 'Preguntas sobre fotografía',
    alwaysRequiresHuman: false,
    autoReplyEligible: true,
    riskLevel: 'bajo',
  },
  B: {
    code: 'B',
    label: 'Preguntas sobre cámaras y equipos',
    alwaysRequiresHuman: false,
    autoReplyEligible: true,
    riskLevel: 'bajo',
  },
  C: {
    code: 'C',
    label: 'Preguntas sobre Photoshop y edición',
    alwaysRequiresHuman: false,
    autoReplyEligible: true,
    riskLevel: 'bajo',
  },
  D: {
    code: 'D',
    label: 'Preguntas sobre cursos y servicios de FotoAprendizaje',
    alwaysRequiresHuman: false,
    autoReplyEligible: false,
    riskLevel: 'medio',
  },
  E: {
    code: 'E',
    label: 'Comentarios positivos y felicitaciones',
    alwaysRequiresHuman: false,
    autoReplyEligible: true,
    riskLevel: 'bajo',
  },
  F: {
    code: 'F',
    label: 'Consultas comerciales',
    alwaysRequiresHuman: true,
    autoReplyEligible: false,
    riskLevel: 'medio',
  },
  G: {
    code: 'G',
    label: 'Quejas o reclamos',
    alwaysRequiresHuman: true,
    autoReplyEligible: false,
    riskLevel: 'alto',
  },
  H: {
    code: 'H',
    label: 'Comentarios ofensivos o spam',
    alwaysRequiresHuman: true,
    autoReplyEligible: false,
    riskLevel: 'alto',
  },
  I: {
    code: 'I',
    label: 'Comentarios que necesitan intervención humana',
    alwaysRequiresHuman: true,
    autoReplyEligible: false,
    riskLevel: 'alto',
  },
};

/** Hard-locked categories that can NEVER be auto-replied under any policy */
export const HUMAN_MANDATORY_CATEGORIES: ReadonlySet<CommentCategory> = new Set([
  'F',
  'G',
  'H',
  'I',
]);

export const commentSentimentSchema = z.enum(['positivo', 'neutro', 'negativo', 'riesgo']);
export type CommentSentiment = z.infer<typeof commentSentimentSchema>;

export const commentReplyWorkflowStatusSchema = z.enum([
  'unreviewed',
  'draft_ready',
  'approved',
  'edited',
  'rejected',
  'replied',
  'human_escalated',
  'ignored_spam',
]);
export type CommentReplyWorkflowStatus = z.infer<typeof commentReplyWorkflowStatusSchema>;

export const commentClassificationSchema = z.object({
  category: commentCategorySchema,
  categoryLabel: z.string().min(1),
  intent: z.string().min(1),
  sentiment: commentSentimentSchema,
  confidence: z.number().min(0).max(1),
  requiresHumanAttention: z.boolean(),
  autoReplyEligible: z.boolean(),
  riskLevel: z.enum(['bajo', 'medio', 'alto']),
  reasons: z.array(z.string().min(1)).min(1),
  classifierEngine: z.enum(['local-rules', 'google-gemini']).default('local-rules'),
});

export type CommentClassification = z.infer<typeof commentClassificationSchema>;

export const existingReplySummarySchema = z.object({
  igReplyId: z.string().min(1),
  username: z.string().min(1),
  text: z.string(),
  timestamp: z.string(),
});

export const storedInstagramCommentSchema = z.object({
  igCommentId: z.string().min(1),
  igMediaId: z.string().min(1),
  postTitle: z.string().min(1),
  postCategory: z.string().optional(),
  username: z.string().min(1),
  text: z.string().min(1),
  timestamp: z.string().min(1),
  likeCount: z.number().int().min(0).default(0),
  source: instagramAdapterModeSchema,
  alreadyRepliedByAccount: z.boolean().default(false),
  existingReplies: z.array(existingReplySummarySchema).default([]),
  classification: commentClassificationSchema,
  workflowStatus: commentReplyWorkflowStatusSchema.default('unreviewed'),
  /** Prepared for Stage 5G-5H reply approval & publishing without breaking schema */
  suggestedReply: z.string().optional(),
  approvedReplyText: z.string().optional(),
  publishedReplyId: z.string().optional(),
  repliedAt: z.string().optional(),
  firstSeenAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export type StoredInstagramComment = z.infer<typeof storedInstagramCommentSchema>;

export const commentsStoreFileSchema = z.object({
  version: z.literal('5.0.0').default('5.0.0'),
  updatedAt: z.string(),
  items: z.array(storedInstagramCommentSchema).default([]),
});

export type CommentsStoreFile = z.infer<typeof commentsStoreFileSchema>;

export const commentSyncSummarySchema = z.object({
  startedAt: z.string(),
  finishedAt: z.string(),
  adapterMode: instagramAdapterModeSchema,
  skippedByKillSwitch: z.boolean().default(false),
  mediaScanned: z.number().int().min(0),
  commentsFetched: z.number().int().min(0),
  newCommentsAdded: z.number().int().min(0),
  duplicatesSkipped: z.number().int().min(0),
  flaggedForHumanAttention: z.number().int().min(0),
  apiCallsUsed: z.number().int().min(0),
  errors: z.array(z.string()).default([]),
});

export type CommentSyncSummary = z.infer<typeof commentSyncSummarySchema>;

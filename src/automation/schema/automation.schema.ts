import { z } from 'zod';
import { narrativeToneSchema, visualStyleSchema } from '../../core/schema/storyboard.schema';

export const CONTENT_CATEGORIES = [
  'camaras',
  'fotografia-escolar',
  'retoque',
  'cultura',
  'consejos',
] as const;

export const contentCategorySchema = z.enum(CONTENT_CATEGORIES);
export type ContentCategory = z.infer<typeof contentCategorySchema>;

export const CATEGORY_LABELS: Record<ContentCategory, { code: string; name: string }> = {
  camaras: { code: 'A', name: 'Manejo de cámaras' },
  'fotografia-escolar': { code: 'B', name: 'Fotografía escolar' },
  retoque: { code: 'C', name: 'Retoque fotográfico' },
  cultura: { code: 'D', name: 'Cultura general fotográfica' },
  consejos: { code: 'E', name: 'Consejos y educación fotográfica' },
};

export const editorialSlotSchema = z.object({
  /** 0 = Domingo, 1 = Lunes, ..., 6 = Sábado */
  dayOfWeek: z.number().int().min(0).max(6),
  /** 24h local time in America/Santo_Domingo, e.g. "12:00" or "18:00" */
  timeHHmm: z.string().regex(/^\d{2}:\d{2}$/, 'Formato de hora inválido (usa HH:mm)'),
});

export const publishModeSchema = z.enum(['dry-run', 'live']);
export const metaLoginRouteSchema = z.enum([
  'facebook-business-resumable',
  'instagram-login-url',
  'make-webhook',
]);

export const editorialConfigSchema = z.object({
  timezone: z.literal('America/Santo_Domingo').default('America/Santo_Domingo'),
  utcOffsetHours: z.literal(-4).default(-4),
  videosPerWeek: z.number().int().min(1).max(7).default(3),
  noRepeatWeeks: z.number().int().min(1).max(52).default(8),
  igHandle: z.string().default('@fotoaprendizaje'),
  website: z.string().default('fotoaprendizaje.com'),
  /** Strict safety lock: always dry-run until user explicitly authorizes live Meta publishing */
  publishMode: publishModeSchema.default('dry-run'),
  loginRoute: metaLoginRouteSchema.default('facebook-business-resumable'),
  maxRetries: z.number().int().min(1).max(5).default(3),
  slots: z
    .array(editorialSlotSchema)
    .min(1)
    .max(7)
    .default([
      { dayOfWeek: 1, timeHHmm: '12:00' }, // Lunes 12:00 PM RD
      { dayOfWeek: 3, timeHHmm: '18:00' }, // Miércoles 6:00 PM RD
      { dayOfWeek: 5, timeHHmm: '12:00' }, // Viernes 12:00 PM RD
    ]),
});

export const topicBankEntrySchema = z.object({
  id: z.string().min(1),
  category: contentCategorySchema,
  slug: z.string().min(1),
  title: z.string().min(1),
  hookHeadline: z.string().min(1),
  hookSubheadline: z.string().min(1),
  hookNarration: z.string().min(1),
  visualStyle: visualStyleSchema,
  narrativeTone: narrativeToneSchema,
  targetDurationSec: z.number().min(30).max(60).default(38),
  verifiedFacts: z.array(z.string().min(1)).min(2),
  explainerHeadline: z.string().min(1),
  explainerNarration: z.string().min(1),
  stepsHeadline: z.string().min(1),
  stepsNarration: z.string().min(1),
  steps: z
    .array(
      z.object({
        title: z.string().min(1),
        detail: z.string().min(1),
        icon: z.string().default('check'),
      }),
    )
    .min(3)
    .max(4),
  comparisonHeadline: z.string().min(1),
  comparisonNarration: z.string().min(1),
  comparison: z.object({
    leftLabel: z.string().min(1),
    leftTitle: z.string().min(1),
    leftPoints: z.array(z.string().min(1)).min(2).max(3),
    rightLabel: z.string().min(1),
    rightTitle: z.string().min(1),
    rightPoints: z.array(z.string().min(1)).min(2).max(3),
  }),
  ctaHeadline: z.string().min(1),
  ctaNarration: z.string().min(1),
  practicalTip: z.string().min(1),
  interactionQuestion: z.string().min(1),
  hashtags: z.array(z.string().startsWith('#')).min(4).max(8),
  visualPreset: z
    .enum([
      'aperture',
      'rule-of-thirds',
      'exposure-triangle',
      'golden-hour',
      'ai-spark',
      'ai-workflow',
      'school-session',
      'retouch-layers',
    ])
    .default('exposure-triangle'),
});

export const instagramCopySpecSchema = z.object({
  hookLine: z.string().min(1),
  learningSummary: z.string().min(1),
  practicalTip: z.string().min(1),
  engagementQuestion: z.string().min(1),
  followCta: z.string().min(1),
  hashtags: z.array(z.string().startsWith('#')).min(4).max(8),
  fullCaption: z.string().min(20).max(2200),
  characterCount: z.number().int().min(20).max(2200),
});

export const postStatusSchema = z.enum([
  'draft',
  'ready',
  'scheduled',
  'publishing',
  'published',
  'failed',
  'cancelled',
]);

export const instagramInsightsSnapshotSchema = z.object({
  views: z.number().int().min(0).default(0),
  reach: z.number().int().min(0).default(0),
  likes: z.number().int().min(0).default(0),
  comments: z.number().int().min(0).default(0),
  shares: z.number().int().min(0).default(0),
  saved: z.number().int().min(0).default(0),
  fetchedAt: z.string(),
  source: z.enum(['dry-run-unavailable', 'meta-graph-api']).default('dry-run-unavailable'),
});

export const qualityCheckSummarySchema = z.object({
  passed: z.boolean(),
  ffprobeValid: z.boolean(),
  continuityScore: z.number().min(0).max(100),
  durationSec: z.number().optional(),
  fileSizeMb: z.number().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
  pixFmt: z.string().optional(),
  errors: z.array(z.string()).default([]),
});

export const scheduledPostItemSchema = z.object({
  id: z.string().min(1),
  idempotencyKey: z.string().min(16),
  weekId: z.string().min(1),
  slotIndex: z.number().int().min(0),
  category: contentCategorySchema,
  topicId: z.string().min(1),
  topicTitle: z.string().min(1),
  projectSlug: z.string().min(1),
  storyboardPath: z.string().min(1),
  mp4Path: z.string().optional(),
  scheduledIso: z.string().min(1),
  scheduledLocalLabel: z.string().min(1),
  timezone: z.string().default('America/Santo_Domingo'),
  status: postStatusSchema,
  publishMode: publishModeSchema.default('dry-run'),
  copy: instagramCopySpecSchema,
  qualityCheck: qualityCheckSummarySchema,
  attempts: z.number().int().min(0).default(0),
  lastError: z.string().optional(),
  publishedMediaId: z.string().optional(),
  permalink: z.string().optional(),
  publishedAt: z.string().optional(),
  insights: instagramInsightsSnapshotSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const publicationHistoryEntrySchema = z.object({
  id: z.string().min(1),
  postId: z.string().min(1),
  idempotencyKey: z.string().min(16),
  topicId: z.string().min(1),
  category: contentCategorySchema,
  topicTitle: z.string().min(1),
  projectSlug: z.string().min(1),
  publishMode: publishModeSchema,
  status: z.enum(['published', 'dry-run-simulated', 'failed']),
  mediaId: z.string().optional(),
  permalink: z.string().optional(),
  publishedAt: z.string(),
  error: z.string().optional(),
});

export const editorialQueueFileSchema = z.object({
  version: z.literal('4.0.0').default('4.0.0'),
  updatedAt: z.string(),
  lastCategoryCursor: z.number().int().min(0).default(0),
  items: z.array(scheduledPostItemSchema).default([]),
});

export const publicationHistoryFileSchema = z.object({
  version: z.literal('4.0.0').default('4.0.0'),
  updatedAt: z.string(),
  entries: z.array(publicationHistoryEntrySchema).default([]),
});

export type EditorialSlot = z.infer<typeof editorialSlotSchema>;
export type PublishMode = z.infer<typeof publishModeSchema>;
export type MetaLoginRoute = z.infer<typeof metaLoginRouteSchema>;
export type EditorialConfig = z.infer<typeof editorialConfigSchema>;
export type TopicBankEntry = z.infer<typeof topicBankEntrySchema>;
export type InstagramCopySpec = z.infer<typeof instagramCopySpecSchema>;
export type PostStatus = z.infer<typeof postStatusSchema>;
export type InstagramInsightsSnapshot = z.infer<typeof instagramInsightsSnapshotSchema>;
export type QualityCheckSummary = z.infer<typeof qualityCheckSummarySchema>;
export type ScheduledPostItem = z.infer<typeof scheduledPostItemSchema>;
export type PublicationHistoryEntry = z.infer<typeof publicationHistoryEntrySchema>;
export type EditorialQueueFile = z.infer<typeof editorialQueueFileSchema>;
export type PublicationHistoryFile = z.infer<typeof publicationHistoryFileSchema>;

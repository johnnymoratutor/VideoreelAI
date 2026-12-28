import { z } from 'zod';

export const youtubeAdapterModeSchema = z.enum(['mock', 'youtube-api']);
export type YouTubeAdapterMode = z.infer<typeof youtubeAdapterModeSchema>;

export const youtubePrivacyStatusSchema = z.enum(['private', 'unlisted', 'public']);
export type YouTubePrivacyStatus = z.infer<typeof youtubePrivacyStatusSchema>;

export const youtubeProcessingStatusSchema = z.enum([
  'not_uploaded',
  'uploading',
  'processing',
  'succeeded',
  'failed',
  'terminated',
  'unknown',
]);
export type YouTubeProcessingStatus = z.infer<typeof youtubeProcessingStatusSchema>;

export const youtubeQueueStatusSchema = z.enum([
  'draft',
  'ready',
  'scheduled',
  'uploading',
  'processing',
  'published',
  'failed',
  'cancelled',
]);
export type YouTubeQueueStatus = z.infer<typeof youtubeQueueStatusSchema>;

export const youtubeConfigSchema = z.object({
  version: z.literal('6.0.0').default('6.0.0'),
  channelHandle: z.string().default('@fotoaprendizaje'),
  website: z.string().default('fotoaprendizaje.com'),
  timezone: z.literal('America/Santo_Domingo').default('America/Santo_Domingo'),
  /** Default is always mock ($0, zero network calls) until OAuth 2.0 is configured & authorized */
  adapterMode: youtubeAdapterModeSchema.default('mock'),
  /** Safe default: always private during testing until explicitly changed */
  defaultPrivacyStatus: youtubePrivacyStatusSchema.default('private'),
  /** Hard safety lock: blocks "public" uploads until the admin explicitly enables it after private/unlisted tests */
  allowPublicPublishing: z.boolean().default(false),
  /** Emergency stop switch for YouTube only (never affects Stage 4 Instagram or Stage 5 Analytics) */
  killSwitch: z.boolean().default(false),
  /** YouTube category "27" = Education */
  defaultCategoryId: z.string().default('27'),
  defaultLanguage: z.string().default('es'),
  maxRetries: z.number().int().min(0).max(5).default(3),
  /** Conservative daily upload safety cap well below YouTube's 100/day free bucket */
  maxUploadsPerDay: z.number().int().min(1).max(100).default(10),
  updatedAt: z.string().optional(),
});
export type YouTubeConfig = z.infer<typeof youtubeConfigSchema>;

export const youtubeShortsEligibilitySchema = z.object({
  isEligibleShort: z.boolean(),
  formatClassification: z.enum(['short', 'standard_video', 'invalid']),
  width: z.number().int().min(0),
  height: z.number().int().min(0),
  aspectRatio: z.string(),
  durationSec: z.number().min(0),
  fileSizeMb: z.number().min(0),
  videoCodec: z.string(),
  audioCodec: z.string(),
  pixFmt: z.string(),
  reasons: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
});
export type YouTubeShortsEligibility = z.infer<typeof youtubeShortsEligibilitySchema>;

export const youtubeMetadataSpecSchema = z.object({
  title: z
    .string()
    .min(3)
    .max(100)
    .refine((v) => !/[<>]/.test(v), 'El título de YouTube no puede contener < ni >.'),
  description: z.string().min(10).max(5000),
  tags: z
    .array(z.string().min(1).max(80))
    .max(30)
    .refine(
      (tags) => tags.join(',').length <= 500,
      'Las etiquetas combinadas de YouTube no pueden superar 500 caracteres.',
    ),
  hashtags: z.array(z.string().startsWith('#')).min(1).max(8),
  subscribeCta: z.string().min(5),
  categoryId: z.string().default('27'),
  defaultLanguage: z.string().default('es'),
  defaultAudioLanguage: z.string().default('es'),
  selfDeclaredMadeForKids: z.boolean().default(false),
  notifySubscribers: z.boolean().default(true),
});
export type YouTubeMetadataSpec = z.infer<typeof youtubeMetadataSpecSchema>;

export const youtubeQueueItemSchema = z.object({
  id: z.string().min(1),
  ytIdempotencyKey: z.string().min(16),
  sourcePostId: z.string().optional(),
  sourceIdempotencyKey: z.string().optional(),
  sourceProjectSlug: z.string().min(1),
  sourceCategory: z.string().default('general'),
  sourceTitle: z.string().min(1),
  mp4Path: z.string().optional(),
  fallbackVideoUrl: z.string().optional(),
  mp4Sha256: z.string().optional(),
  eligibility: youtubeShortsEligibilitySchema,
  metadata: youtubeMetadataSpecSchema,
  privacyStatus: youtubePrivacyStatusSchema.default('private'),
  /** Optional ISO RFC 3339 timestamp for scheduled publishing (YouTube requires privacyStatus="private" with publishAt) */
  scheduledPublishAt: z.string().optional(),
  status: youtubeQueueStatusSchema.default('ready'),
  processingStatus: youtubeProcessingStatusSchema.default('not_uploaded'),
  processingFailureReason: z.string().optional(),
  youtubeVideoId: z.string().optional(),
  youtubeUrl: z.string().optional(),
  channelId: z.string().optional(),
  adapterModeUsed: youtubeAdapterModeSchema.optional(),
  attempts: z.number().int().min(0).default(0),
  lastError: z.string().optional(),
  publishedAt: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type YouTubeQueueItem = z.infer<typeof youtubeQueueItemSchema>;

export const youtubeQueueFileSchema = z.object({
  version: z.literal('6.0.0').default('6.0.0'),
  updatedAt: z.string(),
  items: z.array(youtubeQueueItemSchema).default([]),
});
export type YouTubeQueueFile = z.infer<typeof youtubeQueueFileSchema>;

export const youtubeHistoryEntrySchema = z.object({
  id: z.string().min(1),
  queueItemId: z.string().min(1),
  ytIdempotencyKey: z.string().min(16),
  sourceProjectSlug: z.string().min(1),
  sourceCategory: z.string(),
  title: z.string(),
  adapterMode: youtubeAdapterModeSchema,
  privacyStatus: youtubePrivacyStatusSchema,
  isShort: z.boolean(),
  status: z.enum(['published', 'mock-simulated', 'processing', 'failed']),
  processingStatus: youtubeProcessingStatusSchema,
  youtubeVideoId: z.string().optional(),
  youtubeUrl: z.string().optional(),
  publishedAt: z.string(),
  error: z.string().optional(),
});
export type YouTubeHistoryEntry = z.infer<typeof youtubeHistoryEntrySchema>;

export const youtubeHistoryFileSchema = z.object({
  version: z.literal('6.0.0').default('6.0.0'),
  updatedAt: z.string(),
  entries: z.array(youtubeHistoryEntrySchema).default([]),
});
export type YouTubeHistoryFile = z.infer<typeof youtubeHistoryFileSchema>;

export const youtubeStatsSnapshotSchema = z.object({
  snapshotId: z.string().min(1),
  youtubeVideoId: z.string().min(1),
  sourceProjectSlug: z.string().optional(),
  capturedAt: z.string().min(1),
  source: youtubeAdapterModeSchema,
  privacyStatus: youtubePrivacyStatusSchema.optional(),
  processingStatus: youtubeProcessingStatusSchema.default('succeeded'),
  views: z.number().int().min(0),
  likes: z.number().int().min(0),
  comments: z.number().int().min(0),
  /** Available via YouTube Analytics API v2 (yt-analytics.readonly); null when unavailable */
  subscribersGained: z.number().int().nullable().default(null),
  estimatedMinutesWatched: z.number().min(0).nullable().default(null),
  averageViewDurationSec: z.number().min(0).nullable().default(null),
  averageViewPercentage: z.number().min(0).max(1000).nullable().default(null),
  unavailableMetrics: z.array(z.string()).default([]),
});
export type YouTubeStatsSnapshot = z.infer<typeof youtubeStatsSnapshotSchema>;

export const youtubeAuditEventSchema = z.object({
  ts: z.string(),
  event: z.string().min(1),
  level: z.enum(['info', 'warn', 'error']).default('info'),
  detail: z.record(z.unknown()).default({}),
});
export type YouTubeAuditEvent = z.infer<typeof youtubeAuditEventSchema>;

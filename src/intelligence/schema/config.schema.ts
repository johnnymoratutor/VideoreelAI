import { z } from 'zod';

/**
 * 8 editorial intelligence categories requested in Stage 5.
 * Mapped cleanly alongside Stage 4's 5 categories without modifying Stage 4 schemas.
 */
export const INTELLIGENCE_CATEGORIES = [
  'fotografia-y-camara',
  'fotografia-escolar',
  'photoshop-y-retoque',
  'iluminacion-y-composicion',
  'fotografia-movil',
  'cultura-fotografica',
  'consejos-principiantes',
  'negocio-y-emprendimiento',
] as const;

export const intelligenceCategorySchema = z.enum(INTELLIGENCE_CATEGORIES);
export type IntelligenceCategory = z.infer<typeof intelligenceCategorySchema>;

export const INTELLIGENCE_CATEGORY_LABELS: Record<IntelligenceCategory, string> = {
  'fotografia-y-camara': 'Fotografía y manejo de cámara',
  'fotografia-escolar': 'Fotografía escolar',
  'photoshop-y-retoque': 'Photoshop y retoque fotográfico',
  'iluminacion-y-composicion': 'Iluminación y composición',
  'fotografia-movil': 'Fotografía con teléfonos móviles',
  'cultura-fotografica': 'Cultura general fotográfica',
  'consejos-principiantes': 'Consejos para fotógrafos principiantes',
  'negocio-y-emprendimiento': 'Negocio y emprendimiento fotográfico',
};

export const instagramAdapterModeSchema = z.enum(['mock', 'meta-direct', 'make-bridge']);
export type InstagramAdapterMode = z.infer<typeof instagramAdapterModeSchema>;

export const metaAuthHostSchema = z.enum(['instagram-login', 'facebook-login']);
export type MetaAuthHost = z.infer<typeof metaAuthHostSchema>;

/**
 * Adaptive polling windows that avoid redundant API calls:
 * - New Reels (< newThresholdHours): refreshed more frequently while algorithm distribution is active
 * - Recent Reels (newThresholdHours .. recentThresholdHours): daily refresh
 * - Older Reels (> recentThresholdHours): spaced refresh (every 72h by default)
 */
export const syncPolicySchema = z.object({
  newReelMaxAgeHours: z.number().min(12).max(168).default(72),
  newReelCooldownMinutes: z.number().int().min(30).max(1440).default(360),
  recentReelMaxAgeHours: z.number().min(72).max(720).default(336),
  recentReelCooldownMinutes: z.number().int().min(60).max(4320).default(1440),
  archiveReelCooldownMinutes: z.number().int().min(1440).max(20160).default(4320),
  accountCooldownMinutes: z.number().int().min(60).max(2880).default(720),
  maxMediaPerSync: z.number().int().min(1).max(100).default(25),
});

export const rateLimitConfigSchema = z.object({
  /** Meta Graph API limit is ~200 calls/hr per account; keep conservative headroom */
  maxApiCallsPerHour: z.number().int().min(5).max(180).default(60),
  /** Hard cap for Make.com Free Tier (1,000 credits/mo) so Stage 4 quota is never threatened */
  maxMakeCallsPerDay: z.number().int().min(1).max(30).default(10),
  maxRetries: z.number().int().min(0).max(4).default(2),
  baseBackoffMs: z.number().int().min(100).max(10000).default(500),
});

export const intelligenceConfigSchema = z.object({
  version: z.literal('5.0.0').default('5.0.0'),
  igHandle: z.string().default('@fotoaprendizaje'),
  timezone: z.literal('America/Santo_Domingo').default('America/Santo_Domingo'),
  /** Default is always mock ($0, zero external calls) until user explicitly switches */
  adapterMode: instagramAdapterModeSchema.default('mock'),
  metaAuthHost: metaAuthHostSchema.default('instagram-login'),
  metaApiVersion: z.string().default('v27.0'),
  /** Emergency stop switch: halts all Stage 5 external polling & replies immediately */
  killSwitch: z.boolean().default(false),
  /** Hard safety lock for future Phases 5G-5H; remains false by default */
  autoReplyEnabled: z.boolean().default(false),
  syncPolicy: syncPolicySchema.default({}),
  rateLimit: rateLimitConfigSchema.default({}),
  updatedAt: z.string().optional(),
});

export type SyncPolicy = z.infer<typeof syncPolicySchema>;
export type RateLimitConfig = z.infer<typeof rateLimitConfigSchema>;
export type IntelligenceConfig = z.infer<typeof intelligenceConfigSchema>;

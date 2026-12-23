import { z } from 'zod';

const colorTokenSchema = z.string().min(3, 'Color token must not be empty');

export const brandConfigSchema = z.object({
  version: z.string().min(1),
  brand: z.object({
    name: z.string().min(1),
    tagline: z.string().min(1),
    website: z.string().min(1),
    handle: z.string().min(1),
  }),
  video: z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().int().min(15).max(120),
    aspectRatio: z.enum(['9:16', '1:1', '16:9']).default('9:16'),
  }),
  safeZones: z.object({
    top: z.number().int().min(0),
    bottom: z.number().int().min(0),
    left: z.number().int().min(0),
    right: z.number().int().min(0),
    showGuidesInDev: z.boolean().default(false),
  }),
  colors: z.object({
    background: colorTokenSchema,
    backgroundAlt: colorTokenSchema,
    surface: colorTokenSchema,
    surfaceBorder: colorTokenSchema,
    primary: colorTokenSchema,
    secondary: colorTokenSchema,
    accent: colorTokenSchema,
    textPrimary: colorTokenSchema,
    textSecondary: colorTokenSchema,
    badgeBg: colorTokenSchema,
    badgeText: colorTokenSchema,
    gradientFrom: colorTokenSchema,
    gradientVia: colorTokenSchema,
    gradientTo: colorTokenSchema,
  }),
  typography: z.object({
    headingFamily: z.string().min(1),
    bodyFamily: z.string().min(1),
    monoFamily: z.string().min(1),
    headingWeight: z.number().int().min(100).max(900),
    bodyWeight: z.number().int().min(100).max(900),
    titleSize: z.number().positive(),
    subtitleSize: z.number().positive(),
    bodySize: z.number().positive(),
    captionSize: z.number().positive(),
    letterSpacingHeading: z.number(),
    lineHeightBody: z.number().positive(),
  }),
  logo: z.object({
    mode: z.enum(['svg', 'image', 'wordmark']),
    assetPath: z.string().min(1),
    markText: z.string().min(1),
    subLabel: z.string(),
    position: z.enum(['top-left', 'top-center', 'bottom-center']),
    scale: z.number().min(0.4).max(2.5),
    watermarkOpacity: z.number().min(0).max(1),
    showApertureIcon: z.boolean(),
  }),
  animation: z.object({
    preset: z.enum(['cinematic', 'snappy', 'gentle', 'editorial']),
    spring: z.object({
      damping: z.number().positive(),
      stiffness: z.number().positive(),
      mass: z.number().positive(),
    }),
    transitionStyle: z.enum(['fade', 'slide', 'wipe', 'zoom']),
    transitionDurationFrames: z.number().int().min(1).max(60),
    cameraMotion: z.object({
      enabled: z.boolean(),
      zoomRange: z.number().min(0).max(0.35),
      panPixels: z.number().min(0).max(160),
    }),
    speedMultiplier: z.number().min(0.4).max(2.5),
  }),
});

export type BrandConfig = z.infer<typeof brandConfigSchema>;

export function parseBrandConfig(raw: unknown): BrandConfig {
  return brandConfigSchema.parse(raw);
}

import { z } from 'zod';

export const SUPPORTED_TARGET_DURATIONS = [15, 30, 45, 60, 90] as const;
export type SupportedTargetDuration = (typeof SUPPORTED_TARGET_DURATIONS)[number];

export const visualStyleSchema = z.enum([
  'modern-motion',
  'cinematic-documentary',
  'educational-infographic',
  'illustrated-storytelling',
  'commercial-ad',
]);

export const publishFormatSchema = z.enum([
  'instagram-reels',
  'tiktok',
  'youtube-shorts',
]);

export const narrativeToneSchema = z.enum([
  'educativo',
  'inspirador',
  'dinamico',
  'tecnico',
  'comercial',
  'documental',
]);

export const exportAspectRatioSchema = z.enum(['9:16', '16:9', '1:1']);

export const sceneTemplateSchema = z.enum([
  'hook',
  'explainer',
  'steps_list',
  'comparison',
  'image_spotlight',
  'cta_outro',
]);

export const cameraPresetSchema = z.enum([
  'static',
  'zoomIn',
  'zoomOut',
  'panLeft',
  'panRight',
  'panUp',
  'panDown',
  'kenBurns',
  'focusPoint',
  'microShake',
]);

export const transitionTypeSchema = z.enum([
  'none',
  'fade',
  'slide',
  'wipe',
  'flip',
  'clockWipe',
]);

export const characterExpressionSchema = z.enum([
  'neutral',
  'happy',
  'excited',
  'thinking',
  'explaining',
]);

export const sceneEntranceSchema = z.enum([
  'maskSweep',
  'kineticPop',
  'parallaxRise',
  'irisReveal',
  'cinematicFade',
]);

export const sceneExitSchema = z.enum([
  'none',
  'fadeOut',
  'slideLeftOut',
  'zoomOutFade',
  'maskClose',
]);

export const wordTimestampSchema = z.object({
  word: z.string().min(1),
  startSec: z.number().min(0),
  endSec: z.number().positive(),
});

export const characterSheetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.string().min(1),
  appearancePrompt: z.string().min(1),
  referenceImagePath: z.string().optional(),
  svgTraits: z.object({
    skinTone: z.string().default('#F3C6A5'),
    hairColor: z.string().default('#1E293B'),
    shirtColor: z.string().default('#1D4ED8'),
    accentColor: z.string().default('#38BDF8'),
    hasGlasses: z.boolean().default(true),
    hasCameraStrap: z.boolean().default(true),
    ageGroup: z.enum(['adult', 'child']).default('adult'),
    hairStyle: z.enum(['short', 'ponytail', 'wavy', 'curls']).default('short'),
    outfit: z.enum(['jacket', 'school-uniform', 'graduation', 'casual-warm']).default('jacket'),
    tieColor: z.string().optional(),
    cheekBlush: z.boolean().default(false),
  }),
});

export const reusableObjectAssetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['vector', 'icon', 'badge', 'device', 'camera-prop', 'local-image']),
  description: z.string().min(1),
  preset: z.string().optional(),
  assetPath: z.string().optional(),
});

export const reusableBackgroundAssetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  style: z.enum(['studio-grid', 'film-grain', 'data-blueprint', 'storybook-glow', 'neon-slash']),
  description: z.string().min(1),
  assetPath: z.string().optional(),
});

export const reusableGraphicAssetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(['chart', 'path', 'card', 'frame', 'illustration']),
  description: z.string().min(1),
});

export const assetRegistrySchema = z.object({
  aiImageGenerationActive: z.boolean().default(false),
  characters: z.array(characterSheetSchema).default([]),
  objects: z.array(reusableObjectAssetSchema).default([]),
  backgrounds: z.array(reusableBackgroundAssetSchema).default([]),
  graphics: z.array(reusableGraphicAssetSchema).default([]),
});

export const styleBibleSchema = z.object({
  artDirection: z.string().min(1),
  lighting: z.string().min(1),
  colorMood: z.string().min(1),
  accentColor: z.string().min(3),
  secondaryColor: z.string().min(3),
  promptPrefix: z.string().min(1),
  promptSuffix: z.string().min(1),
  negativePrompt: z.string().default('blurry, watermark, low-res, distorted text'),
});

export const visualPresetSchema = z.enum([
  'aperture',
  'rule-of-thirds',
  'exposure-triangle',
  'golden-hour',
  'ai-spark',
  'ai-workflow',
  'school-session',
  'retouch-layers',
  'school-portrait-boy',
  'school-friends-session',
  'school-shutter-transform',
  'school-family-treasure',
  'school-collage-outro',
  'school3d-boy',
  'school3d-friends',
  'school3d-shutter',
  'school3d-family',
  'school3d-collage',
]);

export const visualLayerSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['svg-illustration', 'local-image', 'ai-image', 'floating-card', 'chart', 'vector-path']),
  label: z.string().min(1),
  assetRefId: z.string().optional(),
  prompt: z.string().optional(),
  assetPath: z.string().optional(),
  preset: visualPresetSchema.optional(),
  animationIn: z
    .enum(['fadeUp', 'popScale', 'slideLeft', 'slideRight', 'tiltIn'])
    .default('fadeUp'),
  idleMotion: z.enum(['none', 'float', 'pulse', 'kenBurns']).default('float'),
});

export const sceneGraphicLayerSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['background', 'parallax', 'path', 'graphic', 'chart', 'card', 'character', 'text', 'caption']),
  zIndex: z.number().int().min(0).max(100),
  visible: z.boolean().default(true),
  assetRefId: z.string().optional(),
  parallaxDepth: z.number().min(-1).max(1).default(0),
});

export const sceneBulletSchema = z.object({
  title: z.string().min(1),
  detail: z.string().min(1),
  icon: z.string().optional(),
});

export const sceneComparisonSchema = z.object({
  leftLabel: z.string().min(1),
  leftTitle: z.string().min(1),
  leftPoints: z.array(z.string().min(1)).min(1).max(4),
  rightLabel: z.string().min(1),
  rightTitle: z.string().min(1),
  rightPoints: z.array(z.string().min(1)).min(1).max(4),
});

export const sceneSpotlightSchema = z.object({
  caption: z.string().min(1),
  cameraSettings: z.string().min(1),
  focusLabel: z.string().min(1),
  showRuleOfThirds: z.boolean().default(true),
  visualPreset: visualPresetSchema.default('golden-hour'),
});

export const sceneStatsSchema = z.object({
  title: z.string().min(1),
  highlightMetric: z.object({
    value: z.number(),
    suffix: z.string().default('%'),
    label: z.string().min(1),
  }),
  bars: z
    .array(
      z.object({
        label: z.string().min(1),
        value: z.number().min(0).max(100),
        accent: z.boolean().optional(),
      }),
    )
    .min(2)
    .max(5),
});

export const sceneCtaSchema = z.object({
  buttonText: z.string().min(1),
  summaryPoints: z.array(z.string().min(1)).min(1).max(4),
  website: z.string().min(1),
  handle: z.string().min(1),
});

export const sfxCueSchema = z.object({
  atSec: z.number().min(0),
  type: z.enum(['whoosh', 'pop', 'chime', 'shutter']),
  volume: z.number().min(0).max(1).default(0.55),
});

export const storyboardSceneSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().min(1),
  template: sceneTemplateSchema,
  durationSec: z.number().min(2).max(30),
  durationFrames: z.number().int().positive().optional(),
  visualDescription: z.string().default(''),
  badge: z.string().optional(),
  headline: z.string().min(1),
  subheadline: z.string().optional(),
  highlightWords: z.array(z.string()).default([]),
  bullets: z.array(sceneBulletSchema).optional(),
  comparison: sceneComparisonSchema.optional(),
  spotlight: sceneSpotlightSchema.optional(),
  stats: sceneStatsSchema.optional(),
  cta: sceneCtaSchema.optional(),
  narration: z.object({
    text: z.string().min(1),
    audioPath: z.string().optional(),
    wordTimestamps: z.array(wordTimestampSchema).default([]),
  }),
  subtitlesEnabled: z.boolean().default(true),
  character: z
    .object({
      characterId: z.string().min(1),
      expression: characterExpressionSchema.default('explaining'),
      position: z.enum(['left', 'right', 'center']).default('right'),
      lipSyncEnabled: z.boolean().default(true),
    })
    .optional(),
  visuals: z.array(visualLayerSchema).default([]),
  layers: z.array(sceneGraphicLayerSchema).default([]),
  animations: z
    .object({
      entrance: sceneEntranceSchema.default('maskSweep'),
      exit: sceneExitSchema.default('fadeOut'),
      speed: z.number().min(0.5).max(2).default(1),
    })
    .default({
      entrance: 'maskSweep',
      exit: 'fadeOut',
      speed: 1,
    }),
  camera: z
    .object({
      preset: cameraPresetSchema.default('zoomIn'),
      intensity: z.number().min(0).max(1).default(0.55),
      focusX: z.number().min(0).max(1).default(0.5),
      focusY: z.number().min(0).max(1).default(0.45),
    })
    .default({
      preset: 'zoomIn',
      intensity: 0.55,
      focusX: 0.5,
      focusY: 0.45,
    }),
  transitionOut: z
    .object({
      type: transitionTypeSchema.default('slide'),
      durationFrames: z.number().int().min(0).max(30).default(15),
      sfx: z.enum(['none', 'whoosh', 'pop', 'chime']).default('none'),
    })
    .default({
      type: 'slide',
      durationFrames: 15,
      sfx: 'none',
    }),
  sfxCues: z.array(sfxCueSchema).default([]),
});

export const safeZonesSpecSchema = z.object({
  top: z.number().int().min(0).default(180),
  bottom: z.number().int().min(0).default(280),
  left: z.number().int().min(0).default(72),
  right: z.number().int().min(0).default(120),
  showGuides: z.boolean().default(false),
});

export const videoProjectSpecSchema = z.object({
  version: z.string().default('2.0.0'),
  meta: z.object({
    id: z.string().min(1),
    slug: z.string().min(1),
    title: z.string().min(1),
    topic: z.string().min(1),
    objective: z.string().default('Educar y retener audiencia en video vertical'),
    audience: z.string().default('Estudiantes y creadores de fotografía e IA'),
    publishFormat: publishFormatSchema.default('instagram-reels'),
    visualStyle: visualStyleSchema.default('modern-motion'),
    narrativeTone: narrativeToneSchema.default('educativo'),
    language: z.string().default('es'),
    targetDurationSec: z.number().min(6).max(180).default(30),
    totalDurationSec: z.number().min(0).optional(),
    fps: z.number().int().min(15).max(60).default(30),
    width: z.number().int().positive().default(1080),
    height: z.number().int().positive().default(1920),
    aspectRatio: exportAspectRatioSchema.default('9:16'),
    /** Prepared metadata for future 16:9 and 1:1 export targets (active export in Stage 2-B is 9:16 only). */
    plannedExportFormats: z.array(exportAspectRatioSchema).default(['9:16', '16:9', '1:1']),
    createdAt: z.string().min(1),
    generator: z.enum(['local', 'gemini']).default('local'),
  }),
  fullScript: z.string().default(''),
  safeZones: safeZonesSpecSchema.default({
    top: 180,
    bottom: 280,
    left: 72,
    right: 120,
    showGuides: false,
  }),
  styleBible: styleBibleSchema,
  characters: z.array(characterSheetSchema).min(1),
  assetRegistry: assetRegistrySchema.default({
    aiImageGenerationActive: false,
    characters: [],
    objects: [],
    backgrounds: [],
    graphics: [],
  }),
  audio: z.object({
    narrationMode: z.enum(['silent', 'imported', 'google-tts']).default('silent'),
    narrationFilePath: z.string().optional(),
    musicFilePath: z.string().optional(),
    narrationVolume: z.number().min(0).max(1.5).default(1),
    musicVolume: z.number().min(0).max(1).default(0.22),
    sfxVolume: z.number().min(0).max(1).default(0.55),
    enableProceduralSfx: z.boolean().default(false),
    musicVolumeDb: z.number().min(-40).max(0).default(-18),
    duckingDb: z.number().min(-30).max(0).default(-10),
    speakingRateWpm: z.number().int().min(90).max(220).default(170),
    loudnessTargetLufs: z.number().min(-24).max(-8).default(-14),
  }),
  scenes: z.array(storyboardSceneSchema).min(1).max(20),
});

export type VisualStyleId = z.infer<typeof visualStyleSchema>;
export type PublishFormat = z.infer<typeof publishFormatSchema>;
export type NarrativeTone = z.infer<typeof narrativeToneSchema>;
export type ExportAspectRatio = z.infer<typeof exportAspectRatioSchema>;
export type SceneTemplate = z.infer<typeof sceneTemplateSchema>;
export type CameraPreset = z.infer<typeof cameraPresetSchema>;
export type TransitionType = z.infer<typeof transitionTypeSchema>;
export type CharacterExpression = z.infer<typeof characterExpressionSchema>;
export type SceneEntrance = z.infer<typeof sceneEntranceSchema>;
export type SceneExit = z.infer<typeof sceneExitSchema>;
export type WordTimestamp = z.infer<typeof wordTimestampSchema>;
export type CharacterSheet = z.infer<typeof characterSheetSchema>;
export type AssetRegistry = z.infer<typeof assetRegistrySchema>;
export type StyleBible = z.infer<typeof styleBibleSchema>;
export type VisualLayer = z.infer<typeof visualLayerSchema>;
export type SceneGraphicLayer = z.infer<typeof sceneGraphicLayerSchema>;
export type SceneStats = z.infer<typeof sceneStatsSchema>;
export type StoryboardScene = z.infer<typeof storyboardSceneSchema>;
export type SafeZonesSpec = z.infer<typeof safeZonesSpecSchema>;
export type VideoProjectSpec = z.infer<typeof videoProjectSpecSchema>;

export function parseVideoProjectSpec(raw: unknown): VideoProjectSpec {
  return videoProjectSpecSchema.parse(raw);
}

/**
 * Clean JSON Schema subset compatible with Gemini Structured Outputs (`responseJsonSchema`).
 */
export const GEMINI_STORYBOARD_JSON_SCHEMA = {
  type: 'object',
  required: ['title', 'topic', 'fullScript', 'styleBible', 'characters', 'scenes'],
  properties: {
    title: { type: 'string' },
    topic: { type: 'string' },
    fullScript: { type: 'string' },
    styleBible: {
      type: 'object',
      required: [
        'artDirection',
        'lighting',
        'colorMood',
        'accentColor',
        'secondaryColor',
        'promptPrefix',
        'promptSuffix',
      ],
      properties: {
        artDirection: { type: 'string' },
        lighting: { type: 'string' },
        colorMood: { type: 'string' },
        accentColor: { type: 'string' },
        secondaryColor: { type: 'string' },
        promptPrefix: { type: 'string' },
        promptSuffix: { type: 'string' },
      },
    },
    characters: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'name', 'role', 'appearancePrompt'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          role: { type: 'string' },
          appearancePrompt: { type: 'string' },
        },
      },
    },
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'id',
          'order',
          'template',
          'durationSec',
          'visualDescription',
          'headline',
          'narration',
          'camera',
          'transitionOut',
        ],
        properties: {
          id: { type: 'string' },
          order: { type: 'integer' },
          template: {
            type: 'string',
            enum: ['hook', 'explainer', 'steps_list', 'comparison', 'image_spotlight', 'cta_outro'],
          },
          durationSec: { type: 'number' },
          visualDescription: { type: 'string' },
          badge: { type: 'string' },
          headline: { type: 'string' },
          subheadline: { type: 'string' },
          highlightWords: { type: 'array', items: { type: 'string' } },
          narration: {
            type: 'object',
            required: ['text'],
            properties: {
              text: { type: 'string' },
            },
          },
          camera: {
            type: 'object',
            required: ['preset', 'intensity'],
            properties: {
              preset: {
                type: 'string',
                enum: [
                  'static',
                  'zoomIn',
                  'zoomOut',
                  'panLeft',
                  'panRight',
                  'panUp',
                  'panDown',
                  'kenBurns',
                  'focusPoint',
                  'microShake',
                ],
              },
              intensity: { type: 'number' },
            },
          },
          transitionOut: {
            type: 'object',
            required: ['type', 'durationFrames'],
            properties: {
              type: {
                type: 'string',
                enum: ['none', 'fade', 'slide', 'wipe', 'flip', 'clockWipe'],
              },
              durationFrames: { type: 'integer' },
            },
          },
        },
      },
    },
  },
} as const;

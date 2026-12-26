import { z } from 'zod';

export const Character3DRoleSchema = z.enum([
  'photographer',
  'student',
  'photoshop-teacher',
  'client',
]);

export type Character3DRole = z.infer<typeof Character3DRoleSchema>;

export const Emotion3DSchema = z.enum([
  'neutral',
  'curious',
  'explaining',
  'excited',
  'thinking',
  'warm',
]);

export type Emotion3D = z.infer<typeof Emotion3DSchema>;

export const Gesture3DSchema = z.enum([
  'idle',
  'explain-open',
  'point-prop',
  'hold-camera',
  'count-three',
  'welcome-cta',
]);

export type Gesture3D = z.infer<typeof Gesture3DSchema>;

export const Environment3DSchema = z.enum([
  'photo-studio',
  'classroom',
  'darkroom',
  'school-yard',
  'retouch-lab',
  'camera-shop',
]);

export type Environment3D = z.infer<typeof Environment3DSchema>;

export const CameraShotType3DSchema = z.enum([
  'wide-establishing',
  'medium-shot',
  'close-up',
  'over-the-shoulder',
  'hero-prop',
]);

export type CameraShotType3D = z.infer<typeof CameraShotType3DSchema>;

export const Vec3Schema = z.tuple([z.number(), z.number(), z.number()]);
export type Vec3 = z.infer<typeof Vec3Schema>;

export const CaptionChunk3DSchema = z.object({
  startSec: z.number().nonnegative(),
  endSec: z.number().positive(),
  text: z.string().min(1),
  highlightWords: z.array(z.string()).default([]),
});

export type CaptionChunk3D = z.infer<typeof CaptionChunk3DSchema>;

export const ExposureFocusSchema = z.enum([
  'none',
  'aperture',
  'shutter',
  'iso',
  'all',
]);

export type ExposureFocus = z.infer<typeof ExposureFocusSchema>;

export const Shot3DSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  startSec: z.number().nonnegative(),
  durationSec: z.number().positive(),
  shotType: CameraShotType3DSchema,
  cameraFrom: Vec3Schema,
  cameraTo: Vec3Schema,
  lookAtFrom: Vec3Schema,
  lookAtTo: Vec3Schema,
  fov: z.number().min(20).max(75).default(38),
  speakerRole: Character3DRoleSchema.default('photographer'),
  emotion: Emotion3DSchema.default('explaining'),
  gesture: Gesture3DSchema.default('explain-open'),
  headYawOffset: z.number().min(-0.8).max(0.8).default(0),
  headPitchOffset: z.number().min(-0.5).max(0.5).default(0),
  showHologram: z.boolean().default(false),
  highlightCameraProp: z.boolean().default(false),
  exposureFocus: ExposureFocusSchema.default('none'),
  showBrandEndCard: z.boolean().default(false),
  narration: z.string().default(''),
});

export type Shot3D = z.infer<typeof Shot3DSchema>;

export const LipSyncFrameSchema = z.object({
  open: z.number().min(0).max(1),
  wide: z.number().min(0).max(1),
  energy: z.number().min(0).max(1),
});

export type LipSyncFrame = z.infer<typeof LipSyncFrameSchema>;

export const Cinematic3DProjectSpecSchema = z.object({
  schemaVersion: z.literal('1.0.0').default('1.0.0'),
  meta: z.object({
    id: z.string().min(1),
    slug: z.string().min(1),
    title: z.string().min(1),
    width: z.number().int().positive().default(1080),
    height: z.number().int().positive().default(1920),
    fps: z.number().int().positive().default(30),
    totalDurationSec: z.number().positive(),
  }),
  environment: Environment3DSchema.default('photo-studio'),
  protagonist: Character3DRoleSchema.default('photographer'),
  secondaryCharacter: Character3DRoleSchema.optional(),
  audio: z.object({
    masterAudioPath: z.string().optional(),
    voiceEngine: z.string().default('f5-spanish-v2'),
    lipSyncFrames: z.array(LipSyncFrameSchema).default([]),
  }),
  shots: z.array(Shot3DSchema).min(1),
  captions: z.array(CaptionChunk3DSchema).default([]),
  branding: z.object({
    name: z.string().default('FotoAprendizaje'),
    handle: z.string().default('@fotoaprendizaje'),
    tagline: z.string().default('Domina tu cámara · Crea recuerdos eternos'),
    accentColor: z.string().default('#FF6B4A'),
    secondaryAccent: z.string().default('#38BDF8'),
  }),
});

export type Cinematic3DProjectSpec = z.infer<typeof Cinematic3DProjectSpecSchema>;

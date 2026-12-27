import { z } from 'zod';
import { CaptionChunk3DSchema } from './scene3d.schema';

export const OpticalHudModeSchema = z.enum([
  'none',
  'overview',
  'aperture',
  'shutter',
  'iso',
  'cta',
]);

export type OpticalHudMode = z.infer<typeof OpticalHudModeSchema>;

export const VeoClipSegmentSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  /** Supports both Veo MP4 clips ('video') and Pixar 3D scenes ('image') */
  mediaType: z.enum(['video', 'image']).default('video'),
  /** Path relative to public/ (e.g. "clips/veo-escolar-01.mp4" or "projects/.../sh01.jpg") */
  src: z.string().min(1),
  startSec: z.number().nonnegative(),
  durationSec: z.number().positive(),
  trimStartSec: z.number().nonnegative().default(0),
  playbackRate: z.number().min(0.5).max(1.5).default(1),
  /** Always mute Veo's native audio so Johnny's clean V2 cloned voice owns speech */
  muteVeoAudio: z.boolean().default(true),
  zoomFrom: z.number().min(1).max(1.3).default(1.0),
  zoomTo: z.number().min(1).max(1.3).default(1.06),
  panXFrom: z.number().min(-60).max(60).default(0),
  panXTo: z.number().min(-60).max(60).default(0),
  panYFrom: z.number().min(-60).max(60).default(0),
  panYTo: z.number().min(-60).max(60).default(0),
  hudMode: OpticalHudModeSchema.default('none'),
  shutterFlashOnEnter: z.boolean().default(false),
});

export type VeoClipSegment = z.infer<typeof VeoClipSegmentSchema>;

export const HybridOverlayCardSchema = z.object({
  id: z.string().min(1),
  startSec: z.number().nonnegative(),
  endSec: z.number().positive(),
  eyebrow: z.string().min(1),
  title: z.string().min(1),
  highlight: z.string().optional(),
  bullets: z.array(z.string()).default([]),
  accentColor: z.string().default('#FF6B4A'),
});

export type HybridOverlayCard = z.infer<typeof HybridOverlayCardSchema>;

export const HybridPixarProjectSpecSchema = z.object({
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
  masterCharacterRef: z.string().optional(),
  clips: z.array(VeoClipSegmentSchema).min(1),
  overlays: z.array(HybridOverlayCardSchema).default([]),
  captions: z.array(CaptionChunk3DSchema).default([]),
  audio: z.object({
    masterAudioPath: z.string().optional(),
    voiceEngine: z.string().default('f5-spanish-v2'),
  }),
  branding: z.object({
    name: z.string().default('FotoAprendizaje'),
    handle: z.string().default('@fotoaprendizaje'),
    tagline: z.string().default('Tu historia también merece ser fotografiada'),
    accentColor: z.string().default('#FF6B4A'),
    secondaryAccent: z.string().default('#38BDF8'),
    endCardStartSec: z.number().nonnegative().optional(),
  }),
});

export type HybridPixarProjectSpec = z.infer<typeof HybridPixarProjectSpecSchema>;

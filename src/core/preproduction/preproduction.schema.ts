import { z } from 'zod';

export const approvalStatusSchema = z.enum(['draft', 'needs-changes', 'approved']);

export const shotTypeSchema = z.enum([
  'extreme-wide',
  'wide',
  'medium',
  'medium-close',
  'close-up',
  'detail',
  'collage',
]);

export const cameraAngleSchema = z.enum([
  'eye-level',
  'slightly-low',
  'high-angle',
  'over-shoulder',
]);

export const framingRuleSchema = z.enum([
  'rule-of-thirds-left',
  'rule-of-thirds-right',
  'centered-portrait',
  'leading-lines',
]);

export const gazeDirectionSchema = z.enum(['camera', 'left', 'right', 'down', 'off-screen']);

export const emotionalBeatSchema = z.enum([
  'nostalgia',
  'joy',
  'anticipation',
  'wonder',
  'warmth',
  'pride',
  'call-to-action',
]);

export const lightingMoodSchema = z.enum([
  'golden-hour',
  'soft-daylight',
  'warm-interior',
  'studio-key',
  'dramatic-rim',
]);

export const lightDirectionSchema = z.enum(['left', 'right', 'top-right', 'back-rim']);

export const renderModeSchema = z.enum([
  'motion-template',
  'full-bleed-cinema',
  'layered-25d',
]);

export const motivatedTransitionSchema = z.enum([
  'cut',
  'cross-dissolve',
  'shutter-flash',
  'light-leak',
  'match-zoom',
  'whip-pan',
]);

export const colorTemperatureSchema = z.enum(['warm', 'neutral', 'cool']);

export const characterRepresentationModeSchema = z.enum([
  'vector-rig',
  'illustrated-layers',
  'photo-cutout',
  'external-ai-slot',
]);

export const layeredPlateSchema = z.object({
  backgroundPath: z.string().optional(),
  midgroundPath: z.string().optional(),
  foregroundPath: z.string().optional(),
  lightDirection: lightDirectionSchema.default('top-right'),
});

export const colorSwatchSchema = z.object({
  key: z.string().min(3),
  shadow: z.string().min(3),
  accent: z.string().min(3),
  temperature: colorTemperatureSchema.default('warm'),
});

export const cameraChoreographySchema = z.enum([
  'travelling-right',
  'travelling-left',
  'dolly-follow',
  'rack-focus-glide',
  'handheld-intimate',
  'orbital-crane',
]);

export const secondaryBeatSchema = z.object({
  platePath: z.string().min(1),
  splitRatio: z.number().min(0.3).max(0.75).default(0.5),
  cutStyle: z.enum(['hard-cut', 'soft-dissolve', 'rack-focus', 'whip-pan']).default('rack-focus'),
  cameraChoreography: cameraChoreographySchema.default('dolly-follow'),
  focusX: z.number().min(0).max(1).default(0.5),
  focusY: z.number().min(0).max(1).default(0.42),
  baseScale: z.number().min(1).max(1.45).default(1.06),
  actionNote: z.string().default(''),
});

export const cinemaMotionSchema = z.object({
  cameraChoreography: cameraChoreographySchema.default('travelling-right'),
  organicHandheld: z.boolean().default(true),
  depthPullFocus: z.boolean().default(true),
  foregroundOpacity: z.number().min(0).max(1).default(0.72),
});

export const shotDirectionSpecSchema = z.object({
  sceneId: z.string().min(1),
  order: z.number().int().min(1),
  shotCode: z.string().min(1),
  shotType: shotTypeSchema.default('medium'),
  cameraAngle: cameraAngleSchema.default('eye-level'),
  framingRule: framingRuleSchema.default('centered-portrait'),
  subjectAction: z.string().min(1),
  gazeDirection: gazeDirectionSchema.default('camera'),
  emotionalBeat: emotionalBeatSchema.default('warmth'),
  lightingMood: lightingMoodSchema.default('golden-hour'),
  renderMode: renderModeSchema.default('motion-template'),
  environmentId: z.string().min(1),
  characterIds: z.array(z.string()).default([]),
  wardrobeNotes: z.string().default(''),
  colorSwatch: colorSwatchSchema,
  motivatedTransitionOut: motivatedTransitionSchema.default('cross-dissolve'),
  /** Negative values = J-cut (next audio leads visual cut); positive = L-cut (audio trails). */
  audioLeadSec: z.number().min(-0.8).max(0.8).default(0),
  directorNotes: z.string().default(''),
  referencePlatePath: z.string().optional(),
  layeredPlate: layeredPlateSchema.optional(),
  cinemaMotion: cinemaMotionSchema.optional(),
  secondaryBeat: secondaryBeatSchema.optional(),
  /** Reserved bottom padding (px) for scene content above DynamicCaptions. */
  captionSafeBottomPx: z.number().int().min(180).max(520).default(340),
  approvalStatus: approvalStatusSchema.default('draft'),
});

export const characterBibleEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.string().min(1),
  representationMode: characterRepresentationModeSchema.default('vector-rig'),
  referenceImagePath: z.string().optional(),
  expressionAssetPaths: z.record(z.string(), z.string()).default({}),
  wardrobeByScene: z.record(z.string(), z.string()).default({}),
  palette: z.object({
    primary: z.string().min(3),
    secondary: z.string().min(3),
    accent: z.string().min(3),
  }),
  personalityNotes: z.string().default(''),
  consistencyAnchors: z.array(z.string()).default([]),
  directorNotes: z.string().default(''),
  version: z.number().int().min(1).default(1),
  status: approvalStatusSchema.default('draft'),
  approvedAt: z.string().optional(),
});

export const environmentBibleEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  locationDescription: z.string().min(1),
  timeOfDay: z.string().default('Hora dorada (tarde cálida)'),
  lightingMood: lightingMoodSchema.default('golden-hour'),
  lightDirection: lightDirectionSchema.default('top-right'),
  palette: z.object({
    key: z.string().min(3),
    shadow: z.string().min(3),
    accent: z.string().min(3),
    atmosphere: z.string().min(3),
  }),
  depthLayers: z
    .object({
      backgroundPath: z.string().optional(),
      midgroundPath: z.string().optional(),
      foregroundPath: z.string().optional(),
    })
    .default({}),
  directorNotes: z.string().default(''),
  status: approvalStatusSchema.default('draft'),
  approvedAt: z.string().optional(),
});

export const colorScriptEntrySchema = z.object({
  sceneId: z.string().min(1),
  order: z.number().int().min(1),
  shotCode: z.string().min(1),
  emotionalBeat: emotionalBeatSchema,
  temperature: colorTemperatureSchema,
  keyColor: z.string().min(3),
  shadowColor: z.string().min(3),
  accentColor: z.string().min(3),
  lightingMood: lightingMoodSchema,
});

export const preProductionGateSchema = z.object({
  visualScriptApproved: z.boolean().default(false),
  charactersApproved: z.boolean().default(false),
  environmentsApproved: z.boolean().default(false),
  storyboardApproved: z.boolean().default(false),
  animaticApproved: z.boolean().default(false),
  approvedBy: z.string().optional(),
  approvedAt: z.string().optional(),
  lastAnimaticPath: z.string().optional(),
  lastAnimaticGeneratedAt: z.string().optional(),
  notes: z.string().default(''),
});

export const preProductionPackageSchema = z.object({
  version: z.literal('3.0.0').default('3.0.0'),
  projectSlug: z.string().min(1),
  updatedAt: z.string(),
  artDirectionSummary: z.string().min(1),
  visualScript: z.array(shotDirectionSpecSchema).min(1),
  characters: z.array(characterBibleEntrySchema).default([]),
  environments: z.array(environmentBibleEntrySchema).min(1),
  colorScript: z.array(colorScriptEntrySchema).min(1),
  gate: preProductionGateSchema,
});

export type ApprovalStatus = z.infer<typeof approvalStatusSchema>;
export type ShotType = z.infer<typeof shotTypeSchema>;
export type CameraAngle = z.infer<typeof cameraAngleSchema>;
export type FramingRule = z.infer<typeof framingRuleSchema>;
export type GazeDirection = z.infer<typeof gazeDirectionSchema>;
export type EmotionalBeat = z.infer<typeof emotionalBeatSchema>;
export type LightingMood = z.infer<typeof lightingMoodSchema>;
export type LightDirection = z.infer<typeof lightDirectionSchema>;
export type RenderMode = z.infer<typeof renderModeSchema>;
export type MotivatedTransition = z.infer<typeof motivatedTransitionSchema>;
export type ColorTemperature = z.infer<typeof colorTemperatureSchema>;
export type CharacterRepresentationMode = z.infer<typeof characterRepresentationModeSchema>;
export type ShotDirectionSpec = z.infer<typeof shotDirectionSpecSchema>;
export type CharacterBibleEntry = z.infer<typeof characterBibleEntrySchema>;
export type EnvironmentBibleEntry = z.infer<typeof environmentBibleEntrySchema>;
export type ColorScriptEntry = z.infer<typeof colorScriptEntrySchema>;
export type PreProductionGateSpec = z.infer<typeof preProductionGateSchema>;
export type PreProductionPackage = z.infer<typeof preProductionPackageSchema>;

export function parsePreProductionPackage(input: unknown): PreProductionPackage {
  return preProductionPackageSchema.parse(input);
}

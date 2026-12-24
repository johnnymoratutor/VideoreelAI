import {
  parseVideoProjectSpec,
  type StoryboardScene,
  type VideoProjectSpec,
  type VisualStyleId,
} from '../schema/storyboard.schema';
import {
  generateWordTimestamps,
  resolveStoryboardTimeline,
} from '../timeline/sync-engine';

export interface SceneUpdatePatch {
  headline?: string;
  subheadline?: string;
  badge?: string;
  visualDescription?: string;
  durationSec?: number;
  template?: StoryboardScene['template'];
  highlightWords?: string[];
  subtitlesEnabled?: boolean;
  narrationText?: string;
  camera?: Partial<StoryboardScene['camera']>;
  transitionOut?: Partial<StoryboardScene['transitionOut']>;
  animations?: Partial<StoryboardScene['animations']>;
  character?: StoryboardScene['character'];
  bullets?: StoryboardScene['bullets'];
  comparison?: StoryboardScene['comparison'];
  spotlight?: StoryboardScene['spotlight'];
  stats?: StoryboardScene['stats'];
  cta?: StoryboardScene['cta'];
}

function reindexAndResolve(spec: VideoProjectSpec): VideoProjectSpec {
  const scenes = spec.scenes.map((scene, idx) => ({
    ...scene,
    order: idx + 1,
    transitionOut:
      idx === spec.scenes.length - 1
        ? { ...scene.transitionOut, type: 'none' as const, durationFrames: 0 }
        : scene.transitionOut.type === 'none'
          ? { ...scene.transitionOut, type: 'slide' as const, durationFrames: 14 }
          : scene.transitionOut,
  }));

  const fullScript = scenes
    .map((sc) => `[Escena ${sc.order} - ${sc.template}] ${sc.narration.text}`)
    .join('\n');

  const resolved = resolveStoryboardTimeline({
    ...spec,
    fullScript,
    scenes,
  });

  return parseVideoProjectSpec({
    ...resolved.spec,
    meta: {
      ...resolved.spec.meta,
      totalDurationSec: resolved.totalDurationSec,
    },
  });
}

/**
 * Reorders a scene from `fromIndex` to `toIndex` without losing any scene data.
 */
export function reorderScenes(
  spec: VideoProjectSpec,
  fromIndex: number,
  toIndex: number,
): VideoProjectSpec {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= spec.scenes.length ||
    toIndex >= spec.scenes.length
  ) {
    return spec;
  }

  const next = [...spec.scenes];
  const [moved] = next.splice(fromIndex, 1);
  if (!moved) return spec;
  next.splice(toIndex, 0, moved);

  return reindexAndResolve({ ...spec, scenes: next });
}

/**
 * Deep-clones a scene immediately after the original with a unique ID, preserving layers, camera, and animations.
 */
export function duplicateScene(spec: VideoProjectSpec, sceneId: string): VideoProjectSpec {
  const index = spec.scenes.findIndex((s) => s.id === sceneId);
  if (index === -1) {
    throw new Error(`No se encontró la escena "${sceneId}" para duplicar.`);
  }
  if (spec.scenes.length >= 20) {
    throw new Error('Se alcanzó el límite máximo de 20 escenas por proyecto.');
  }

  const original = spec.scenes[index]!;
  const clone: StoryboardScene = structuredClone(original);
  const suffix = Date.now().toString(36).slice(-4);
  clone.id = `${original.id}-copy-${suffix}`;
  clone.headline = `${original.headline} (copia)`;
  if (clone.transitionOut.type === 'none') {
    clone.transitionOut = { type: 'slide', durationFrames: 14, sfx: 'whoosh' };
  }

  const next = [...spec.scenes];
  next.splice(index + 1, 0, clone);

  return reindexAndResolve({ ...spec, scenes: next });
}

/**
 * Deletes a scene while guaranteeing at least one scene always remains in the project.
 */
export function deleteScene(spec: VideoProjectSpec, sceneId: string): VideoProjectSpec {
  if (spec.scenes.length <= 1) {
    throw new Error('El proyecto debe conservar al menos una escena.');
  }

  const next = spec.scenes.filter((s) => s.id !== sceneId);
  if (next.length === spec.scenes.length) {
    throw new Error(`No se encontró la escena "${sceneId}" para eliminar.`);
  }

  return reindexAndResolve({ ...spec, scenes: next });
}

/**
 * Independently edits a single scene without losing unrelated fields across the project.
 */
export function updateScene(
  spec: VideoProjectSpec,
  sceneId: string,
  patch: SceneUpdatePatch,
): VideoProjectSpec {
  const idx = spec.scenes.findIndex((s) => s.id === sceneId);
  if (idx === -1) {
    throw new Error(`No se encontró la escena "${sceneId}" para editar.`);
  }

  const current = spec.scenes[idx]!;
  const nextDurationSec = patch.durationSec ?? current.durationSec;
  const nextNarrationText = patch.narrationText ?? current.narration.text;
  const shouldRebuildTimestamps =
    patch.narrationText !== undefined || patch.durationSec !== undefined;

  const updated: StoryboardScene = {
    ...current,
    headline: patch.headline ?? current.headline,
    subheadline: patch.subheadline !== undefined ? patch.subheadline : current.subheadline,
    badge: patch.badge !== undefined ? patch.badge : current.badge,
    visualDescription:
      patch.visualDescription !== undefined ? patch.visualDescription : current.visualDescription,
    durationSec: nextDurationSec,
    template: patch.template ?? current.template,
    highlightWords: patch.highlightWords ?? current.highlightWords,
    subtitlesEnabled: patch.subtitlesEnabled ?? current.subtitlesEnabled,
    narration: {
      ...current.narration,
      text: nextNarrationText,
      wordTimestamps: shouldRebuildTimestamps
        ? generateWordTimestamps(nextNarrationText, nextDurationSec)
        : current.narration.wordTimestamps,
    },
    camera: patch.camera ? { ...current.camera, ...patch.camera } : current.camera,
    transitionOut: patch.transitionOut
      ? { ...current.transitionOut, ...patch.transitionOut }
      : current.transitionOut,
    animations: patch.animations
      ? { ...current.animations, ...patch.animations }
      : current.animations,
    character: patch.character !== undefined ? patch.character : current.character,
    bullets: patch.bullets !== undefined ? patch.bullets : current.bullets,
    comparison: patch.comparison !== undefined ? patch.comparison : current.comparison,
    spotlight: patch.spotlight !== undefined ? patch.spotlight : current.spotlight,
    stats: patch.stats !== undefined ? patch.stats : current.stats,
    cta: patch.cta !== undefined ? patch.cta : current.cta,
  };

  const next = [...spec.scenes];
  next[idx] = updated;

  return reindexAndResolve({ ...spec, scenes: next });
}

const STYLE_TRANSITION_DEFAULTS: Record<VisualStyleId, StoryboardScene['transitionOut']['type']> = {
  'modern-motion': 'slide',
  'cinematic-documentary': 'fade',
  'educational-infographic': 'wipe',
  'illustrated-storytelling': 'clockWipe',
  'commercial-ad': 'flip',
};

const STYLE_ENTRANCE_DEFAULTS: Record<VisualStyleId, StoryboardScene['animations']['entrance']> = {
  'modern-motion': 'maskSweep',
  'cinematic-documentary': 'cinematicFade',
  'educational-infographic': 'parallaxRise',
  'illustrated-storytelling': 'irisReveal',
  'commercial-ad': 'kineticPop',
};

/**
 * Switches the active visual style across the project while keeping all user-edited scenes intact.
 */
export function applyVisualStyleToSpec(
  spec: VideoProjectSpec,
  visualStyle: VisualStyleId,
): VideoProjectSpec {
  const defaultTransition = STYLE_TRANSITION_DEFAULTS[visualStyle];
  const defaultEntrance = STYLE_ENTRANCE_DEFAULTS[visualStyle];

  const scenes = spec.scenes.map((scene, idx) => ({
    ...scene,
    animations: {
      ...scene.animations,
      entrance: defaultEntrance,
    },
    transitionOut:
      idx === spec.scenes.length - 1
        ? { ...scene.transitionOut, type: 'none' as const, durationFrames: 0 }
        : { ...scene.transitionOut, type: defaultTransition, durationFrames: 14 },
  }));

  return reindexAndResolve({
    ...spec,
    meta: {
      ...spec.meta,
      visualStyle,
    },
    scenes,
  });
}

import {
  type StoryboardScene,
  type VideoProjectSpec,
  type WordTimestamp,
} from '../schema/storyboard.schema';

export interface ResolvedSceneTiming {
  sceneId: string;
  order: number;
  durationSec: number;
  durationFrames: number;
  startFrame: number;
  endFrame: number;
  midpointSec: number;
  transitionOutFrames: number;
}

export interface ResolvedTimeline {
  spec: VideoProjectSpec;
  fps: number;
  totalDurationFrames: number;
  totalDurationSec: number;
  scenes: ResolvedSceneTiming[];
}

function wordWeight(word: string): number {
  const base = Math.max(2, word.replace(/[^\p{L}\p{N}]/gu, '').length);
  let pauseBonus = 0;
  if (/[.!?]$/.test(word)) pauseBonus = 3.2;
  else if (/[,;:]$/.test(word)) pauseBonus = 1.6;
  return base + pauseBonus;
}

/**
 * Generates deterministic, monotonic word-level timestamps distributed proportionally
 * across a scene's speech window.
 */
export function generateWordTimestamps(
  text: string,
  durationSec: number,
  startOffsetSec = 0.22,
  endPaddingSec = 0.28,
): WordTimestamp[] {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);

  if (words.length === 0) {
    return [];
  }

  const safeStart = Math.min(startOffsetSec, durationSec * 0.15);
  const safeEnd = Math.max(safeStart + 0.5, durationSec - Math.min(endPaddingSec, durationSec * 0.15));
  const usableWindow = safeEnd - safeStart;

  const weights = words.map(wordWeight);
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);

  let cursor = safeStart;
  return words.map((word, idx) => {
    const share = (weights[idx] ?? 1) / totalWeight;
    const span = usableWindow * share;
    const startSec = Number(cursor.toFixed(3));
    const endSec = Number(
      (idx === words.length - 1 ? safeEnd : Math.min(safeEnd, cursor + span)).toFixed(3),
    );
    cursor += span;
    return {
      word,
      startSec,
      endSec: Math.max(startSec + 0.05, endSec),
    };
  });
}

export function estimateSpeechDurationSec(text: string, wpm: number): number {
  const words = text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  if (words === 0) return 3;
  const rawSeconds = (words / Math.max(90, wpm)) * 60;
  // Add gentle visual breathing margin
  return Number(Math.max(3, rawSeconds + 0.7).toFixed(2));
}

/**
 * Computes exact frame timing for every scene, accounting for measured audio durations
 * (when WAV/MP3 audio is imported) and Remotion TransitionSeries overlap frames.
 */
export function resolveStoryboardTimeline(
  inputSpec: VideoProjectSpec,
  measuredSceneAudioSec: Record<string, number> = {},
): ResolvedTimeline {
  const fps = inputSpec.meta.fps;
  const wpm = inputSpec.audio.speakingRateWpm;
  const sortedScenes = [...inputSpec.scenes].sort((a, b) => a.order - b.order);

  let cursorFrame = 0;
  const resolvedTimings: ResolvedSceneTiming[] = [];
  const updatedScenes: StoryboardScene[] = [];

  for (let i = 0; i < sortedScenes.length; i += 1) {
    const scene = sortedScenes[i]!;
    const isLast = i === sortedScenes.length - 1;
    const measuredAudio = measuredSceneAudioSec[scene.id];

    const speechEstimate = estimateSpeechDurationSec(scene.narration.text, wpm);
    const effectiveDurationSec =
      typeof measuredAudio === 'number' && measuredAudio > 0
        ? Number(Math.max(scene.durationSec, measuredAudio + 0.45).toFixed(2))
        : Number(Math.max(scene.durationSec, speechEstimate).toFixed(2));

    const durationFrames = Math.max(fps * 2, Math.round(effectiveDurationSec * fps));
    const rawTransitionFrames =
      isLast || scene.transitionOut.type === 'none' ? 0 : scene.transitionOut.durationFrames;
    const transitionOutFrames = Math.min(rawTransitionFrames, Math.floor(durationFrames * 0.3));

    const wordTimestamps =
      scene.narration.wordTimestamps.length > 0
        ? scene.narration.wordTimestamps
        : generateWordTimestamps(scene.narration.text, effectiveDurationSec);

    const startFrame = cursorFrame;
    const endFrame = startFrame + durationFrames;
    const midpointSec = Number(((startFrame + durationFrames * 0.52) / fps).toFixed(2));

    resolvedTimings.push({
      sceneId: scene.id,
      order: scene.order,
      durationSec: effectiveDurationSec,
      durationFrames,
      startFrame,
      endFrame,
      midpointSec,
      transitionOutFrames,
    });

    updatedScenes.push({
      ...scene,
      durationSec: effectiveDurationSec,
      durationFrames,
      narration: {
        ...scene.narration,
        wordTimestamps,
      },
      transitionOut: {
        ...scene.transitionOut,
        durationFrames: transitionOutFrames,
      },
    });

    cursorFrame = endFrame - transitionOutFrames;
  }

  const totalDurationFrames = Math.max(
    1,
    resolvedTimings.length > 0
      ? resolvedTimings[resolvedTimings.length - 1]!.endFrame
      : fps * 5,
  );
  const totalDurationSec = Number((totalDurationFrames / fps).toFixed(2));

  return {
    spec: {
      ...inputSpec,
      scenes: updatedScenes,
    },
    fps,
    totalDurationFrames,
    totalDurationSec,
    scenes: resolvedTimings,
  };
}

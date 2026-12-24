import React from 'react';
import { Composition } from 'remotion';
import { resolveStoryboardTimeline } from '../core/timeline/sync-engine';
import {
  FotoAprendizajeDemo,
  type FotoAprendizajeDemoProps,
} from './compositions/FotoAprendizajeDemo';
import {
  StoryboardReel,
  type StoryboardReelProps,
} from './compositions/StoryboardReel';
import {
  AnimaticReel,
  type AnimaticReelProps,
} from './compositions/AnimaticReel';
import { DEFAULT_STORYBOARD_SPEC } from './compositions/default-storyboard';
import { brandConfig } from './theme/brand';

export const DEMO_COMPOSITION_ID = 'FotoAprendizajeDemo';
export const STORYBOARD_COMPOSITION_ID = 'StoryboardReel';
export const ANIMATIC_COMPOSITION_ID = 'AnimaticReel';
export const ANIMATIC_FPS = 15;
export const ANIMATIC_WIDTH = 540;
export const ANIMATIC_HEIGHT = 960;

// Stage 1 Demo: 90 (Scene 1) + 105 (Scene 2) - transition overlap (15) = 180 frames (6.0s at 30 fps)
export const DEMO_DURATION_IN_FRAMES =
  90 + 105 - brandConfig.animation.transitionDurationFrames;

const defaultTimeline = resolveStoryboardTimeline(DEFAULT_STORYBOARD_SPEC);
const defaultAnimaticTimeline = resolveStoryboardTimeline({
  ...DEFAULT_STORYBOARD_SPEC,
  meta: { ...DEFAULT_STORYBOARD_SPEC.meta, fps: ANIMATIC_FPS },
});

export const RemotionRoot: React.FC = () => {
  const stage1Props: FotoAprendizajeDemoProps = {
    brand: brandConfig,
    headline: 'FotoAprendizaje Motion AI',
    subtitle: brandConfig.brand.tagline,
    stageLabel: 'ETAPA 1 · DEMO 9:16',
  };

  const stage2Props: StoryboardReelProps = {
    spec: DEFAULT_STORYBOARD_SPEC,
    brand: brandConfig,
  };

  const stage3AnimaticProps: AnimaticReelProps = {
    spec: DEFAULT_STORYBOARD_SPEC,
    brand: brandConfig,
    showDirectorGuides: true,
  };

  return (
    <>
      {/* Stage 1 preserved demo composition */}
      <Composition
        id={DEMO_COMPOSITION_ID}
        component={FotoAprendizajeDemo}
        durationInFrames={DEMO_DURATION_IN_FRAMES}
        fps={brandConfig.video.fps}
        width={brandConfig.video.width}
        height={brandConfig.video.height}
        defaultProps={stage1Props}
      />

      {/* Stage 2 dynamic storyboard composition */}
      <Composition
        id={STORYBOARD_COMPOSITION_ID}
        component={StoryboardReel}
        durationInFrames={defaultTimeline.totalDurationFrames}
        fps={defaultTimeline.fps}
        width={DEFAULT_STORYBOARD_SPEC.meta.width}
        height={DEFAULT_STORYBOARD_SPEC.meta.height}
        defaultProps={stage2Props}
        calculateMetadata={({ props }) => {
          const computed = resolveStoryboardTimeline(props.spec);
          return {
            durationInFrames: computed.totalDurationFrames,
            fps: computed.fps,
            width: props.spec.meta.width,
            height: props.spec.meta.height,
          };
        }}
      />

      {/* Stage 3 fast draft animatic composition (540x960 @ 15fps) */}
      <Composition
        id={ANIMATIC_COMPOSITION_ID}
        component={AnimaticReel}
        durationInFrames={defaultAnimaticTimeline.totalDurationFrames}
        fps={ANIMATIC_FPS}
        width={ANIMATIC_WIDTH}
        height={ANIMATIC_HEIGHT}
        defaultProps={stage3AnimaticProps}
        calculateMetadata={({ props }) => {
          const computed = resolveStoryboardTimeline({
            ...props.spec,
            meta: { ...props.spec.meta, fps: ANIMATIC_FPS },
          });
          return {
            durationInFrames: computed.totalDurationFrames,
            fps: ANIMATIC_FPS,
            width: ANIMATIC_WIDTH,
            height: ANIMATIC_HEIGHT,
          };
        }}
      />
    </>
  );
};

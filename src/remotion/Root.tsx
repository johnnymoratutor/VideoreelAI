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
import {
  Cinematic3DReel,
  type Cinematic3DReelProps,
} from './compositions/Cinematic3DReel';
import { HybridPixarReel } from './compositions/HybridPixarReel';
import {
  PixarTrianguloMasterReel,
  PIXAR_TRIANGULO_MASTER_DURATION_FRAMES,
} from './compositions/PixarTrianguloMasterReel';
import {
  PixarRetoqueMasterReel,
  PIXAR_RETOQUE_MASTER_DURATION_FRAMES,
} from './compositions/PixarRetoqueMasterReel';
import {
  RetoquePiel3DOriginalReel,
  RETOQUE_PIEL_3D_ORIGINAL_DURATION_FRAMES,
} from './compositions/RetoquePiel3DOriginalReel';
import { DEFAULT_STORYBOARD_SPEC } from './compositions/default-storyboard';
import { DEFAULT_3D_PROTOTYPE_SPEC } from './compositions/default-3d-prototype';
import { DEFAULT_HYBRID_PIXAR_SPEC } from './compositions/default-hybrid-pixar';
import { brandConfig } from './theme/brand';

export const DEMO_COMPOSITION_ID = 'FotoAprendizajeDemo';
export const STORYBOARD_COMPOSITION_ID = 'StoryboardReel';
export const ANIMATIC_COMPOSITION_ID = 'AnimaticReel';
export const CINEMATIC_3D_COMPOSITION_ID = 'Cinematic3DReel';
export const HYBRID_PIXAR_COMPOSITION_ID = 'HybridPixarReel';
export const PIXAR_TRIANGULO_MASTER_ID = 'PixarTrianguloMasterReel';
export const PIXAR_RETOQUE_MASTER_ID = 'PixarRetoqueMasterReel';
export const RETOQUE_PIEL_3D_ORIGINAL_ID = 'RetoquePiel3DOriginalReel';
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
          const fpsScale = ANIMATIC_FPS / Math.max(1, props.spec.meta.fps);
          const computed = resolveStoryboardTimeline({
            ...props.spec,
            meta: { ...props.spec.meta, fps: ANIMATIC_FPS },
            scenes: props.spec.scenes.map((sc) => ({
              ...sc,
              transitionOut: {
                ...sc.transitionOut,
                durationFrames: Math.max(
                  sc.transitionOut.type === 'none' ? 0 : 4,
                  Math.round(sc.transitionOut.durationFrames * fpsScale),
                ),
              },
            })),
          });
          return {
            durationInFrames: computed.totalDurationFrames,
            fps: ANIMATIC_FPS,
            width: ANIMATIC_WIDTH,
            height: ANIMATIC_HEIGHT,
          };
        }}
      />
      {/* Stage 5 Cinematic 3D stylized production composition (1080x1920 @ 30fps) */}
      <Composition
        id={CINEMATIC_3D_COMPOSITION_ID}
        component={Cinematic3DReel}
        durationInFrames={Math.max(
          30,
          Math.round(
            DEFAULT_3D_PROTOTYPE_SPEC.meta.totalDurationSec *
              DEFAULT_3D_PROTOTYPE_SPEC.meta.fps,
          ),
        )}
        fps={DEFAULT_3D_PROTOTYPE_SPEC.meta.fps}
        width={DEFAULT_3D_PROTOTYPE_SPEC.meta.width}
        height={DEFAULT_3D_PROTOTYPE_SPEC.meta.height}
        defaultProps={{ spec: DEFAULT_3D_PROTOTYPE_SPEC }}
        calculateMetadata={({ props }) => ({
          durationInFrames: Math.max(
            30,
            Math.round(props.spec.meta.totalDurationSec * props.spec.meta.fps),
          ),
          fps: props.spec.meta.fps,
          width: props.spec.meta.width,
          height: props.spec.meta.height,
        })}
      />

      {/* Stage 5B Hybrid Pixar-Veo + FotoAprendizaje Motion AI composition (1080x1920 @ 30fps) */}
      <Composition
        id={HYBRID_PIXAR_COMPOSITION_ID}
        component={HybridPixarReel}
        durationInFrames={Math.max(
          30,
          Math.round(
            DEFAULT_HYBRID_PIXAR_SPEC.meta.totalDurationSec *
              DEFAULT_HYBRID_PIXAR_SPEC.meta.fps,
          ),
        )}
        fps={DEFAULT_HYBRID_PIXAR_SPEC.meta.fps}
        width={DEFAULT_HYBRID_PIXAR_SPEC.meta.width}
        height={DEFAULT_HYBRID_PIXAR_SPEC.meta.height}
        defaultProps={{ spec: DEFAULT_HYBRID_PIXAR_SPEC }}
        calculateMetadata={({ props }) => ({
          durationInFrames: Math.max(
            30,
            Math.round(props.spec.meta.totalDurationSec * props.spec.meta.fps),
          ),
          fps: props.spec.meta.fps,
          width: props.spec.meta.width,
          height: props.spec.meta.height,
        })}
      />

      {/* Final Pixar Veo + ElevenLabs Exposure Triangle Master Composition (45s @ 1080x1920 30fps) */}
      <Composition
        id={PIXAR_TRIANGULO_MASTER_ID}
        component={PixarTrianguloMasterReel}
        durationInFrames={PIXAR_TRIANGULO_MASTER_DURATION_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          audioSrc: 'audio/reel-pixar-triangulo-elevenlabs-master.mp3',
        }}
      />

      {/* Reel #3 (100% Free Local US$0): Pixar + Live Photoshop Motion Graphics Retoque de Piel (55.2s @ 1080x1920 30fps) */}
      <Composition
        id={PIXAR_RETOQUE_MASTER_ID}
        component={PixarRetoqueMasterReel}
        durationInFrames={PIXAR_RETOQUE_MASTER_DURATION_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          audioSrc: 'audio/reel-pixar-retoque-master.mp3',
        }}
      />

      {/* Brand-New From-Scratch Full-Bleed 9:16 3D Retoque de Piel Reel synced to emailed Voz retoque.mp3 */}
      <Composition
        id={RETOQUE_PIEL_3D_ORIGINAL_ID}
        component={RetoquePiel3DOriginalReel}
        durationInFrames={RETOQUE_PIEL_3D_ORIGINAL_DURATION_FRAMES}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          audioSrc: 'audio/reel-retoque-3d-v2-master.mp3',
        }}
      />
    </>
  );
};

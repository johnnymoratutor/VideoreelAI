import React from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import {
  type SceneEntrance,
  type SceneExit,
} from '../../../core/schema/storyboard.schema';
import { resolveBrandSpring } from '../../theme/brand';

export interface MotionSceneEnvelopeProps {
  brand: BrandConfig;
  entrance?: SceneEntrance;
  exit?: SceneExit;
  speed?: number;
  children: React.ReactNode;
}

/**
 * Applies fluid entrance AND exit animations around each scene so cuts feel choreographed
 * rather than static slides.
 */
export const MotionSceneEnvelope: React.FC<MotionSceneEnvelopeProps> = ({
  brand,
  entrance = 'maskSweep',
  exit = 'fadeOut',
  speed = 1,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const springCfg = resolveBrandSpring(brand);

  const enterP = spring({
    frame: Math.round(frame * speed),
    fps,
    config: springCfg,
  });

  // Exit phase during last 12 frames (when exit !== 'none')
  const exitWindow = 12;
  const framesLeft = durationInFrames - 1 - frame;
  const exitProgress =
    exit === 'none' || framesLeft > exitWindow
      ? 0
      : Easing.in(Easing.cubic)(1 - Math.max(0, framesLeft) / exitWindow);

  let opacity = 1;
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let clipPath: string | undefined;

  switch (entrance) {
    case 'maskSweep': {
      const right = interpolate(enterP, [0, 1], [18, 0]);
      clipPath = `inset(0% ${right.toFixed(1)}% 0% 0%)`;
      opacity = interpolate(enterP, [0, 0.35, 1], [0.2, 1, 1]);
      break;
    }
    case 'kineticPop':
      scale = interpolate(enterP, [0, 1], [0.92, 1]);
      opacity = enterP;
      break;
    case 'parallaxRise':
      ty = interpolate(enterP, [0, 1], [42, 0]);
      opacity = enterP;
      break;
    case 'irisReveal': {
      const radius = interpolate(enterP, [0, 1], [28, 120]);
      clipPath = `circle(${radius.toFixed(1)}% at 50% 48%)`;
      opacity = interpolate(enterP, [0, 0.4, 1], [0.3, 1, 1]);
      break;
    }
    case 'cinematicFade':
      opacity = enterP;
      scale = interpolate(enterP, [0, 1], [1.03, 1]);
      break;
  }

  if (exitProgress > 0) {
    switch (exit) {
      case 'fadeOut':
        opacity *= 1 - exitProgress * 0.85;
        break;
      case 'slideLeftOut':
        tx -= exitProgress * 95;
        opacity *= 1 - exitProgress * 0.7;
        break;
      case 'zoomOutFade':
        scale *= 1 - exitProgress * 0.08;
        opacity *= 1 - exitProgress * 0.85;
        break;
      case 'maskClose': {
        const inset = exitProgress * 22;
        clipPath = `inset(${inset.toFixed(1)}% 0% ${inset.toFixed(1)}% 0%)`;
        opacity *= 1 - exitProgress * 0.6;
        break;
      }
    }
  }

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
        clipPath,
        WebkitClipPath: clipPath,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

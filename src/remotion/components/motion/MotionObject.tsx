import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { resolveBrandSpring } from '../../theme/brand';

export interface MotionObjectProps {
  brand: BrandConfig;
  animationIn?: 'fadeUp' | 'popScale' | 'slideLeft' | 'slideRight' | 'tiltIn';
  idleMotion?: 'none' | 'float' | 'pulse' | 'kenBurns';
  delayFrames?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * Declarative motion wrapper combining spring entrance physics with organic idle motion.
 */
export const MotionObject: React.FC<MotionObjectProps> = ({
  brand,
  animationIn = 'fadeUp',
  idleMotion = 'none',
  delayFrames = 0,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const springCfg = resolveBrandSpring(brand);

  const localFrame = Math.max(0, frame - delayFrames);
  const p = spring({ frame: localFrame, fps, config: springCfg });

  let tx = 0;
  let ty = 0;
  let scale = 1;
  let rotate = 0;

  switch (animationIn) {
    case 'fadeUp':
      ty = interpolate(p, [0, 1], [48, 0]);
      break;
    case 'popScale':
      scale = interpolate(p, [0, 1], [0.76, 1]);
      break;
    case 'slideLeft':
      tx = interpolate(p, [0, 1], [86, 0]);
      break;
    case 'slideRight':
      tx = interpolate(p, [0, 1], [-86, 0]);
      break;
    case 'tiltIn':
      ty = interpolate(p, [0, 1], [38, 0]);
      scale = interpolate(p, [0, 1], [0.9, 1]);
      rotate = interpolate(p, [0, 1], [-4.5, 0]);
      break;
  }

  // Add subtle continuous idle motion once settled
  if (idleMotion === 'float') {
    ty += Math.sin((frame + delayFrames) / 16) * 7 * p;
  } else if (idleMotion === 'pulse') {
    scale *= 1 + Math.sin((frame + delayFrames) / 14) * 0.022 * p;
  } else if (idleMotion === 'kenBurns') {
    const progress = frame / Math.max(1, durationInFrames - 1);
    scale *= interpolate(progress, [0, 1], [1, 1.07]);
  }

  return (
    <div
      style={{
        opacity: p,
        transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${rotate.toFixed(2)}deg)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

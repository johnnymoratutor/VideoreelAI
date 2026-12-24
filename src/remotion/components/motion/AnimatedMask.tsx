import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { resolveBrandSpring } from '../../theme/brand';

export type MaskShape = 'sweepRight' | 'sweepUp' | 'irisCircle' | 'diagonalCurtain';

export interface AnimatedMaskProps {
  brand: BrandConfig;
  shape?: MaskShape;
  delayFrames?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * CodeArt-style animated CSS clip-path mask reveal for headlines, cards, and media frames.
 */
export const AnimatedMask: React.FC<AnimatedMaskProps> = ({
  brand,
  shape = 'sweepRight',
  delayFrames = 0,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const springCfg = resolveBrandSpring(brand);

  const p = spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: springCfg,
  });

  let clipPath = 'inset(0% 0% 0% 0%)';
  if (shape === 'sweepRight') {
    const rightPct = interpolate(p, [0, 1], [100, 0]);
    clipPath = `inset(0% ${rightPct.toFixed(1)}% 0% 0%)`;
  } else if (shape === 'sweepUp') {
    const topPct = interpolate(p, [0, 1], [100, 0]);
    clipPath = `inset(${topPct.toFixed(1)}% 0% 0% 0%)`;
  } else if (shape === 'irisCircle') {
    const radius = interpolate(p, [0, 1], [0, 115]);
    clipPath = `circle(${radius.toFixed(1)}% at 50% 50%)`;
  } else if (shape === 'diagonalCurtain') {
    const x1 = interpolate(p, [0, 1], [0, 130]);
    const x2 = interpolate(p, [0, 1], [-25, 115]);
    clipPath = `polygon(0% 0%, ${x1.toFixed(1)}% 0%, ${x2.toFixed(1)}% 100%, 0% 100%)`;
  }

  return (
    <div
      style={{
        clipPath,
        WebkitClipPath: clipPath,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

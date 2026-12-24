import React from 'react';
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

export interface ParallaxLayerProps {
  /** Negative values move slower (background depth); positive values move faster (foreground depth). */
  depth?: number;
  driftX?: number;
  driftY?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * Multi-depth parallax layer giving scenes genuine spatial motion rather than flat slide layering.
 */
export const ParallaxLayer: React.FC<ParallaxLayerProps> = ({
  depth = 0.35,
  driftX = 28,
  driftY = 36,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = Easing.inOut(Easing.sin)(frame / Math.max(1, durationInFrames - 1));

  const tx = interpolate(progress, [0, 1], [-driftX * depth, driftX * depth]);
  const ty = interpolate(progress, [0, 1], [driftY * depth, -driftY * depth]);

  return (
    <div
      style={{
        transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`,
        willChange: 'transform',
        ...style,
      }}
    >
      {children}
    </div>
  );
};

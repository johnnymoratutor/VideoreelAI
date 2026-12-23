import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../core/schema/brand.schema';

interface AnimatedBackdropProps {
  brand: BrandConfig;
}

export const AnimatedBackdrop: React.FC<AnimatedBackdropProps> = ({ brand }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const progress = frame / Math.max(1, durationInFrames - 1);
  const orb1X = interpolate(progress, [0, 1], [-80, 90]);
  const orb1Y = interpolate(progress, [0, 1], [-40, 120]);
  const orb2X = interpolate(progress, [0, 1], [110, -70]);
  const orb2Y = interpolate(progress, [0, 1], [90, -80]);
  const gridShift = interpolate(progress, [0, 1], [0, -64]);

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(155deg, ${brand.colors.gradientFrom} 0%, ${brand.colors.gradientVia} 52%, ${brand.colors.gradientTo} 100%)`,
        overflow: 'hidden',
      }}
    >
      {/* Subtle geometric studio grid */}
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${brand.colors.surfaceBorder} 1px, transparent 1px), linear-gradient(90deg, ${brand.colors.surfaceBorder} 1px, transparent 1px)`,
          backgroundSize: '96px 96px',
          opacity: 0.22,
          transform: `translateY(${gridShift}px)`,
        }}
      />

      {/* Primary cyan bokeh light */}
      <div
        style={{
          position: 'absolute',
          top: 160,
          left: -120,
          width: 640,
          height: 640,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${brand.colors.primary}55 0%, transparent 70%)`,
          transform: `translate(${orb1X}px, ${orb1Y}px)`,
        }}
      />

      {/* Golden-hour amber accent glow */}
      <div
        style={{
          position: 'absolute',
          bottom: 220,
          right: -140,
          width: 680,
          height: 680,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${brand.colors.accent}44 0%, transparent 70%)`,
          transform: `translate(${orb2X}px, ${orb2Y}px)`,
        }}
      />

      {/* Optional dev safe-zone overlay */}
      {brand.safeZones.showGuidesInDev ? (
        <div
          style={{
            position: 'absolute',
            top: brand.safeZones.top,
            bottom: brand.safeZones.bottom,
            left: brand.safeZones.left,
            right: brand.safeZones.right,
            border: `2px dashed ${brand.colors.accent}`,
            pointerEvents: 'none',
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

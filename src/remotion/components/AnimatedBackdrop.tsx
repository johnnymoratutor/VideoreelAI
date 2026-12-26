import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../core/schema/brand.schema';

interface AnimatedBackdropProps {
  brand: BrandConfig;
}

const BOKEH_PARTICLES = [
  { x: 140, y: 1620, size: 14, speed: 1.1, phase: 0.2, accent: false },
  { x: 320, y: 1180, size: 22, speed: 0.85, phase: 1.4, accent: true },
  { x: 540, y: 1750, size: 12, speed: 1.35, phase: 2.1, accent: false },
  { x: 760, y: 1320, size: 26, speed: 0.72, phase: 0.9, accent: true },
  { x: 920, y: 1580, size: 16, speed: 1.05, phase: 3.0, accent: false },
  { x: 220, y: 740, size: 18, speed: 0.9, phase: 1.9, accent: true },
  { x: 840, y: 680, size: 15, speed: 1.2, phase: 2.7, accent: false },
  { x: 460, y: 420, size: 20, speed: 0.8, phase: 0.5, accent: true },
] as const;

export const AnimatedBackdrop: React.FC<AnimatedBackdropProps> = ({ brand }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const progress = frame / Math.max(1, durationInFrames - 1);
  const orb1X = interpolate(progress, [0, 1], [-90, 110]);
  const orb1Y = interpolate(progress, [0, 1], [-50, 140]);
  const orb2X = interpolate(progress, [0, 1], [120, -90]);
  const orb2Y = interpolate(progress, [0, 1], [100, -110]);
  const gridShift = interpolate(progress, [0, 1], [0, -96]);
  const ringRot = interpolate(progress, [0, 1], [0, 42]);
  const sheenX = interpolate((frame % 180) / 180, [0, 1], [-520, 1480]);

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
          opacity: 0.24,
          transform: `translateY(${gridShift}px)`,
        }}
      />

      {/* Slow ambient optical lens ring in background */}
      <svg
        width="980"
        height="980"
        viewBox="0 0 980 980"
        fill="none"
        style={{
          position: 'absolute',
          top: 470,
          left: 50,
          opacity: 0.14,
          transform: `rotate(${ringRot.toFixed(2)}deg)`,
        }}
      >
        <circle
          cx="490"
          cy="490"
          r="420"
          stroke={brand.colors.primary}
          strokeWidth="2"
          strokeDasharray="24 18"
        />
        <circle
          cx="490"
          cy="490"
          r="330"
          stroke={brand.colors.accent}
          strokeWidth="1.5"
          strokeDasharray="8 16"
        />
      </svg>

      {/* Primary cyan bokeh light */}
      <div
        style={{
          position: 'absolute',
          top: 140,
          left: -130,
          width: 680,
          height: 680,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${brand.colors.primary}5A 0%, transparent 70%)`,
          transform: `translate(${orb1X}px, ${orb1Y}px)`,
        }}
      />

      {/* Golden-hour amber accent glow */}
      <div
        style={{
          position: 'absolute',
          bottom: 200,
          right: -150,
          width: 720,
          height: 720,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${brand.colors.accent}4C 0%, transparent 70%)`,
          transform: `translate(${orb2X}px, ${orb2Y}px)`,
        }}
      />

      {/* Sweeping diagonal studio light beam */}
      <div
        style={{
          position: 'absolute',
          top: -200,
          left: 0,
          width: 260,
          height: 2300,
          background: `linear-gradient(90deg, transparent, ${brand.colors.primary}16, transparent)`,
          transform: `translateX(${sheenX.toFixed(1)}px) rotate(18deg)`,
          pointerEvents: 'none',
        }}
      />

      {/* Floating drifting bokeh dust particles */}
      {BOKEH_PARTICLES.map((p, idx) => {
        const dy = -((frame * p.speed * 1.4) % 1920);
        const yPos = ((p.y + dy) % 1920 + 1920) % 1920;
        const xWobble = Math.sin(frame / 28 + p.phase) * 26;
        const alpha = 0.22 + (Math.sin(frame / 18 + p.phase) + 1) * 0.2;
        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: p.x + xWobble,
              top: yPos,
              width: p.size,
              height: p.size,
              borderRadius: '50%',
              backgroundColor: p.accent ? brand.colors.accent : brand.colors.primary,
              opacity: alpha,
              boxShadow: `0 0 ${p.size * 1.6}px ${p.accent ? brand.colors.accent : brand.colors.primary}`,
              pointerEvents: 'none',
            }}
          />
        );
      })}

      {/* Subtle studio vignette */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 45%, transparent 54%, rgba(3, 7, 18, 0.56) 100%)',
          pointerEvents: 'none',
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

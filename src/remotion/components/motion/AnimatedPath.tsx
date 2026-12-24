import React from 'react';
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';

export interface AnimatedPathProps {
  brand: BrandConfig;
  variant?: 'circuit' | 'orbit' | 'connector' | 'diagonal';
  width?: number;
  height?: number;
  delayFrames?: number;
  opacity?: number;
}

/**
 * Vector lines, geometric routes, and animated stroke-dashoffset motion accents.
 */
export const AnimatedPath: React.FC<AnimatedPathProps> = ({
  brand,
  variant = 'circuit',
  width = 960,
  height = 360,
  delayFrames = 4,
  opacity = 0.72,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const localProgress = Math.min(
    1,
    Math.max(0, (frame - delayFrames) / Math.max(18, durationInFrames * 0.48)),
  );
  const eased = Easing.out(Easing.cubic)(localProgress);
  const pulse = 0.55 + Math.sin(frame / 10) * 0.45;

  if (variant === 'connector') {
    const dashOffset = interpolate(eased, [0, 1], [620, 0]);
    const dotY = interpolate(eased, [0, 1], [24, 520]);
    return (
      <svg width="48" height="560" viewBox="0 0 48 560" fill="none" style={{ opacity }}>
        <path
          d="M24 20 V540"
          stroke={brand.colors.primary}
          strokeOpacity="0.22"
          strokeWidth="4"
          strokeDasharray="8 8"
        />
        <path
          d="M24 20 V540"
          stroke={brand.colors.accent}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="620"
          strokeDashoffset={dashOffset}
        />
        <circle cx="24" cy={dotY} r="9" fill={brand.colors.primary} opacity={pulse} />
      </svg>
    );
  }

  if (variant === 'orbit') {
    const rot = interpolate(frame, [0, durationInFrames], [0, 54]);
    return (
      <svg width={width} height={height} viewBox="0 0 420 420" fill="none" style={{ opacity }}>
        <circle
          cx="210"
          cy="210"
          r="172"
          stroke={brand.colors.primary}
          strokeWidth="2"
          strokeDasharray="18 14"
          transform={`rotate(${rot.toFixed(1)} 210 210)`}
        />
        <circle
          cx="210"
          cy="210"
          r="134"
          stroke={brand.colors.accent}
          strokeWidth="2.5"
          strokeDasharray="90 220"
          transform={`rotate(${(-rot * 1.4).toFixed(1)} 210 210)`}
        />
      </svg>
    );
  }

  if (variant === 'diagonal') {
    const dash = interpolate(eased, [0, 1], [1200, 0]);
    return (
      <svg width={width} height={height} viewBox="0 0 1080 340" fill="none" style={{ opacity }}>
        <path
          d="M-40 310 L360 30 L740 240 L1120 18"
          stroke={brand.colors.primary}
          strokeWidth="5"
          strokeDasharray="1200"
          strokeDashoffset={dash}
        />
        <path
          d="M-40 335 L380 55 L750 265 L1120 44"
          stroke={brand.colors.accent}
          strokeWidth="2.5"
          strokeDasharray="1200"
          strokeDashoffset={dash * 1.1}
        />
      </svg>
    );
  }

  // Default CodeArt geometric circuit route
  const dashOffset = interpolate(eased, [0, 1], [1300, 0]);
  return (
    <svg width={width} height={height} viewBox="0 0 960 320" fill="none" style={{ opacity }}>
      <defs>
        <linearGradient id="routeGrad" x1="0" y1="0" x2="960" y2="320" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={brand.colors.primary} />
          <stop offset="55%" stopColor={brand.colors.secondary} />
          <stop offset="100%" stopColor={brand.colors.accent} />
        </linearGradient>
      </defs>
      <path
        d="M24 250 H210 L270 150 H520 L585 82 H930"
        stroke="url(#routeGrad)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="1300"
        strokeDashoffset={dashOffset}
      />
      <circle cx="270" cy="150" r="8" fill={brand.colors.primary} opacity={eased} />
      <circle cx="585" cy="82" r="8" fill={brand.colors.accent} opacity={eased * pulse} />
      <circle cx="930" cy="82" r="6" fill={brand.colors.textPrimary} opacity={eased} />
    </svg>
  );
};

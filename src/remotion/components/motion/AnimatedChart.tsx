import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { type SceneStats } from '../../../core/schema/storyboard.schema';
import { resolveBrandSpring } from '../../theme/brand';

export interface AnimatedChartProps {
  stats: SceneStats;
  brand: BrandConfig;
  delayFrames?: number;
}

/**
 * CodeArt-style animated statistical dashboard card:
 * - Animated KPI counter + circular radial gauge
 * - Staggered rising gradient bars with numeric labels
 */
export const AnimatedChart: React.FC<AnimatedChartProps> = ({
  stats,
  brand,
  delayFrames = 14,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const springCfg = resolveBrandSpring(brand);

  const counterProgress = spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: springCfg,
  });

  const animatedMetric = Math.round(stats.highlightMetric.value * counterProgress);
  const ringCircumference = 2 * Math.PI * 34;
  const ringTarget = Math.min(100, Math.max(12, stats.highlightMetric.value <= 10 ? stats.highlightMetric.value * 25 : stats.highlightMetric.value));
  const ringOffset = interpolate(
    counterProgress,
    [0, 1],
    [ringCircumference, ringCircumference * (1 - ringTarget / 100)],
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        padding: '22px 24px',
        borderRadius: 24,
        backgroundColor: brand.colors.surface,
        border: `1.5px solid ${brand.colors.surfaceBorder}`,
        boxShadow: '0 20px 44px rgba(0, 0, 0, 0.36)',
      }}
    >
      {/* Top KPI header with radial ring */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span
            style={{
              fontFamily: brand.typography.monoFamily,
              fontSize: 17,
              fontWeight: 700,
              letterSpacing: 1.4,
              color: brand.colors.primary,
              textTransform: 'uppercase',
            }}
          >
            {stats.title}
          </span>
          <span
            style={{
              fontFamily: brand.typography.bodyFamily,
              fontSize: 22,
              color: brand.colors.textSecondary,
            }}
          >
            {stats.highlightMetric.label}
          </span>
        </div>

        <div style={{ position: 'relative', width: 84, height: 84, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="84" height="84" viewBox="0 0 84 84" style={{ transform: 'rotate(-90deg)' }}>
            <circle cx="42" cy="42" r="34" stroke="rgba(148,163,184,0.2)" strokeWidth="7" fill="none" />
            <circle
              cx="42"
              cy="42"
              r="34"
              stroke={brand.colors.accent}
              strokeWidth="7"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
            />
          </svg>
          <span
            style={{
              position: 'absolute',
              fontFamily: brand.typography.monoFamily,
              fontWeight: 800,
              fontSize: 22,
              color: brand.colors.textPrimary,
            }}
          >
            {animatedMetric}
            {stats.highlightMetric.suffix}
          </span>
        </div>
      </div>

      {/* Rising horizontal/vertical data bars */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {stats.bars.map((bar, idx) => {
          const barSpring = spring({
            frame: Math.max(0, frame - (delayFrames + 6 + idx * 5)),
            fps,
            config: springCfg,
          });
          const widthPct = Math.max(4, bar.value * barSpring);
          const displayVal = Math.round(bar.value * barSpring);

          return (
            <div key={bar.label} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: brand.typography.monoFamily, fontSize: 18 }}>
                <span style={{ color: brand.colors.textPrimary, fontWeight: 700 }}>{bar.label}</span>
                <span style={{ color: bar.accent ? brand.colors.accent : brand.colors.primary, fontWeight: 800 }}>
                  {displayVal}%
                </span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: 12,
                  borderRadius: 999,
                  backgroundColor: 'rgba(148, 163, 184, 0.16)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${widthPct.toFixed(1)}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: bar.accent
                      ? `linear-gradient(90deg, ${brand.colors.primary}, ${brand.colors.accent})`
                      : `linear-gradient(90deg, ${brand.colors.secondary}, ${brand.colors.primary})`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

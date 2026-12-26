import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { type StoryboardScene } from '../../../core/schema/storyboard.schema';
import { resolveBrandSpring } from '../../theme/brand';
import { AnimatedMask } from '../motion/AnimatedMask';
import { AnimatedPath } from '../motion/AnimatedPath';
import { KineticText } from '../motion/KineticText';

export interface StepsListTemplateProps {
  scene: StoryboardScene;
  brand: BrandConfig;
}

export const StepsListSceneTemplate: React.FC<StepsListTemplateProps> = ({ scene, brand }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const springCfg = resolveBrandSpring(brand);

  const bullets = scene.bullets ?? [];
  const totalSteps = Math.max(1, bullets.length);
  const exactStepFloat = (frame / Math.max(1, durationInFrames)) * totalSteps;
  const activeIndex = Math.min(totalSteps - 1, Math.floor(exactStepFloat));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      {scene.badge ? (
        <AnimatedMask brand={brand} shape="sweepRight" delayFrames={2}>
          <span
            style={{
              display: 'inline-block',
              padding: '10px 22px',
              borderRadius: 999,
              backgroundColor: brand.colors.badgeBg,
              border: `1.5px solid ${brand.colors.primary}66`,
              color: brand.colors.badgeText,
              fontFamily: brand.typography.monoFamily,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: 1.8,
            }}
          >
            {scene.badge}
          </span>
        </AnimatedMask>
      ) : null}

      <KineticText
        text={scene.headline}
        brand={brand}
        highlightWords={scene.highlightWords}
        delayFrames={6}
        fontSize={62}
      />

      {/* Animated SVG route connector + choreographed spotlight step cards */}
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 14, marginTop: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <AnimatedPath brand={brand} variant="connector" delayFrames={10} opacity={0.95} />
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24 }}>
          {bullets.map((item, idx) => {
            const delay = 12 + idx * 12;
            const enter = spring({ frame: Math.max(0, frame - delay), fps, config: springCfg });
            const isCurrent = idx === activeIndex;
            const isDone = idx < activeIndex;
            const localProgress = isDone
              ? 1
              : isCurrent
                ? Math.max(0, Math.min(1, exactStepFloat - idx))
                : 0;
            const cardPulse = isCurrent ? 1.03 + Math.sin(frame / 10) * 0.008 : 0.99;

            return (
              <div
                key={item.title}
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  padding: '26px 28px',
                  borderRadius: 26,
                  backgroundColor: isCurrent
                    ? 'rgba(30, 41, 59, 0.96)'
                    : isDone
                      ? 'rgba(15, 23, 42, 0.88)'
                      : brand.colors.surface,
                  border: `2px solid ${
                    isCurrent
                      ? brand.colors.accent
                      : isDone
                        ? 'rgba(52, 211, 153, 0.5)'
                        : brand.colors.surfaceBorder
                  }`,
                  boxShadow: isCurrent
                    ? `0 22px 50px ${brand.colors.accent}30`
                    : '0 14px 30px rgba(0, 0, 0, 0.28)',
                  opacity: enter * (isCurrent ? 1 : isDone ? 0.92 : 0.74),
                  transform: `translateX(${interpolate(enter, [0, 1], [84, 0]).toFixed(1)}px) scale(${cardPulse.toFixed(3)})`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
                  <div
                    style={{
                      minWidth: 70,
                      height: 70,
                      borderRadius: 20,
                      background: isDone
                        ? 'linear-gradient(135deg, #10B981, #34D399)'
                        : isCurrent
                          ? `linear-gradient(135deg, ${brand.colors.accent}, ${brand.colors.primary})`
                          : `linear-gradient(135deg, ${brand.colors.primary}, ${brand.colors.secondary})`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: brand.typography.monoFamily,
                      fontWeight: 800,
                      fontSize: 28,
                      color: '#090D16',
                      boxShadow: isCurrent ? `0 0 22px ${brand.colors.accent}66` : 'none',
                    }}
                  >
                    {isDone ? '✓' : String(idx + 1).padStart(2, '0')}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div
                      style={{
                        fontFamily: brand.typography.headingFamily,
                        fontWeight: 800,
                        fontSize: 32,
                        color: brand.colors.textPrimary,
                      }}
                    >
                      {item.title}
                    </div>
                    <div
                      style={{
                        fontFamily: brand.typography.bodyFamily,
                        fontWeight: brand.typography.bodyWeight,
                        fontSize: 26,
                        lineHeight: 1.28,
                        color: brand.colors.textSecondary,
                      }}
                    >
                      {item.detail}
                    </div>
                  </div>
                </div>

                {/* Live step progress fill bar synced to scene timeline */}
                <div
                  style={{
                    width: '100%',
                    height: 5,
                    borderRadius: 999,
                    backgroundColor: 'rgba(148, 163, 184, 0.16)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.round(localProgress * 100)}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: isDone
                        ? '#34D399'
                        : `linear-gradient(90deg, ${brand.colors.primary}, ${brand.colors.accent})`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

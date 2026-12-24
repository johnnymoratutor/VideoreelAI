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
  const activeIndex = Math.min(
    Math.max(0, bullets.length - 1),
    Math.floor((frame / Math.max(1, durationInFrames)) * Math.max(1, bullets.length)),
  );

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

      {/* Animated SVG route connector + progressive step cards */}
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 12, marginTop: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <AnimatedPath brand={brand} variant="connector" delayFrames={10} opacity={0.9} />
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 24 }}>
          {bullets.map((item, idx) => {
            const delay = 14 + idx * 13;
            const enter = spring({ frame: Math.max(0, frame - delay), fps, config: springCfg });
            const isCurrent = idx === activeIndex;

            return (
              <div
                key={item.title}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 22,
                  padding: '26px 28px',
                  borderRadius: 26,
                  backgroundColor: isCurrent ? 'rgba(30, 41, 59, 0.94)' : brand.colors.surface,
                  border: `2px solid ${isCurrent ? brand.colors.accent : brand.colors.surfaceBorder}`,
                  boxShadow: isCurrent
                    ? `0 20px 44px ${brand.colors.accent}24`
                    : '0 14px 30px rgba(0, 0, 0, 0.28)',
                  opacity: enter,
                  transform: `translateX(${interpolate(enter, [0, 1], [76, 0])}px) scale(${isCurrent ? 1.02 : 1})`,
                }}
              >
                <div
                  style={{
                    minWidth: 70,
                    height: 70,
                    borderRadius: 20,
                    background: isCurrent
                      ? `linear-gradient(135deg, ${brand.colors.accent}, ${brand.colors.primary})`
                      : `linear-gradient(135deg, ${brand.colors.primary}, ${brand.colors.secondary})`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: brand.typography.monoFamily,
                    fontWeight: 800,
                    fontSize: 28,
                    color: '#090D16',
                  }}
                >
                  {String(idx + 1).padStart(2, '0')}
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
            );
          })}
        </div>
      </div>
    </div>
  );
};

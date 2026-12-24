import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { type StoryboardScene } from '../../../core/schema/storyboard.schema';
import { resolveBrandSpring } from '../../theme/brand';
import { KineticText } from '../motion/KineticText';
import { MotionObject } from '../motion/MotionObject';

export interface ComparisonTemplateProps {
  scene: StoryboardScene;
  brand: BrandConfig;
}

export const ComparisonSceneTemplate: React.FC<ComparisonTemplateProps> = ({ scene, brand }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const springCfg = resolveBrandSpring(brand);

  const comp = scene.comparison ?? {
    leftLabel: 'ANTES',
    leftTitle: 'Sin técnica',
    leftPoints: ['Encuadre improvisado'],
    rightLabel: 'DESPUÉS',
    rightTitle: 'Con método',
    rightPoints: ['Encuadre limpio y dirigido'],
  };

  const dividerGrow = spring({ frame: Math.max(0, frame - 18), fps, config: springCfg });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      {scene.badge ? (
        <MotionObject brand={brand} animationIn="fadeUp" delayFrames={2}>
          <span
            style={{
              display: 'inline-block',
              padding: '10px 22px',
              borderRadius: 999,
              backgroundColor: 'rgba(245, 158, 11, 0.16)',
              border: `1.5px solid ${brand.colors.accent}88`,
              color: brand.colors.accent,
              fontFamily: brand.typography.monoFamily,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: 1.8,
            }}
          >
            {scene.badge}
          </span>
        </MotionObject>
      ) : null}

      <KineticText
        text={scene.headline}
        brand={brand}
        highlightWords={scene.highlightWords}
        delayFrames={6}
        fontSize={64}
      />

      {/* Top card: Avoid / Before */}
      <MotionObject brand={brand} animationIn="slideRight" delayFrames={12}>
        <div
          style={{
            padding: '28px 32px',
            borderRadius: 28,
            backgroundColor: 'rgba(69, 10, 10, 0.56)',
            border: '2px solid rgba(248, 113, 113, 0.55)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span
              style={{
                fontFamily: brand.typography.monoFamily,
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: 2,
                color: '#FCA5A5',
              }}
            >
              ✕ {comp.leftLabel}
            </span>
            <span
              style={{
                fontFamily: brand.typography.headingFamily,
                fontSize: 32,
                fontWeight: 800,
                color: '#FEF2F2',
              }}
            >
              {comp.leftTitle}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {comp.leftPoints.map((pt) => (
              <div
                key={pt}
                style={{
                  fontFamily: brand.typography.bodyFamily,
                  fontSize: 28,
                  color: '#FECACA',
                }}
              >
                • {pt}
              </div>
            ))}
          </div>
        </div>
      </MotionObject>

      {/* Animated VS divider */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <div
          style={{
            flex: 1,
            height: 3,
            background: `linear-gradient(90deg, transparent, ${brand.colors.primary})`,
            transform: `scaleX(${dividerGrow})`,
            transformOrigin: 'left center',
          }}
        />
        <div
          style={{
            padding: '8px 22px',
            borderRadius: 999,
            backgroundColor: brand.colors.accent,
            color: '#090D16',
            fontFamily: brand.typography.monoFamily,
            fontWeight: 800,
            fontSize: 22,
            transform: `scale(${interpolate(dividerGrow, [0, 1], [0.6, 1])})`,
          }}
        >
          VS
        </div>
        <div
          style={{
            flex: 1,
            height: 3,
            background: `linear-gradient(90deg, ${brand.colors.accent}, transparent)`,
            transform: `scaleX(${dividerGrow})`,
            transformOrigin: 'right center',
          }}
        />
      </div>

      {/* Bottom card: Do This / After */}
      <MotionObject brand={brand} animationIn="slideLeft" delayFrames={22}>
        <div
          style={{
            padding: '28px 32px',
            borderRadius: 28,
            backgroundColor: 'rgba(6, 78, 59, 0.56)',
            border: '2px solid rgba(52, 211, 153, 0.65)',
            boxShadow: '0 22px 45px rgba(16, 185, 129, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span
              style={{
                fontFamily: brand.typography.monoFamily,
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: 2,
                color: '#6EE7B7',
              }}
            >
              ✓ {comp.rightLabel}
            </span>
            <span
              style={{
                fontFamily: brand.typography.headingFamily,
                fontSize: 32,
                fontWeight: 800,
                color: '#ECFDF5',
              }}
            >
              {comp.rightTitle}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {comp.rightPoints.map((pt) => (
              <div
                key={pt}
                style={{
                  fontFamily: brand.typography.bodyFamily,
                  fontSize: 28,
                  color: '#D1FAE5',
                }}
              >
                ✓ {pt}
              </div>
            ))}
          </div>
        </div>
      </MotionObject>
    </div>
  );
};

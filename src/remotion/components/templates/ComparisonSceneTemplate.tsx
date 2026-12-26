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
  const { fps, durationInFrames } = useVideoConfig();
  const springCfg = resolveBrandSpring(brand);

  const comp = scene.comparison ?? {
    leftLabel: 'ANTES',
    leftTitle: 'Sin técnica',
    leftPoints: ['Encuadre improvisado'],
    rightLabel: 'DESPUÉS',
    rightTitle: 'Con método',
    rightPoints: ['Encuadre limpio y dirigido'],
  };

  // True Beat A -> Beat B choreography synced to midpoint of narration
  const beatBStart = Math.max(24, Math.floor(durationInFrames * 0.42));
  const dividerGrow = spring({ frame: Math.max(0, frame - 16), fps, config: springCfg });
  const beatBReveal = spring({ frame: Math.max(0, frame - beatBStart), fps, config: { damping: 14, stiffness: 120 } });
  const vsPulse = 1 + Math.sin(frame / 9) * 0.06;
  const beforeRecede = interpolate(beatBReveal, [0, 1], [1, 0.84]);
  const proSheenX = interpolate(beatBReveal, [0, 1], [-260, 1080]);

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

      {/* Beat A: Top card (Avoid / Before) */}
      <MotionObject brand={brand} animationIn="slideRight" delayFrames={10}>
        <div
          style={{
            padding: '28px 32px',
            borderRadius: 28,
            backgroundColor: 'rgba(69, 10, 10, 0.58)',
            border: '2px solid rgba(248, 113, 113, 0.6)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            opacity: beforeRecede,
            transform: `scale(${interpolate(beatBReveal, [0, 1], [1.01, 0.98]).toFixed(3)})`,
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

      {/* Animated pulsing VS energy divider */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <div
          style={{
            flex: 1,
            height: 3.5,
            background: `linear-gradient(90deg, transparent, ${brand.colors.primary})`,
            transform: `scaleX(${dividerGrow})`,
            transformOrigin: 'left center',
          }}
        />
        <div
          style={{
            padding: '9px 24px',
            borderRadius: 999,
            background: `linear-gradient(135deg, ${brand.colors.accent}, #FDE68A)`,
            color: '#090D16',
            fontFamily: brand.typography.monoFamily,
            fontWeight: 800,
            fontSize: 23,
            boxShadow: `0 0 24px ${brand.colors.accent}66`,
            transform: `scale(${(interpolate(dividerGrow, [0, 1], [0.6, 1]) * vsPulse).toFixed(3)})`,
          }}
        >
          VS
        </div>
        <div
          style={{
            flex: 1,
            height: 3.5,
            background: `linear-gradient(90deg, ${brand.colors.accent}, transparent)`,
            transform: `scaleX(${dividerGrow})`,
            transformOrigin: 'right center',
          }}
        />
      </div>

      {/* Beat B: Bottom card (Do This / After) with emerald glow + sheen sweep */}
      <div
        style={{
          position: 'relative',
          overflow: 'hidden',
          padding: '28px 32px',
          borderRadius: 28,
          backgroundColor: 'rgba(6, 78, 59, 0.64)',
          border: '2.5px solid rgba(52, 211, 153, 0.78)',
          boxShadow: `0 24px 52px rgba(16, 185, 129, ${(0.12 + beatBReveal * 0.22).toFixed(2)})`,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          opacity: interpolate(beatBReveal, [0, 1], [0.35, 1]),
          transform: `translateY(${interpolate(beatBReveal, [0, 1], [28, 0]).toFixed(1)}px) scale(${interpolate(beatBReveal, [0, 1], [0.96, 1.02]).toFixed(3)})`,
        }}
      >
        {/* Diagonal light sheen sweep on reveal */}
        <div
          style={{
            position: 'absolute',
            top: -40,
            left: proSheenX,
            width: 160,
            height: 420,
            background: 'linear-gradient(90deg, transparent, rgba(167, 243, 208, 0.25), transparent)',
            transform: 'rotate(20deg)',
            pointerEvents: 'none',
          }}
        />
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
          {comp.rightPoints.map((pt, idx) => {
            const ptSpring = spring({
              frame: Math.max(0, frame - (beatBStart + 4 + idx * 7)),
              fps,
              config: springCfg,
            });
            return (
              <div
                key={pt}
                style={{
                  fontFamily: brand.typography.bodyFamily,
                  fontSize: 28,
                  color: '#D1FAE5',
                  opacity: interpolate(ptSpring, [0, 1], [0.35, 1]),
                  transform: `translateX(${interpolate(ptSpring, [0, 1], [24, 0]).toFixed(1)}px)`,
                }}
              >
                ✓ {pt}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

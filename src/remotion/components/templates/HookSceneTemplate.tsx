import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { type StoryboardScene } from '../../../core/schema/storyboard.schema';
import { resolveBrandSpring } from '../../theme/brand';
import { EditorialIllustration } from '../illustrations/EditorialIllustrations';
import { AnimatedMask } from '../motion/AnimatedMask';
import { KineticText } from '../motion/KineticText';
import { MotionObject } from '../motion/MotionObject';
import { ParallaxLayer } from '../motion/ParallaxLayer';

export interface TemplateProps {
  scene: StoryboardScene;
  brand: BrandConfig;
}

export const HookSceneTemplate: React.FC<TemplateProps> = ({ scene, brand }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const springCfg = resolveBrandSpring(brand);

  const lineSweep = spring({ frame: Math.max(0, frame - 16), fps, config: springCfg });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32, alignItems: 'flex-start' }}>
      {/* Parallax aperture centerpiece with iris reveal */}
      <ParallaxLayer depth={0.28} driftX={22} driftY={18} style={{ alignSelf: 'center', marginBottom: 4 }}>
        <AnimatedMask brand={brand} shape="irisCircle" delayFrames={2}>
          <MotionObject brand={brand} animationIn="popScale" idleMotion="pulse" delayFrames={2}>
            <EditorialIllustration preset="aperture" brand={brand} />
          </MotionObject>
        </AnimatedMask>
      </ParallaxLayer>

      {scene.badge ? (
        <AnimatedMask brand={brand} shape="sweepRight" delayFrames={5}>
          <div
            style={{
              padding: '12px 24px',
              borderRadius: 999,
              backgroundColor: brand.colors.badgeBg,
              border: `1.5px solid ${brand.colors.primary}77`,
              color: brand.colors.badgeText,
              fontFamily: brand.typography.monoFamily,
              fontSize: 21,
              fontWeight: 700,
              letterSpacing: 1.8,
            }}
          >
            {scene.badge}
          </div>
        </AnimatedMask>
      ) : null}

      <KineticText
        text={scene.headline}
        brand={brand}
        highlightWords={scene.highlightWords}
        delayFrames={9}
        staggerFrames={3}
        fontSize={72}
      />

      {/* Animated accent wipe bar */}
      <div
        style={{
          width: interpolate(lineSweep, [0, 1], [0, 310]),
          height: 9,
          borderRadius: 999,
          background: `linear-gradient(90deg, ${brand.colors.primary}, ${brand.colors.accent})`,
        }}
      />

      {scene.subheadline ? (
        <AnimatedMask brand={brand} shape="sweepUp" delayFrames={20}>
          <p
            style={{
              margin: 0,
              fontFamily: brand.typography.bodyFamily,
              fontWeight: brand.typography.bodyWeight,
              fontSize: 36,
              lineHeight: 1.32,
              color: brand.colors.textSecondary,
              maxWidth: 840,
            }}
          >
            {scene.subheadline}
          </p>
        </AnimatedMask>
      ) : null}
    </div>
  );
};

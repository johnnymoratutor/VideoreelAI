import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { type StoryboardScene } from '../../../core/schema/storyboard.schema';
import { resolveBrandSpring } from '../../theme/brand';
import {
  EditorialIllustration,
  type EditorialIllustrationPreset,
} from '../illustrations/EditorialIllustrations';
import { AnimatedMask } from '../motion/AnimatedMask';
import { KineticText } from '../motion/KineticText';
import { MotionObject } from '../motion/MotionObject';
import { ParallaxLayer } from '../motion/ParallaxLayer';

export interface TemplateProps {
  scene: StoryboardScene;
  brand: BrandConfig;
}

const VALID_PRESETS = new Set<string>([
  'aperture',
  'exposure-triangle',
  'golden-hour',
  'rule-of-thirds',
  'ai-spark',
  'ai-workflow',
  'school-session',
  'retouch-layers',
]);

export const HookSceneTemplate: React.FC<TemplateProps> = ({ scene, brand }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const springCfg = resolveBrandSpring(brand);

  const lineSweep = spring({ frame: Math.max(0, frame - 14), fps, config: springCfg });
  const hudLock = spring({ frame: Math.max(0, frame - 3), fps, config: { damping: 14, stiffness: 150 } });
  const shutterFlash = interpolate(frame, [0, 4, 11], [0.55, 0.25, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const recBlink = Math.floor(frame / 14) % 2 === 0;

  const requestedPreset = scene.visuals[0]?.preset;
  const heroPreset: EditorialIllustrationPreset =
    requestedPreset && VALID_PRESETS.has(requestedPreset) && requestedPreset !== 'exposure-triangle'
      ? (requestedPreset as EditorialIllustrationPreset)
      : 'aperture';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26, alignItems: 'flex-start', position: 'relative' }}>
      {/* Optical shutter flash on entry */}
      {shutterFlash > 0.01 ? (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: '#FFFBEB',
            opacity: shutterFlash,
            pointerEvents: 'none',
            zIndex: 40,
          }}
        />
      ) : null}

      {/* Pro Camera Viewfinder HUD around animated hero illustration */}
      <ParallaxLayer
        depth={0.28}
        driftX={20}
        driftY={16}
        style={{
          alignSelf: 'center',
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: '100%',
            padding: '22px 26px',
            borderRadius: 30,
            backgroundColor: 'rgba(11, 18, 32, 0.72)',
            border: `1.5px solid ${brand.colors.primary}44`,
            boxShadow: `0 24px 55px rgba(0,0,0,0.42), inset 0 1px 0 ${brand.colors.primary}33`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
            transform: `scale(${interpolate(hudLock, [0, 1], [0.92, 1]).toFixed(3)})`,
            opacity: hudLock,
          }}
        >
          {/* Top HUD telemetry bar */}
          <div
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontFamily: brand.typography.monoFamily,
              fontSize: 16,
              fontWeight: 700,
              color: brand.colors.textSecondary,
              letterSpacing: 1.2,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#FCA5A5' }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  backgroundColor: '#EF4444',
                  opacity: recBlink ? 1 : 0.2,
                  boxShadow: '0 0 10px #EF4444',
                }}
              />
              REC · 4K 9:16
            </span>
            <span style={{ color: brand.colors.primary }}>1/250 · f/2.8 · ISO 200</span>
            <span style={{ color: brand.colors.accent }}>AF-C</span>
          </div>

          <AnimatedMask brand={brand} shape="irisCircle" delayFrames={2}>
            <MotionObject brand={brand} animationIn="popScale" idleMotion="float" delayFrames={2}>
              <EditorialIllustration preset={heroPreset} brand={brand} compact />
            </MotionObject>
          </AnimatedMask>
        </div>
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
        delayFrames={8}
        staggerFrames={3}
        fontSize={68}
      />

      {/* Animated accent wipe bar */}
      <div
        style={{
          width: interpolate(lineSweep, [0, 1], [0, 340]),
          height: 9,
          borderRadius: 999,
          background: `linear-gradient(90deg, ${brand.colors.primary}, ${brand.colors.accent})`,
          boxShadow: `0 0 18px ${brand.colors.accent}66`,
        }}
      />

      {scene.subheadline ? (
        <AnimatedMask brand={brand} shape="sweepUp" delayFrames={18}>
          <p
            style={{
              margin: 0,
              fontFamily: brand.typography.bodyFamily,
              fontWeight: brand.typography.bodyWeight,
              fontSize: 34,
              lineHeight: 1.32,
              color: brand.colors.textSecondary,
              maxWidth: 860,
            }}
          >
            {scene.subheadline}
          </p>
        </AnimatedMask>
      ) : null}
    </div>
  );
};

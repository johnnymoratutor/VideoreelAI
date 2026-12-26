import React from 'react';
import { useCurrentFrame } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import {
  type CharacterSheet,
  type StoryboardScene,
} from '../../../core/schema/storyboard.schema';
import { CharacterRig } from '../characters/CharacterRig';
import {
  EditorialIllustration,
  type EditorialIllustrationPreset,
} from '../illustrations/EditorialIllustrations';
import { AnimatedChart } from '../motion/AnimatedChart';
import { AnimatedMask } from '../motion/AnimatedMask';
import { KineticText } from '../motion/KineticText';
import { MotionObject } from '../motion/MotionObject';
import { ParallaxLayer } from '../motion/ParallaxLayer';

export interface ExplainerTemplateProps {
  scene: StoryboardScene;
  brand: BrandConfig;
  character?: CharacterSheet;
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

export const ExplainerSceneTemplate: React.FC<ExplainerTemplateProps> = ({
  scene,
  brand,
  character,
}) => {
  const frame = useCurrentFrame();
  const rawPreset = scene.visuals[0]?.preset;
  const resolvedPreset: EditorialIllustrationPreset =
    rawPreset && VALID_PRESETS.has(rawPreset)
      ? (rawPreset as EditorialIllustrationPreset)
      : 'exposure-triangle';

  const cardTiltY = Math.sin(frame / 26) * 2.5;
  const accentSweep = ((frame * 5) % 440) - 80;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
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
        fontSize={64}
      />

      {scene.subheadline ? (
        <AnimatedMask brand={brand} shape="sweepUp" delayFrames={12}>
          <div
            style={{
              padding: '22px 26px',
              borderRadius: 24,
              backgroundColor: brand.colors.surface,
              border: `1.5px solid ${brand.colors.surfaceBorder}`,
              fontFamily: brand.typography.bodyFamily,
              fontSize: 30,
              lineHeight: 1.32,
              color: brand.colors.textSecondary,
              boxShadow: '0 18px 40px rgba(0,0,0,0.34)',
            }}
          >
            {scene.subheadline}
          </div>
        </AnimatedMask>
      ) : null}

      {/* Visual split: topic-authentic AnimatedChart OR category-specific animated illustration + speaking CharacterRig */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 18,
          marginTop: 6,
        }}
      >
        <ParallaxLayer depth={0.24} driftX={16} driftY={14} style={{ flex: 1 }}>
          {scene.stats ? (
            <AnimatedChart stats={scene.stats} brand={brand} delayFrames={14} />
          ) : (
            <MotionObject
              brand={brand}
              animationIn="slideRight"
              idleMotion="float"
              delayFrames={12}
              style={{
                position: 'relative',
                overflow: 'hidden',
                display: 'flex',
                justifyContent: 'center',
                padding: '18px 12px',
                borderRadius: 28,
                backgroundColor: 'rgba(15, 23, 42, 0.78)',
                border: `1.5px solid ${brand.colors.primary}55`,
                boxShadow: `0 22px 46px rgba(0,0,0,0.42)`,
                transform: `perspective(900px) rotateY(${cardTiltY.toFixed(2)}deg)`,
              }}
            >
              {/* Glowing light sweep along top edge */}
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: accentSweep,
                  width: 140,
                  height: 3,
                  background: `linear-gradient(90deg, transparent, ${brand.colors.accent}, transparent)`,
                }}
              />
              <EditorialIllustration preset={resolvedPreset} brand={brand} compact />
            </MotionObject>
          )}
        </ParallaxLayer>

        {character ? (
          <ParallaxLayer depth={0.34} driftX={12} driftY={18}>
            <MotionObject brand={brand} animationIn="slideLeft" delayFrames={8}>
              <CharacterRig
                character={character}
                brand={brand}
                expression={scene.character?.expression ?? 'explaining'}
                lipSyncEnabled={scene.character?.lipSyncEnabled ?? true}
                wordTimestamps={scene.narration.wordTimestamps}
                scale={0.98}
              />
            </MotionObject>
          </ParallaxLayer>
        ) : null}
      </div>
    </div>
  );
};

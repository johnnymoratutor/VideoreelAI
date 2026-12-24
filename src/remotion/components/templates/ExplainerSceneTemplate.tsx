import React from 'react';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import {
  type CharacterSheet,
  type StoryboardScene,
} from '../../../core/schema/storyboard.schema';
import { CharacterRig } from '../characters/CharacterRig';
import { EditorialIllustration } from '../illustrations/EditorialIllustrations';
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

export const ExplainerSceneTemplate: React.FC<ExplainerTemplateProps> = ({
  scene,
  brand,
  character,
}) => {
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

      {/* Visual split: live AnimatedChart OR exposure illustration + speaking CharacterRig */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 18,
          marginTop: 6,
        }}
      >
        <ParallaxLayer depth={0.22} driftX={16} driftY={14} style={{ flex: 1 }}>
          {scene.stats ? (
            <AnimatedChart stats={scene.stats} brand={brand} delayFrames={14} />
          ) : (
            <MotionObject
              brand={brand}
              animationIn="slideRight"
              idleMotion="float"
              delayFrames={16}
              style={{
                display: 'flex',
                justifyContent: 'center',
                padding: '20px 14px',
                borderRadius: 28,
                backgroundColor: 'rgba(15, 23, 42, 0.72)',
                border: `1.5px solid ${brand.colors.primary}44`,
              }}
            >
              <EditorialIllustration preset="exposure-triangle" brand={brand} />
            </MotionObject>
          )}
        </ParallaxLayer>

        {character ? (
          <ParallaxLayer depth={0.32} driftX={12} driftY={18}>
            <MotionObject brand={brand} animationIn="slideLeft" delayFrames={10}>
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

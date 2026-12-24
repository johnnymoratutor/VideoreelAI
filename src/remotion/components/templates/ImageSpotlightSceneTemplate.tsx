import React from 'react';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import {
  type CharacterSheet,
  type StoryboardScene,
} from '../../../core/schema/storyboard.schema';
import { EditorialIllustration } from '../illustrations/EditorialIllustrations';
import {
  SchoolStoryScene,
  type SchoolScenePreset,
} from '../illustrations/SchoolStoryScenes';
import { AnimatedMask } from '../motion/AnimatedMask';
import { KineticText } from '../motion/KineticText';
import { MotionObject } from '../motion/MotionObject';

export interface ImageSpotlightTemplateProps {
  scene: StoryboardScene;
  brand: BrandConfig;
  characters?: CharacterSheet[];
}

function isSchoolPreset(preset: string): preset is SchoolScenePreset {
  return preset.startsWith('school-');
}

export const ImageSpotlightSceneTemplate: React.FC<ImageSpotlightTemplateProps> = ({
  scene,
  brand,
  characters = [],
}) => {
  const spot = scene.spotlight ?? {
    caption: 'Composición balanceada con iluminación lateral.',
    cameraSettings: '50mm · f/1.8 · 1/500s · ISO 100',
    focusLabel: 'AF-C LOCK',
    showRuleOfThirds: true,
    visualPreset: 'golden-hour' as const,
  };

  const isSchool = isSchoolPreset(spot.visualPreset);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {scene.badge ? (
        <AnimatedMask brand={brand} shape="sweepRight" delayFrames={2}>
          <span
            style={{
              display: 'inline-block',
              padding: '10px 22px',
              borderRadius: 999,
              backgroundColor: brand.colors.badgeBg,
              border: `1.5px solid ${brand.colors.accent}66`,
              color: brand.colors.badgeText,
              fontFamily: brand.typography.monoFamily,
              fontSize: 19,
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
        fontSize={isSchool ? 54 : 58}
      />

      {/* Visual frame: either rich school storytelling scene or editorial photographic viewfinder */}
      {isSchoolPreset(spot.visualPreset) ? (
        <MotionObject brand={brand} animationIn="fadeUp" delayFrames={8}>
          <SchoolStoryScene
            preset={spot.visualPreset}
            brand={brand}
            characters={characters}
          />
        </MotionObject>
      ) : (
        <MotionObject
          brand={brand}
          animationIn="tiltIn"
          idleMotion="kenBurns"
          delayFrames={10}
          style={{
            borderRadius: 30,
            overflow: 'hidden',
            border: `2px solid ${brand.colors.primary}66`,
            boxShadow: '0 26px 56px rgba(0, 0, 0, 0.48)',
          }}
        >
          <EditorialIllustration
            preset={spot.visualPreset as 'golden-hour' | 'exposure-triangle' | 'rule-of-thirds' | 'ai-workflow'}
            brand={brand}
            showRuleOfThirds={spot.showRuleOfThirds}
            focusLabel={spot.focusLabel}
          />
        </MotionObject>
      )}

      {/* Editorial caption card */}
      {!isSchool ? (
        <MotionObject brand={brand} animationIn="fadeUp" delayFrames={20}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              padding: '22px 26px',
              borderRadius: 24,
              backgroundColor: brand.colors.surface,
              border: `1.5px solid ${brand.colors.surfaceBorder}`,
            }}
          >
            <span
              style={{
                fontFamily: brand.typography.monoFamily,
                fontSize: 21,
                fontWeight: 700,
                color: brand.colors.accent,
                letterSpacing: 1.1,
              }}
            >
              EXIF · {spot.cameraSettings}
            </span>
            <span
              style={{
                fontFamily: brand.typography.bodyFamily,
                fontSize: 27,
                lineHeight: 1.3,
                color: brand.colors.textSecondary,
              }}
            >
              {spot.caption}
            </span>
          </div>
        </MotionObject>
      ) : scene.subheadline ? (
        <MotionObject brand={brand} animationIn="fadeUp" delayFrames={16}>
          <p
            style={{
              margin: 0,
              fontFamily: brand.typography.bodyFamily,
              fontSize: 29,
              lineHeight: 1.32,
              color: brand.colors.textSecondary,
            }}
          >
            {scene.subheadline}
          </p>
        </MotionObject>
      ) : null}
    </div>
  );
};

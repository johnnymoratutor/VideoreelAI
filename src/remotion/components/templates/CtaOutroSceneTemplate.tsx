import React from 'react';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import {
  type CharacterSheet,
  type StoryboardScene,
} from '../../../core/schema/storyboard.schema';
import { CharacterRig } from '../characters/CharacterRig';
import { SchoolStoryScene } from '../illustrations/SchoolStoryScenes';
import { KineticText } from '../motion/KineticText';
import { MotionObject } from '../motion/MotionObject';

export interface CtaOutroTemplateProps {
  scene: StoryboardScene;
  brand: BrandConfig;
  character?: CharacterSheet;
  characters?: CharacterSheet[];
}

export const CtaOutroSceneTemplate: React.FC<CtaOutroTemplateProps> = ({
  scene,
  brand,
  character,
  characters = [],
}) => {
  const cta = scene.cta ?? {
    buttonText: 'Aprende más en FotoAprendizaje',
    summaryPoints: ['Práctica guiada', 'Comunidad activa'],
    website: brand.brand.website,
    handle: brand.brand.handle,
  };

  const hasSchoolCollage = scene.visuals.some((v) => v.preset === 'school-collage-outro');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, textAlign: 'center' }}>
      {hasSchoolCollage ? (
        <MotionObject brand={brand} animationIn="fadeUp" delayFrames={4} style={{ width: '100%' }}>
          <SchoolStoryScene
            preset="school-collage-outro"
            brand={brand}
            characters={characters}
          />
        </MotionObject>
      ) : character ? (
        <MotionObject brand={brand} animationIn="popScale" delayFrames={4}>
          <CharacterRig
            character={character}
            brand={brand}
            expression={scene.character?.expression ?? 'happy'}
            lipSyncEnabled={scene.character?.lipSyncEnabled ?? true}
            wordTimestamps={scene.narration.wordTimestamps}
            scale={0.95}
          />
        </MotionObject>
      ) : null}

      <KineticText
        text={scene.headline}
        brand={brand}
        highlightWords={scene.highlightWords}
        delayFrames={10}
        fontSize={hasSchoolCollage ? 58 : 66}
        align="center"
      />

      {scene.subheadline ? (
        <MotionObject brand={brand} animationIn="fadeUp" delayFrames={16}>
          <p
            style={{
              margin: 0,
              fontFamily: brand.typography.bodyFamily,
              fontSize: 30,
              lineHeight: 1.32,
              color: brand.colors.textSecondary,
              maxWidth: 800,
            }}
          >
            {scene.subheadline}
          </p>
        </MotionObject>
      ) : null}

      {/* Summary takeaway pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
        {cta.summaryPoints.map((pt, idx) => (
          <MotionObject key={pt} brand={brand} animationIn="popScale" delayFrames={20 + idx * 5}>
            <span
              style={{
                display: 'inline-block',
                padding: '10px 20px',
                borderRadius: 999,
                backgroundColor: brand.colors.surface,
                border: `1.5px solid ${brand.colors.accent}66`,
                fontFamily: brand.typography.headingFamily,
                fontWeight: 700,
                fontSize: 22,
                color: brand.colors.textPrimary,
              }}
            >
              ✓ {pt}
            </span>
          </MotionObject>
        ))}
      </div>

      {/* Pulsing CTA banner */}
      <MotionObject brand={brand} animationIn="popScale" idleMotion="pulse" delayFrames={26} style={{ width: '100%' }}>
        <div
          style={{
            padding: '24px 30px',
            borderRadius: 24,
            background: `linear-gradient(90deg, ${brand.colors.accent}, #FDE68A)`,
            color: '#1C1410',
            fontFamily: brand.typography.headingFamily,
            fontWeight: 800,
            fontSize: 30,
            lineHeight: 1.24,
            boxShadow: `0 20px 44px ${brand.colors.accent}38`,
          }}
        >
          {cta.buttonText}
        </div>
      </MotionObject>

      <MotionObject brand={brand} animationIn="fadeUp" delayFrames={32} style={{ width: '100%' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 26px',
            borderRadius: 18,
            backgroundColor: brand.colors.surface,
            border: `1px solid ${brand.colors.surfaceBorder}`,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.headingFamily,
              fontWeight: 700,
              fontSize: 25,
              color: brand.colors.textPrimary,
            }}
          >
            {cta.website}
          </span>
          <span
            style={{
              fontFamily: brand.typography.monoFamily,
              fontWeight: 700,
              fontSize: 23,
              color: brand.colors.accent,
            }}
          >
            {cta.handle}
          </span>
        </div>
      </MotionObject>
    </div>
  );
};

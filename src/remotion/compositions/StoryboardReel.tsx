import React from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import { TransitionSeries, springTiming } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';
import { flip } from '@remotion/transitions/flip';
import { clockWipe } from '@remotion/transitions/clock-wipe';
import { type BrandConfig } from '../../core/schema/brand.schema';
import {
  type CharacterSheet,
  type StoryboardScene,
  type TransitionType,
  type VideoProjectSpec,
} from '../../core/schema/storyboard.schema';
import {
  type MotivatedTransition,
  type PreProductionPackage,
} from '../../core/preproduction/preproduction.schema';
import { resolveStoryboardTimeline } from '../../core/timeline/sync-engine';
import { brandConfig as defaultBrandConfig } from '../theme/brand';
import { resolveBrandForVisualStyle } from '../theme/visual-styles';
import { LayeredCinemaStage } from '../components/cinema/LayeredCinemaStage';
import { SceneShell } from '../components/templates/SceneShell';
import { HookSceneTemplate } from '../components/templates/HookSceneTemplate';
import { ExplainerSceneTemplate } from '../components/templates/ExplainerSceneTemplate';
import { StepsListSceneTemplate } from '../components/templates/StepsListSceneTemplate';
import { ComparisonSceneTemplate } from '../components/templates/ComparisonSceneTemplate';
import { ImageSpotlightSceneTemplate } from '../components/templates/ImageSpotlightSceneTemplate';
import { CtaOutroSceneTemplate } from '../components/templates/CtaOutroSceneTemplate';
import {
  School3DCinemaScene,
  type School3DPreset,
} from '../components/illustrations/School3DCinemaScene';

export type StoryboardReelProps = {
  spec: VideoProjectSpec;
  brand?: BrandConfig;
  preprod?: PreProductionPackage;
};

function getSchool3DPreset(scene: StoryboardScene): School3DPreset | null {
  const spotPreset = scene.spotlight?.visualPreset;
  if (spotPreset && spotPreset.startsWith('school3d-')) {
    return spotPreset as School3DPreset;
  }
  const visPreset = scene.visuals.find((v) => v.preset?.startsWith('school3d-'))?.preset;
  if (visPreset && visPreset.startsWith('school3d-')) {
    return visPreset as School3DPreset;
  }
  return null;
}

function findCharacter(
  characters: CharacterSheet[],
  characterId?: string,
): CharacterSheet | undefined {
  if (!characterId) return undefined;
  return characters.find((c) => c.id === characterId) ?? characters[0];
}

function renderSceneTemplate(
  scene: StoryboardScene,
  brand: BrandConfig,
  characters: CharacterSheet[],
  uppercaseHeadings: boolean,
): React.ReactNode {
  const char = findCharacter(characters, scene.character?.characterId);
  const styledScene: StoryboardScene = uppercaseHeadings
    ? { ...scene, headline: scene.headline.toUpperCase() }
    : scene;

  switch (scene.template) {
    case 'hook':
      return <HookSceneTemplate scene={styledScene} brand={brand} />;
    case 'explainer':
      return <ExplainerSceneTemplate scene={styledScene} brand={brand} character={char} />;
    case 'steps_list':
      return <StepsListSceneTemplate scene={styledScene} brand={brand} />;
    case 'comparison':
      return <ComparisonSceneTemplate scene={styledScene} brand={brand} />;
    case 'image_spotlight':
      return <ImageSpotlightSceneTemplate scene={styledScene} brand={brand} characters={characters} />;
    case 'cta_outro':
      return (
        <CtaOutroSceneTemplate
          scene={styledScene}
          brand={brand}
          character={char}
          characters={characters}
        />
      );
    default:
      return <HookSceneTemplate scene={styledScene} brand={brand} />;
  }
}

function renderCinematicTransition(
  key: string,
  type: TransitionType,
  durationInFrames: number,
  width: number,
  height: number,
  motivated?: MotivatedTransition,
): React.ReactNode {
  if (motivated === 'cut' || type === 'none' || durationInFrames <= 0) {
    return null;
  }

  // Smooth spring-damped curve replaces robotic linearTiming
  const timing = springTiming({
    durationInFrames,
    config: { damping: 200, stiffness: 120 },
  });

  if (motivated === 'cross-dissolve' || motivated === 'light-leak' || motivated === 'shutter-flash') {
    return <TransitionSeries.Transition key={key} presentation={fade()} timing={timing} />;
  }
  if (motivated === 'whip-pan') {
    return (
      <TransitionSeries.Transition
        key={key}
        presentation={slide({ direction: 'from-right' })}
        timing={springTiming({ durationInFrames: Math.max(8, Math.round(durationInFrames * 0.7)), config: { damping: 26, stiffness: 220 } })}
      />
    );
  }

  switch (type) {
    case 'fade':
      return <TransitionSeries.Transition key={key} presentation={fade()} timing={timing} />;
    case 'wipe':
      return (
        <TransitionSeries.Transition
          key={key}
          presentation={wipe({ direction: 'from-bottom' })}
          timing={timing}
        />
      );
    case 'flip':
      return (
        <TransitionSeries.Transition
          key={key}
          presentation={flip({ direction: 'from-right' })}
          timing={timing}
        />
      );
    case 'clockWipe':
      return (
        <TransitionSeries.Transition
          key={key}
          presentation={clockWipe({ width, height })}
          timing={timing}
        />
      );
    case 'slide':
    default:
      return (
        <TransitionSeries.Transition
          key={key}
          presentation={slide({ direction: 'from-right' })}
          timing={timing}
        />
      );
  }
}

/**
 * Master dynamic 9:16 vertical composition driven by an editable VideoProjectSpec,
 * styled dynamically via the 5 visual style engines and optional Stage 3 PreProductionPackage.
 */
export const StoryboardReel: React.FC<StoryboardReelProps> = ({
  spec,
  brand = defaultBrandConfig,
  preprod,
}) => {
  const { width, height } = useVideoConfig();
  const resolved = resolveStoryboardTimeline(spec);
  const scenes = resolved.spec.scenes;
  const { brand: styledBrand, styleDef } = resolveBrandForVisualStyle(
    brand,
    resolved.spec.meta.visualStyle,
  );
  const shotByScene = new Map(preprod?.visualScript.map((s) => [s.sceneId, s]) ?? []);
  const envById = new Map(preprod?.environments.map((e) => [e.id, e]) ?? []);

  return (
    <AbsoluteFill style={{ backgroundColor: styledBrand.colors.background }}>
      <TransitionSeries>
        {scenes.map((scene, index) => {
          const isLast = index === scenes.length - 1;
          const durationInFrames = scene.durationFrames ?? Math.round(scene.durationSec * resolved.fps);
          const school3DPreset = getSchool3DPreset(scene);
          const shot = shotByScene.get(scene.id);
          const env = shot ? envById.get(shot.environmentId) : undefined;
          const useLayeredStage =
            !school3DPreset &&
            shot &&
            (shot.renderMode === 'layered-25d' ||
              (shot.renderMode === 'full-bleed-cinema' &&
                Boolean(shot.referencePlatePath || shot.layeredPlate?.backgroundPath)));

          return (
            <React.Fragment key={scene.id}>
              <TransitionSeries.Sequence durationInFrames={durationInFrames}>
                {school3DPreset ? (
                  <School3DCinemaScene
                    scene={scene}
                    preset={school3DPreset}
                    brand={styledBrand}
                    sceneIndex={index}
                    totalScenes={scenes.length}
                  />
                ) : useLayeredStage && shot ? (
                  <LayeredCinemaStage
                    scene={scene}
                    shot={shot}
                    environment={env}
                    brand={styledBrand}
                  />
                ) : (
                  <SceneShell
                    scene={scene}
                    brand={styledBrand}
                    styleDef={styleDef}
                    safeZones={resolved.spec.safeZones}
                    sceneIndex={index}
                    totalScenes={scenes.length}
                  >
                    {renderSceneTemplate(
                      scene,
                      styledBrand,
                      resolved.spec.characters,
                      styleDef.uppercaseHeadings,
                    )}
                  </SceneShell>
                )}
              </TransitionSeries.Sequence>
              {!isLast
                ? renderCinematicTransition(
                    `tr-${scene.id}`,
                    scene.transitionOut.type,
                    scene.transitionOut.durationFrames,
                    width,
                    height,
                    shot?.motivatedTransitionOut,
                  )
                : null}
            </React.Fragment>
          );
        })}
      </TransitionSeries>
    </AbsoluteFill>
  );
};

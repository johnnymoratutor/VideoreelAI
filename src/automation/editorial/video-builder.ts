import { existsSync } from 'node:fs';
import path from 'node:path';
import {
  parseVideoProjectSpec,
  type VideoProjectSpec,
} from '../../core/schema/storyboard.schema';
import { resolveStoryboardTimeline } from '../../core/timeline/sync-engine';
import {
  CATEGORY_LABELS,
  type EditorialConfig,
  type TopicBankEntry,
} from '../schema/automation.schema';

/**
 * Resolves an optional local offline background music track ($0) if already present in workspace,
 * keeping zero external calls and falling back cleanly to silent AAC 48 kHz otherwise.
 */
function findLocalAuthorizedMusicPath(): string | undefined {
  const candidates = [
    path.resolve(process.cwd(), 'automation/audio/educational-bg-music.wav'),
    path.resolve(
      process.cwd(),
      'projects/fotoaprendizaje-escolar-promo/audio/background-music.wav',
    ),
    path.resolve(
      process.cwd(),
      'projects/fotoaprendizaje-campana-escolar-2026/audio/campana-music-local.wav',
    ),
  ];
  return candidates.find((p) => existsSync(p));
}

/**
 * Transforms an educational TopicBankEntry into a full 5-scene, 30–50s 9:16 VideoProjectSpec
 * using Stage 2/3 motion templates (Hook -> Explainer + Character -> StepsList -> Comparison -> CTA Outro),
 * kinetic typography, animated graphics, camera movement, and synchronized captions.
 */
export function buildEducationalVideoSpec(
  topic: TopicBankEntry,
  config: EditorialConfig,
  projectSlugOverride?: string,
): VideoProjectSpec {
  const catInfo = CATEGORY_LABELS[topic.category];
  const slug = projectSlugOverride ?? topic.slug;
  const musicPath = findLocalAuthorizedMusicPath();

  const fullScript = [
    `[Escena 1 · GANCHO] ${topic.hookNarration}`,
    `[Escena 2 · CLAVE] ${topic.explainerNarration}`,
    `[Escena 3 · PASO A PASO] ${topic.stepsNarration}`,
    `[Escena 4 · COMPARATIVA] ${topic.comparisonNarration}`,
    `[Escena 5 · CIERRE] ${topic.ctaNarration}`,
  ].join('\n');

  const rawSpec = {
    version: '2.0.0' as const,
    meta: {
      id: `fa-${slug}`,
      slug,
      title: topic.title,
      topic: topic.title,
      objective: `Educar en ${catInfo.name} y hacer crecer ${config.igHandle}`,
      audience: 'Fotógrafos principiantes, emprendedores y apasionados de la fotografía',
      publishFormat: 'instagram-reels' as const,
      visualStyle: topic.visualStyle,
      narrativeTone: topic.narrativeTone,
      language: 'es',
      targetDurationSec: topic.targetDurationSec,
      fps: 30,
      width: 1080,
      height: 1920,
      aspectRatio: '9:16' as const,
      plannedExportFormats: ['9:16', '16:9', '1:1'] as const,
      createdAt: new Date().toISOString(),
      generator: 'local' as const,
    },
    fullScript,
    safeZones: {
      top: 180,
      bottom: 280,
      left: 72,
      right: 120,
      showGuides: false,
    },
    styleBible: {
      artDirection: `Motion graphics educativo profesional FotoAprendizaje · Categoría ${catInfo.code}: ${catInfo.name}`,
      lighting: 'Estudio editorial moderno con acentos cálidos dorados y cian',
      colorMood: 'Contraste editorial nítido, tipografía cinética y diagramas animados',
      accentColor: '#F59E0B',
      secondaryColor: '#38BDF8',
      promptPrefix: 'Modern photography education motion graphics, 9:16 vertical,',
      promptSuffix: 'clean vector diagrams, crisp typography, FotoAprendizaje palette',
      negativePrompt: 'static slideshow, blurry text, watermark',
    },
    characters: [
      {
        id: 'mentor-fotoaprendizaje',
        name: 'Profe FotoAprendizaje',
        role: 'Mentor de fotografía educativa',
        appearancePrompt: 'Friendly photography instructor with camera strap and warm editorial look',
        svgTraits: {
          skinTone: '#E8BC96',
          hairColor: '#1E293B',
          shirtColor: '#1D4ED8',
          accentColor: '#F59E0B',
          hasGlasses: true,
          hasCameraStrap: true,
          ageGroup: 'adult' as const,
          hairStyle: 'short' as const,
          outfit: 'jacket' as const,
          cheekBlush: false,
        },
      },
    ],
    assetRegistry: {
      aiImageGenerationActive: false,
      characters: [],
      objects: [
        {
          id: `obj-${topic.visualPreset}`,
          name: `Diagrama ${topic.visualPreset}`,
          kind: 'vector' as const,
          description: `Recurso vectorial educativo para ${topic.title}`,
          preset: topic.visualPreset,
        },
      ],
      backgrounds: [
        {
          id: 'bg-editorial-studio',
          name: 'Fondo Motion Studio',
          style: 'studio-grid' as const,
          description: 'Fondo animado con paralaje y geometría limpia',
        },
      ],
      graphics: [
        {
          id: 'gfx-steps-card',
          name: 'Tarjetas paso a paso',
          type: 'card' as const,
          description: 'Secuencia animada de 3 pasos prácticos',
        },
      ],
    },
    audio: {
      narrationMode: 'silent' as const,
      musicFilePath: musicPath,
      narrationVolume: 1,
      musicVolume: musicPath ? 0.55 : 0.25,
      sfxVolume: 0.5,
      enableProceduralSfx: false,
      musicVolumeDb: -6,
      duckingDb: -10,
      speakingRateWpm: 155,
      loudnessTargetLufs: -14,
    },
    scenes: [
      {
        id: 'scene-01-hook',
        order: 1,
        template: 'hook' as const,
        durationSec: 6.2,
        visualDescription: `Gancho de 3 segundos con tipografía cinética y gráfico ${topic.visualPreset}.`,
        badge: `${catInfo.code} · ${catInfo.name.toUpperCase()}`,
        headline: topic.hookHeadline,
        subheadline: topic.hookSubheadline,
        highlightWords: topic.hookHeadline.split(/\s+/).slice(0, 3),
        narration: {
          text: topic.hookNarration,
          wordTimestamps: [],
        },
        camera: { preset: 'zoomIn' as const, intensity: 0.55, focusX: 0.5, focusY: 0.45 },
        entrance: 'maskSweep' as const,
        exit: 'none' as const,
        transitionOut: { type: 'slide' as const, durationFrames: 12 },
        visuals: [
          {
            id: 'vis-hook',
            kind: 'svg-illustration' as const,
            label: topic.visualPreset,
            preset: topic.visualPreset,
            animationIn: 'popScale' as const,
            idleMotion: 'float' as const,
          },
        ],
        layers: [],
        sfxCues: [],
      },
      {
        id: 'scene-02-explainer',
        order: 2,
        template: 'explainer' as const,
        durationSec: 7.4,
        visualDescription: `Explicación clara con mentor animado y dato verificado: ${topic.verifiedFacts[0]}.`,
        badge: 'CONCEPTO CLAVE',
        headline: topic.explainerHeadline,
        subheadline: topic.verifiedFacts[0] ?? topic.hookSubheadline,
        highlightWords: topic.explainerHeadline.split(/\s+/).slice(0, 3),
        narration: {
          text: topic.explainerNarration,
          wordTimestamps: [],
        },
        camera: { preset: 'panRight' as const, intensity: 0.45, focusX: 0.5, focusY: 0.45 },
        entrance: 'parallaxRise' as const,
        exit: 'none' as const,
        transitionOut: { type: 'fade' as const, durationFrames: 12 },
        character: {
          characterId: 'mentor-fotoaprendizaje',
          expression: 'explaining' as const,
          position: 'right' as const,
          lipSync: true,
        },
        visuals: [
          {
            id: 'vis-exp',
            kind: 'svg-illustration' as const,
            label: topic.visualPreset,
            preset: topic.visualPreset,
            animationIn: 'fadeUp' as const,
            idleMotion: 'pulse' as const,
          },
        ],
        layers: [],
        sfxCues: [],
      },
      {
        id: 'scene-03-steps',
        order: 3,
        template: 'steps_list' as const,
        durationSec: 9.2,
        visualDescription: 'Secuencia animada de 3 pasos prácticos con entrada escalonada.',
        badge: 'PASO A PASO',
        headline: topic.stepsHeadline,
        subheadline: 'Aplícalo hoy mismo en tu próxima sesión.',
        highlightWords: topic.stepsHeadline.split(/\s+/).slice(0, 3),
        narration: {
          text: topic.stepsNarration,
          wordTimestamps: [],
        },
        camera: { preset: 'kenBurns' as const, intensity: 0.42, focusX: 0.5, focusY: 0.5 },
        entrance: 'kineticPop' as const,
        exit: 'none' as const,
        transitionOut: { type: 'wipe' as const, durationFrames: 12 },
        bullets: topic.steps,
        visuals: [],
        layers: [],
        sfxCues: [],
      },
      {
        id: 'scene-04-comparison',
        order: 4,
        template: 'comparison' as const,
        durationSec: 7.8,
        visualDescription: 'Comparativa visual clara entre error común y técnica profesional.',
        badge: 'ANTES VS. DESPUÉS',
        headline: topic.comparisonHeadline,
        subheadline: 'La diferencia técnica se nota desde el primer disparo.',
        highlightWords: topic.comparisonHeadline.split(/\s+/).slice(0, 3),
        narration: {
          text: topic.comparisonNarration,
          wordTimestamps: [],
        },
        camera: { preset: 'focusPoint' as const, intensity: 0.48, focusX: 0.5, focusY: 0.5 },
        entrance: 'irisReveal' as const,
        exit: 'none' as const,
        transitionOut: { type: 'fade' as const, durationFrames: 12 },
        comparison: topic.comparison,
        visuals: [],
        layers: [],
        sfxCues: [],
      },
      {
        id: 'scene-05-cta',
        order: 5,
        template: 'cta_outro' as const,
        durationSec: 6.4,
        visualDescription: 'Cierre con identidad visual de FotoAprendizaje e invitación a seguir en Instagram.',
        badge: 'FOTOAPRENDIZAJE',
        headline: topic.ctaHeadline,
        subheadline: `Sigue a ${config.igHandle} para 3 clases nuevas cada semana.`,
        highlightWords: topic.ctaHeadline.split(/\s+/).slice(0, 3),
        narration: {
          text: topic.ctaNarration,
          wordTimestamps: [],
        },
        camera: { preset: 'zoomOut' as const, intensity: 0.4, focusX: 0.5, focusY: 0.45 },
        entrance: 'cinematicFade' as const,
        exit: 'none' as const,
        transitionOut: { type: 'none' as const, durationFrames: 0 },
        character: {
          characterId: 'mentor-fotoaprendizaje',
          expression: 'happy' as const,
          position: 'center' as const,
          lipSync: true,
        },
        cta: {
          buttonText: `Sigue a ${config.igHandle}`,
          summaryPoints: topic.steps.map((s) => s.title),
          website: config.website,
          handle: config.igHandle,
        },
        visuals: [],
        layers: [],
        sfxCues: [],
      },
    ],
  };

  const parsed = parseVideoProjectSpec(rawSpec);
  const resolved = resolveStoryboardTimeline(parsed);
  return parseVideoProjectSpec({
    ...resolved.spec,
    meta: {
      ...resolved.spec.meta,
      totalDurationSec: resolved.totalDurationSec,
    },
  });
}

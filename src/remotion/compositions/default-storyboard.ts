import {
  parseVideoProjectSpec,
  type VideoProjectSpec,
} from '../../core/schema/storyboard.schema';
import { resolveStoryboardTimeline } from '../../core/timeline/sync-engine';
import { brandConfig } from '../theme/brand';

/**
 * Browser-safe default 6-scene (>= 30s) storyboard for Remotion Studio preview & fallback.
 */
export const DEFAULT_STORYBOARD_SPEC: VideoProjectSpec = resolveStoryboardTimeline(
  parseVideoProjectSpec({
    version: '1.0.0',
    meta: {
      id: 'fa-luz-composicion-studio',
      slug: 'luz-composicion-studio',
      title: '3 claves de luz y composición para fotos profesionales',
      topic: '3 claves de luz y composición para fotos profesionales',
      language: 'es',
      targetDurationSec: 34,
      fps: brandConfig.video.fps,
      width: brandConfig.video.width,
      height: brandConfig.video.height,
      createdAt: '2026-12-23T00:00:00.000Z',
      generator: 'local',
    },
    styleBible: {
      artDirection: 'Modern editorial photography studio with clean geometric depth',
      lighting: 'Cool cyan studio rim light balanced with warm golden-hour accents',
      colorMood: 'Deep midnight obsidian surfaces with electric sky blue and warm amber highlights',
      accentColor: brandConfig.colors.accent,
      secondaryColor: brandConfig.colors.primary,
      promptPrefix: 'Editorial educational visual, modern 9:16 vertical framing,',
      promptSuffix: 'sharp focus, subtle bokeh, FotoAprendizaje color grading',
      negativePrompt: 'blurry, watermark, cluttered background',
    },
    characters: [
      {
        id: 'mateo-mentor',
        name: 'Mateo',
        role: 'Fotógrafo y mentor de FotoAprendizaje',
        appearancePrompt:
          'Friendly photography educator with modern glasses, navy studio jacket, and camera strap',
        svgTraits: {
          skinTone: '#E8B896',
          hairColor: '#1E293B',
          shirtColor: '#1E3A8A',
          accentColor: '#38BDF8',
          hasGlasses: true,
          hasCameraStrap: true,
        },
      },
    ],
    audio: {
      narrationMode: 'silent',
      musicVolumeDb: -18,
      duckingDb: -10,
      speakingRateWpm: 145,
      loudnessTargetLufs: -14,
    },
    scenes: [
      {
        id: 'scene-01-hook',
        order: 1,
        template: 'hook',
        durationSec: 5.5,
        badge: 'FOTOAPRENDIZAJE · GUÍA RÁPIDA',
        headline: '3 claves de luz y composición profesional',
        subheadline: 'Eleva tus fotografías en 30 segundos sin cambiar de cámara.',
        highlightWords: ['luz', 'composición', 'profesional'],
        narration: {
          text: '¿Quieres que tus fotos se vean profesionales desde el primer disparo? Hoy dominaremos luz y composición en segundos.',
          wordTimestamps: [],
        },
        visuals: [],
        camera: { preset: 'zoomIn', intensity: 0.65, focusX: 0.5, focusY: 0.45 },
        transitionOut: { type: 'slide', durationFrames: 15, sfx: 'whoosh' },
      },
      {
        id: 'scene-02-explainer',
        order: 2,
        template: 'explainer',
        durationSec: 6.0,
        badge: 'CONCEPTO CLAVE',
        headline: 'La luz define la emoción',
        subheadline:
          'Observa la dirección de la luz principal y cómo dibuja volumen en el rostro y el entorno.',
        highlightWords: ['luz', 'emoción'],
        stats: {
          title: 'Impacto en retención visual',
          highlightMetric: { value: 87, suffix: '%', label: 'más claridad visual' },
          bars: [
            { label: 'Luz', value: 92, accent: true },
            { label: 'Encuadre', value: 84 },
            { label: 'Fondo', value: 78 },
            { label: 'Ritmo', value: 88, accent: true },
          ],
        },
        narration: {
          text: 'El secreto no está en tener la cámara más cara, sino en leer la dirección de la luz y guiar la mirada.',
          wordTimestamps: [],
        },
        character: {
          characterId: 'mateo-mentor',
          expression: 'explaining',
          position: 'right',
          lipSyncEnabled: true,
        },
        visuals: [],
        camera: { preset: 'panRight', intensity: 0.5, focusX: 0.55, focusY: 0.5 },
        transitionOut: { type: 'wipe', durationFrames: 14, sfx: 'whoosh' },
      },
      {
        id: 'scene-03-steps',
        order: 3,
        template: 'steps_list',
        durationSec: 6.5,
        badge: 'MÉTODO EN 3 PASOS',
        headline: 'Flujo práctico antes de disparar',
        highlightWords: ['3', 'pasos', 'disparar'],
        bullets: [
          {
            title: '1. Busca luz lateral suave',
            detail: 'Ventanas laterales o la hora dorada crean volumen natural.',
          },
          {
            title: '2. Aplica la regla de tercios',
            detail: 'Coloca al sujeto en los puntos fuertes para mayor equilibrio.',
          },
          {
            title: '3. Limpia el fondo del encuadre',
            detail: 'Elimina distracciones y abre el diafragma para separar planos.',
          },
        ],
        narration: {
          text: 'Aplica estos tres pasos: busca luz lateral suave, ubica al sujeto en un tercio y limpia por completo el fondo.',
          wordTimestamps: [],
        },
        visuals: [],
        camera: { preset: 'focusPoint', intensity: 0.45, focusX: 0.5, focusY: 0.55 },
        transitionOut: { type: 'fade', durationFrames: 12, sfx: 'pop' },
      },
      {
        id: 'scene-04-comparison',
        order: 4,
        template: 'comparison',
        durationSec: 6.0,
        badge: 'ANTES VS. DESPUÉS',
        headline: 'El detalle que cambia todo',
        highlightWords: ['cambia', 'todo'],
        comparison: {
          leftLabel: 'EVITA ESTO',
          leftTitle: 'Luz dura frontal',
          leftPoints: [
            'Sujeto centrado sin aire',
            'Fondo recargado y brillante',
            'Sombras planas sin contraste',
          ],
          rightLabel: 'HAZ ESTO',
          rightTitle: 'Luz lateral 45°',
          rightPoints: [
            'Sujeto en punto de tercio',
            'Fondo limpio con desenfoque',
            'Profundidad y tono cinematográfico',
          ],
        },
        narration: {
          text: 'Evita la luz frontal plana y los fondos saturados. Gira cuarenta y cinco grados y deja respirar tu encuadre.',
          wordTimestamps: [],
        },
        visuals: [],
        camera: { preset: 'zoomOut', intensity: 0.55, focusX: 0.5, focusY: 0.5 },
        transitionOut: { type: 'flip', durationFrames: 15, sfx: 'whoosh' },
      },
      {
        id: 'scene-05-spotlight',
        order: 5,
        template: 'image_spotlight',
        durationSec: 6.5,
        badge: 'ENCUADRE EN ACCIÓN',
        headline: 'Hora Dorada + Regla de Tercios',
        highlightWords: ['Hora', 'Dorada', 'Tercios'],
        spotlight: {
          caption: 'Sujeto bloqueado en el tercio superior derecho con luz cálida lateral.',
          cameraSettings: '50mm · f/1.8 · 1/500s · ISO 100',
          focusLabel: 'AF-C LOCK · ROSTRO',
          showRuleOfThirds: true,
          visualPreset: 'golden-hour',
        },
        narration: {
          text: 'Observa cómo la cuadrícula de tercios y la luz cálida lateral transforman una escena simple en una toma editorial.',
          wordTimestamps: [],
        },
        visuals: [],
        camera: { preset: 'kenBurns', intensity: 0.7, focusX: 0.64, focusY: 0.36 },
        transitionOut: { type: 'clockWipe', durationFrames: 15, sfx: 'chime' },
      },
      {
        id: 'scene-06-cta',
        order: 6,
        template: 'cta_outro',
        durationSec: 5.5,
        badge: 'SIGUIENTE NIVEL',
        headline: 'Practica hoy mismo',
        subheadline: 'Guarda esta guía y aplica estas 3 claves en tu próxima sesión.',
        highlightWords: ['Practica', 'hoy'],
        cta: {
          buttonText: 'Explora más cursos en FotoAprendizaje',
          summaryPoints: ['Luz direccional', 'Regla de tercios', 'Fondo limpio'],
          website: brandConfig.brand.website,
          handle: brandConfig.brand.handle,
        },
        narration: {
          text: 'Guarda este video para tu próxima sesión y descubre más guías prácticas en FotoAprendizaje punto com.',
          wordTimestamps: [],
        },
        character: {
          characterId: 'mateo-mentor',
          expression: 'happy',
          position: 'center',
          lipSyncEnabled: true,
        },
        visuals: [],
        camera: { preset: 'zoomIn', intensity: 0.45, focusX: 0.5, focusY: 0.5 },
        transitionOut: { type: 'none', durationFrames: 0, sfx: 'none' },
      },
    ],
  }),
).spec;

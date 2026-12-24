import { AssetCache } from '../../core/cache/asset-cache';
import {
  parseVideoProjectSpec,
  type AssetRegistry,
  type CharacterSheet,
  type NarrativeTone,
  type StoryboardScene,
  type StyleBible,
  type VideoProjectSpec,
  type VisualStyleId,
} from '../../core/schema/storyboard.schema';
import { resolveStoryboardTimeline } from '../../core/timeline/sync-engine';
import { brandConfig } from '../../remotion/theme/brand';
import {
  type ScriptGenerationRequest,
  type ScriptGenerationResult,
  type ScriptProvider,
} from '../interfaces';

export function slugifyTopic(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'fotoaprendizaje-reel'
  );
}

const STYLE_BIBLE_MAP: Record<VisualStyleId, StyleBible> = {
  'modern-motion': {
    artDirection: 'CodeArt-inspired modern motion graphics with geometric depth, kinetic grids, and crisp glass cards',
    lighting: 'Cool cyan rim glow paired with warm amber kinetic highlights',
    colorMood: 'Deep obsidian navy with electric sky blue, indigo, and golden amber accents',
    accentColor: '#F59E0B',
    secondaryColor: '#38BDF8',
    promptPrefix: 'Modern motion graphics editorial frame, geometric vector precision, 9:16 vertical composition,',
    promptSuffix: 'high contrast, smooth depth parallax, studio lighting, FotoAprendizaje palette',
    negativePrompt: 'blurry, low resolution, PowerPoint clip art, watermark, distorted text',
  },
  'cinematic-documentary': {
    artDirection: 'Editorial cinematic documentary with warm film tone, letterbox cues, and subtle Ken Burns framing',
    lighting: 'Warm tungsten golden-hour key light with deep teal shadows',
    colorMood: 'Charcoal film matte with warm gold and editorial ivory typography',
    accentColor: '#D97706',
    secondaryColor: '#14B8A6',
    promptPrefix: 'Cinematic documentary frame, 35mm film aesthetic, warm natural contrast, 9:16 vertical,',
    promptSuffix: 'shallow depth of field, atmospheric light rays, refined documentary grading',
    negativePrompt: 'cartoonish, neon clutter, watermark, low-res',
  },
  'educational-infographic': {
    artDirection: 'Structured educational motion infographic with live animated charts, vector routes, and clean data hierarchy',
    lighting: 'Even bright studio clarity with high-contrast data highlights',
    colorMood: 'Deep slate blueprint with emerald green, electric sky blue, and pure white clarity',
    accentColor: '#10B981',
    secondaryColor: '#0EA5E9',
    promptPrefix: 'High-clarity educational motion infographic, vector data visualization, 9:16 vertical,',
    promptSuffix: 'clean grid alignment, crisp iconography, legible typography',
    negativePrompt: 'cluttered layout, illegible text, blurry, watermark',
  },
  'illustrated-storytelling': {
    artDirection: 'Expressive illustrated storytelling with animated mentor character, warm organic glows, and narrative pacing',
    lighting: 'Soft twilight indigo ambiance with coral and sunlit yellow highlights',
    colorMood: 'Twilight indigo paired with warm coral, golden yellow, and soft lavender',
    accentColor: '#FB7185',
    secondaryColor: '#FBBF24',
    promptPrefix: 'Modern flat editorial vector storytelling illustration, expressive character focus, 9:16 vertical,',
    promptSuffix: 'harmonious warm palette, layered parallax depth, crisp vector strokes',
    negativePrompt: 'uncanny realism, harsh noise, watermark',
  },
  'commercial-ad': {
    artDirection: 'High-impact commercial motion spot with bold diagonal kinetics, dynamic zooms, and punchy value propositions',
    lighting: 'High-contrast specular highlights on pitch black studio backdrop',
    colorMood: 'Pitch black canvas with fiery orange-red, vivid yellow, and pure white impact type',
    accentColor: '#FF4D00',
    secondaryColor: '#FACC15',
    promptPrefix: 'Bold commercial motion ad, dynamic diagonal geometry, ultra crisp product typography, 9:16 vertical,',
    promptSuffix: 'punchy contrast, studio rim lighting, energetic commercial polish',
    negativePrompt: 'dull colors, flat static layout, watermark',
  },
};

export function createDefaultStyleBible(visualStyle: VisualStyleId = 'modern-motion'): StyleBible {
  return STYLE_BIBLE_MAP[visualStyle];
}

export function createDefaultCharacters(): CharacterSheet[] {
  return [
    {
      id: 'mateo-mentor',
      name: 'Mateo',
      role: 'Fotógrafo y mentor de FotoAprendizaje',
      appearancePrompt:
        'Friendly Latin American photography educator in his early 30s, dark stylized hair, thin modern glasses, navy technical jacket with subtle sky-blue accent and camera strap, expressive warm demeanor',
      svgTraits: {
        skinTone: '#E8B896',
        hairColor: '#1E293B',
        shirtColor: '#1E3A8A',
        accentColor: '#38BDF8',
        hasGlasses: true,
        hasCameraStrap: true,
        ageGroup: 'adult',
        hairStyle: 'short',
        outfit: 'jacket',
        cheekBlush: false,
      },
    },
  ];
}

export function createDefaultAssetRegistry(
  characters: CharacterSheet[],
  visualStyle: VisualStyleId,
): AssetRegistry {
  const bgStyleMap: Record<VisualStyleId, AssetRegistry['backgrounds'][number]['style']> = {
    'modern-motion': 'studio-grid',
    'cinematic-documentary': 'film-grain',
    'educational-infographic': 'data-blueprint',
    'illustrated-storytelling': 'storybook-glow',
    'commercial-ad': 'neon-slash',
  };

  return {
    aiImageGenerationActive: false,
    characters,
    objects: [
      {
        id: 'obj-aperture-lens',
        name: 'Diafragma vectorial animado',
        kind: 'camera-prop',
        description: 'Obturador rotativo multi-hoja sincronizado al ritmo de la escena (recurso vectorial local).',
        preset: 'aperture',
      },
      {
        id: 'obj-exposure-triangle',
        name: 'Triángulo de exposición',
        kind: 'vector',
        description: 'Diagrama animado de Apertura, Velocidad e ISO con nodo de medición en órbita.',
        preset: 'exposure-triangle',
      },
      {
        id: 'obj-golden-viewfinder',
        name: 'Visor fotográfico Hora Dorada',
        kind: 'vector',
        description: 'Encuadre editorial con cuadrícula de tercios y retícula AF-C animada.',
        preset: 'golden-hour',
      },
    ],
    backgrounds: [
      {
        id: 'bg-primary-studio',
        name: `Fondo principal (${visualStyle})`,
        style: bgStyleMap[visualStyle],
        description: 'Fondo multicapa con paralaje, partículas de bokeh y textura acorde al estilo visual.',
      },
    ],
    graphics: [
      {
        id: 'gfx-metrics-chart',
        name: 'Gráfico estadístico animado',
        type: 'chart',
        description: 'Barras progresivas y contador KPI con física spring estilo CodeArt.',
      },
      {
        id: 'gfx-vector-routes',
        name: 'Rutas y conectores vectoriales',
        type: 'path',
        description: 'Líneas trazadas dinámicamente mediante strokeDashoffset.',
      },
    ],
  };
}

function extractTopicKeywords(topic: string): string[] {
  const stop = new Set([
    'de', 'la', 'el', 'los', 'las', 'un', 'una', 'para', 'con', 'por', 'en', 'del', 'como', 'cómo', 'que', 'sus', 'tus', 'y', 'o', 'a',
  ]);
  return topic
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((w) => w.length >= 4 && !stop.has(w.toLowerCase()))
    .slice(0, 4);
}

function pickStyleMotionDefaults(visualStyle: VisualStyleId): {
  transition: StoryboardScene['transitionOut']['type'];
  entrance: StoryboardScene['animations']['entrance'];
  exit: StoryboardScene['animations']['exit'];
  cameraPrimary: StoryboardScene['camera']['preset'];
} {
  switch (visualStyle) {
    case 'cinematic-documentary':
      return { transition: 'fade', entrance: 'cinematicFade', exit: 'fadeOut', cameraPrimary: 'kenBurns' };
    case 'educational-infographic':
      return { transition: 'wipe', entrance: 'parallaxRise', exit: 'slideLeftOut', cameraPrimary: 'focusPoint' };
    case 'illustrated-storytelling':
      return { transition: 'clockWipe', entrance: 'irisReveal', exit: 'zoomOutFade', cameraPrimary: 'panRight' };
    case 'commercial-ad':
      return { transition: 'flip', entrance: 'kineticPop', exit: 'maskClose', cameraPrimary: 'microShake' };
    case 'modern-motion':
    default:
      return { transition: 'slide', entrance: 'maskSweep', exit: 'fadeOut', cameraPrimary: 'zoomIn' };
  }
}

function buildStandardLayers(hasCharacter: boolean, hasChart: boolean): StoryboardScene['layers'] {
  const layers: StoryboardScene['layers'] = [
    { id: 'layer-bg', type: 'background', zIndex: 0, visible: true, assetRefId: 'bg-primary-studio', parallaxDepth: -0.6 },
    { id: 'layer-path', type: 'path', zIndex: 10, visible: true, assetRefId: 'gfx-vector-routes', parallaxDepth: -0.2 },
    { id: 'layer-text', type: 'text', zIndex: 20, visible: true, parallaxDepth: 0.15 },
    { id: 'layer-caption', type: 'caption', zIndex: 40, visible: true, parallaxDepth: 0 },
  ];
  if (hasChart) {
    layers.push({ id: 'layer-chart', type: 'chart', zIndex: 22, visible: true, assetRefId: 'gfx-metrics-chart', parallaxDepth: 0.25 });
  }
  if (hasCharacter) {
    layers.push({ id: 'layer-char', type: 'character', zIndex: 25, visible: true, assetRefId: 'mateo-mentor', parallaxDepth: 0.3 });
  }
  return layers;
}

/**
 * Deterministic zero-cost ($0) intelligent script & storyboard generator.
 * Adapts scene count, pacing, visual descriptions, animated charts, and copy
 * for target durations of 15, 30, 45, 60, or 90 seconds across all 5 visual styles.
 */
export class LocalTemplateScriptProvider implements ScriptProvider {
  public readonly name = 'local-template';
  private readonly cache: AssetCache;

  constructor(cache: AssetCache = new AssetCache()) {
    this.cache = cache;
  }

  public async generateStoryboard(
    request: ScriptGenerationRequest,
  ): Promise<ScriptGenerationResult> {
    const cleanTopic = request.topic.trim() || '3 claves de luz y composición para fotos profesionales';
    const slug = request.slug || slugifyTopic(cleanTopic);
    const objective = request.objective?.trim() || 'Enseñar técnicas visuales aplicables de inmediato';
    const audience = request.audience?.trim() || 'Fotógrafos, docentes y creadores digitales';
    const publishFormat = request.publishFormat ?? 'instagram-reels';
    const visualStyle: VisualStyleId = request.visualStyle ?? 'modern-motion';
    const tone: NarrativeTone = request.tone ?? 'educativo';
    const targetDurationSec = Math.max(15, request.targetDurationSec ?? 34);
    const keywords = extractTopicKeywords(cleanTopic);
    const motion = pickStyleMotionDefaults(visualStyle);

    const cacheKey = this.cache.computeKey('script-local-v2', {
      topic: cleanTopic,
      slug,
      objective,
      audience,
      publishFormat,
      visualStyle,
      tone,
      targetDurationSec,
      narrationFilePath: request.narrationFilePath,
      musicFilePath: request.musicFilePath,
    });

    if (!request.dryRun) {
      const cached = await this.cache.getJson<VideoProjectSpec>(cacheKey);
      if (cached) {
        return {
          spec: parseVideoProjectSpec(cached),
          fromCache: true,
          dryRun: false,
          estimatedCostUsd: 0,
          providerName: this.name,
        };
      }
    }

    const styleBible = createDefaultStyleBible(visualStyle);
    const characters = createDefaultCharacters();
    const assetRegistry = createDefaultAssetRegistry(characters, visualStyle);

    // Core 6 modular scenes (always used for 30s+; trimmed cleanly for 15s; extended for 45/60/90s)
    const coreScenes: StoryboardScene[] = [
      {
        id: 'scene-01-hook',
        order: 1,
        template: 'hook',
        durationSec: targetDurationSec <= 15 ? 4.2 : 5.5,
        visualDescription: `Apertura estilo ${visualStyle}: diafragma vectorial rotando con máscara animada, titular kinético sobre "${cleanTopic}" y zoom progresivo de cámara.`,
        badge: `FOTOAPRENDIZAJE · ${publishFormat.toUpperCase().replace('-', ' ')}`,
        headline: cleanTopic,
        subheadline: `Guía práctica para ${audience.toLowerCase()}.`,
        highlightWords: keywords.length > 0 ? keywords : ['luz', 'composición', 'profesionales'],
        narration: {
          text: `¿Quieres dominar ${cleanTopic.toLowerCase()} desde hoy? En segundos verás el método visual que transforma tus resultados.`,
          wordTimestamps: [],
        },
        subtitlesEnabled: true,
        visuals: [
          {
            id: 'vis-hook-aperture',
            kind: 'svg-illustration',
            assetRefId: 'obj-aperture-lens',
            label: 'Diafragma fotográfico dinámico',
            preset: 'aperture',
            animationIn: 'popScale',
            idleMotion: 'pulse',
          },
        ],
        layers: buildStandardLayers(false, false),
        animations: { entrance: motion.entrance, exit: motion.exit, speed: 1 },
        camera: { preset: motion.cameraPrimary, intensity: 0.65, focusX: 0.5, focusY: 0.45 },
        transitionOut: { type: motion.transition, durationFrames: 15, sfx: 'whoosh' },
        sfxCues: [{ atSec: 0.15, type: 'shutter', volume: 0.55 }],
      },
      {
        id: 'scene-02-explainer',
        order: 2,
        template: 'explainer',
        durationSec: targetDurationSec <= 15 ? 5.2 : 6.2,
        visualDescription: 'Mateo presenta el concepto principal con lip-sync sincronizado junto al triángulo de exposición animado y gráfico estadístico de impacto.',
        badge: 'CONCEPTO CLAVE · DATOS',
        headline: 'La técnica dirige la atención',
        subheadline: `Objetivo: ${objective}. Combina luz direccional, encuadre limpio y ritmo visual.`,
        highlightWords: ['técnica', 'atención', 'luz'],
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
          text: 'El secreto no es el equipo más costoso, sino leer la luz, estructurar los planos y guiar la mirada con intención.',
          wordTimestamps: [],
        },
        subtitlesEnabled: true,
        character: {
          characterId: 'mateo-mentor',
          expression: 'explaining',
          position: 'right',
          lipSyncEnabled: true,
        },
        visuals: [
          {
            id: 'vis-exp-triangle',
            kind: 'svg-illustration',
            assetRefId: 'obj-exposure-triangle',
            label: 'Triángulo de exposición interactivo',
            preset: 'exposure-triangle',
            animationIn: 'slideLeft',
            idleMotion: 'float',
          },
        ],
        layers: buildStandardLayers(true, true),
        animations: { entrance: 'parallaxRise', exit: motion.exit, speed: 1 },
        camera: { preset: 'panRight', intensity: 0.5, focusX: 0.55, focusY: 0.5 },
        transitionOut: { type: 'wipe', durationFrames: 14, sfx: 'whoosh' },
        sfxCues: [{ atSec: 0.4, type: 'pop', volume: 0.45 }],
      },
      {
        id: 'scene-03-steps',
        order: 3,
        template: 'steps_list',
        durationSec: 6.5,
        visualDescription: 'Lista animada de 3 pasos con líneas conectadas por ruta SVG, tarjetas progresivas y resaltado activo del paso actual.',
        badge: 'MÉTODO EN 3 PASOS',
        headline: 'Flujo práctico antes de disparar',
        highlightWords: ['3', 'pasos', 'disparar'],
        bullets: [
          {
            title: '1. Busca luz direccional suave',
            detail: 'Ventanas laterales o la hora dorada esculpen volumen natural.',
            icon: 'sun',
          },
          {
            title: '2. Aplica la regla de tercios',
            detail: 'Sitúa al sujeto en puntos de fuerza para un encuadre equilibrado.',
            icon: 'grid',
          },
          {
            title: '3. Limpia el fondo y separa planos',
            detail: 'Elimina distracciones y abre el diafragma para destacar tu historia.',
            icon: 'aperture',
          },
        ],
        narration: {
          text: 'Aplica estos tres pasos: busca luz lateral suave, ubica al sujeto en un tercio y limpia por completo el fondo.',
          wordTimestamps: [],
        },
        subtitlesEnabled: true,
        visuals: [],
        layers: buildStandardLayers(false, false),
        animations: { entrance: 'maskSweep', exit: 'fadeOut', speed: 1 },
        camera: { preset: 'focusPoint', intensity: 0.48, focusX: 0.5, focusY: 0.55 },
        transitionOut: { type: 'fade', durationFrames: 12, sfx: 'pop' },
        sfxCues: [{ atSec: 0.5, type: 'pop', volume: 0.4 }],
      },
      {
        id: 'scene-04-comparison',
        order: 4,
        template: 'comparison',
        durationSec: 6.0,
        visualDescription: 'Comparativa cinematográfica dividida: tarjeta de error común en rojo frente a técnica profesional en esmeralda con divisor VS animado.',
        badge: 'ANTES VS. DESPUÉS',
        headline: 'El ajuste que cambia todo',
        highlightWords: ['ajuste', 'cambia', 'todo'],
        comparison: {
          leftLabel: 'EVITA ESTO',
          leftTitle: 'Luz dura frontal',
          leftPoints: [
            'Sujeto centrado sin aire visual',
            'Fondo recargado que distrae',
            'Sombras planas sin profundidad',
          ],
          rightLabel: 'HAZ ESTO',
          rightTitle: 'Luz lateral 45°',
          rightPoints: [
            'Sujeto en punto fuerte de tercio',
            'Fondo limpio con desenfoque suave',
            'Volumen y contraste cinematográfico',
          ],
        },
        narration: {
          text: 'Evita la luz frontal plana y los fondos saturados. Gira cuarenta y cinco grados y deja respirar tu encuadre.',
          wordTimestamps: [],
        },
        subtitlesEnabled: true,
        visuals: [],
        layers: buildStandardLayers(false, false),
        animations: { entrance: 'kineticPop', exit: 'slideLeftOut', speed: 1 },
        camera: { preset: 'zoomOut', intensity: 0.55, focusX: 0.5, focusY: 0.5 },
        transitionOut: { type: 'flip', durationFrames: 15, sfx: 'whoosh' },
        sfxCues: [{ atSec: 0.6, type: 'whoosh', volume: 0.45 }],
      },
      {
        id: 'scene-05-spotlight',
        order: 5,
        template: 'image_spotlight',
        durationSec: 6.5,
        visualDescription: 'Visor editorial en Hora Dorada con efecto Ken Burns, trazado de cuadrícula de tercios, bloqueo AF-C animado y telemetría EXIF.',
        badge: 'ENCUADRE EN ACCIÓN',
        headline: 'Hora Dorada + Regla de Tercios',
        highlightWords: ['Hora', 'Dorada', 'Tercios'],
        spotlight: {
          caption: 'Punto de interés bloqueado en el tercio superior derecho con luz cálida lateral.',
          cameraSettings: '50mm · f/1.8 · 1/500s · ISO 100',
          focusLabel: 'AF-C LOCK · ROSTRO',
          showRuleOfThirds: true,
          visualPreset: 'golden-hour',
        },
        narration: {
          text: 'Observa cómo la cuadrícula de tercios y la luz cálida lateral transforman una escena simple en una toma editorial.',
          wordTimestamps: [],
        },
        subtitlesEnabled: true,
        visuals: [
          {
            id: 'vis-spotlight-golden',
            kind: 'svg-illustration',
            assetRefId: 'obj-golden-viewfinder',
            label: 'Escena fotográfica en hora dorada',
            preset: 'golden-hour',
            animationIn: 'tiltIn',
            idleMotion: 'kenBurns',
          },
        ],
        layers: buildStandardLayers(false, false),
        animations: { entrance: 'irisReveal', exit: 'zoomOutFade', speed: 1 },
        camera: { preset: 'kenBurns', intensity: 0.7, focusX: 0.64, focusY: 0.36 },
        transitionOut: { type: 'clockWipe', durationFrames: 15, sfx: 'chime' },
        sfxCues: [{ atSec: 0.9, type: 'shutter', volume: 0.5 }],
      },
      {
        id: 'scene-06-cta',
        order: 6,
        template: 'cta_outro',
        durationSec: targetDurationSec <= 15 ? 4.8 : 5.5,
        visualDescription: 'Cierre de marca FotoAprendizaje con Mateo sonriendo, píldoras de resumen y botón pulsante con sitio web y handle.',
        badge: 'SIGUIENTE NIVEL',
        headline: 'Practica hoy mismo',
        subheadline: 'Guarda esta guía y aplica estas claves en tu próxima sesión creativa.',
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
        subtitlesEnabled: true,
        character: {
          characterId: 'mateo-mentor',
          expression: 'happy',
          position: 'center',
          lipSyncEnabled: true,
        },
        visuals: [],
        layers: buildStandardLayers(true, false),
        animations: { entrance: 'kineticPop', exit: 'none', speed: 1 },
        camera: { preset: 'zoomIn', intensity: 0.45, focusX: 0.5, focusY: 0.5 },
        transitionOut: { type: 'none', durationFrames: 0, sfx: 'none' },
        sfxCues: [{ atSec: 0.2, type: 'chime', volume: 0.5 }],
      },
    ];

    // Adapt scene list cleanly to targetDurationSec (15s, 30s, 45s, 60s, 90s)
    let selectedScenes: StoryboardScene[] = coreScenes;
    if (targetDurationSec <= 18) {
      // 15s punchy format: Hook -> Explainer -> CTA
      selectedScenes = [coreScenes[0]!, coreScenes[1]!, coreScenes[5]!];
    } else if (targetDurationSec >= 45) {
      const extraDepthScenes: StoryboardScene[] = [
        {
          id: 'scene-07-metrics-deepdive',
          order: 7,
          template: 'explainer',
          durationSec: 7.5,
          visualDescription: 'Análisis de resultados con gráfico comparativo de nitidez, exposición y balance de color.',
          badge: 'MÉTRICAS DE CALIDAD',
          headline: 'Mide tu progreso visual',
          subheadline: 'Revisar el histograma y la exposición evita rescatar fotos sobreexpuestas.',
          highlightWords: ['progreso', 'visual', 'histograma'],
          stats: {
            title: 'Consistencia en sesión real',
            highlightMetric: { value: 3, suffix: '×', label: 'menos retoque posterior' },
            bars: [
              { label: 'Exposición', value: 94, accent: true },
              { label: 'Color', value: 86 },
              { label: 'Nitidez', value: 91, accent: true },
            ],
          },
          narration: {
            text: 'Cuando controlas exposición y contraste desde la cámara, reduces a la tercera parte el tiempo de edición posterior.',
            wordTimestamps: [],
          },
          subtitlesEnabled: true,
          character: {
            characterId: 'mateo-mentor',
            expression: 'excited',
            position: 'right',
            lipSyncEnabled: true,
          },
          visuals: [],
          layers: buildStandardLayers(true, true),
          animations: { entrance: 'parallaxRise', exit: 'fadeOut', speed: 1 },
          camera: { preset: 'panUp', intensity: 0.5, focusX: 0.5, focusY: 0.5 },
          transitionOut: { type: 'slide', durationFrames: 14, sfx: 'whoosh' },
          sfxCues: [{ atSec: 0.3, type: 'pop', volume: 0.45 }],
        },
        {
          id: 'scene-08-checklist',
          order: 8,
          template: 'steps_list',
          durationSec: 8.0,
          visualDescription: 'Checklist técnico rápido antes de exportar o compartir tus fotografías.',
          badge: 'CHECKLIST FINAL',
          headline: 'Revisión en 10 segundos',
          highlightWords: ['Revisión', '10', 'segundos'],
          bullets: [
            { title: '1. Horizonte nivelado', detail: 'Activa el nivel electrónico para líneas arquitectónicas rectas.' },
            { title: '2. Enfoque al ojo dominante', detail: 'Usa AF-C continuo para retratos vivos y nítidos.' },
            { title: '3. Balance de blancos coherente', detail: 'Mantén una temperatura uniforme en toda la serie.' },
          ],
          narration: {
            text: 'Antes de cerrar tu sesión, revisa tres detalles clave: nivel del horizonte, foco exacto en los ojos y balance de blancos.',
            wordTimestamps: [],
          },
          subtitlesEnabled: true,
          visuals: [],
          layers: buildStandardLayers(false, false),
          animations: { entrance: 'maskSweep', exit: 'fadeOut', speed: 1 },
          camera: { preset: 'panLeft', intensity: 0.45, focusX: 0.5, focusY: 0.5 },
          transitionOut: { type: 'wipe', durationFrames: 14, sfx: 'whoosh' },
          sfxCues: [],
        },
      ];

      if (targetDurationSec >= 80) {
        extraDepthScenes.push({
          id: 'scene-09-story-challenge',
          order: 9,
          template: 'comparison',
          durationSec: 9.0,
          visualDescription: 'Reto práctico guiado comparando modo automático frente a control creativo manual.',
          badge: 'RETO CREATIVO',
          headline: 'Automático vs. Control creativo',
          highlightWords: ['Control', 'creativo'],
          comparison: {
            leftLabel: 'MODO AUTO',
            leftTitle: 'Decide la cámara',
            leftPoints: ['ISO impredecible en sombras', 'Profundidad de campo sin control', 'Resultados inconsistentes'],
            rightLabel: 'CONTROL CREATIVO',
            rightTitle: 'Decides tú',
            rightPoints: ['Apertura elegida para bokeh', 'Velocidad congelando movimiento', 'Identidad visual consistente'],
          },
          narration: {
            text: 'Atrévete a pasar del modo automático al control creativo: decide tu apertura, congela el instante y construye tu estilo.',
            wordTimestamps: [],
          },
          subtitlesEnabled: true,
          visuals: [],
          layers: buildStandardLayers(false, false),
          animations: { entrance: 'kineticPop', exit: 'fadeOut', speed: 1 },
          camera: { preset: 'zoomIn', intensity: 0.55, focusX: 0.5, focusY: 0.5 },
          transitionOut: { type: 'fade', durationFrames: 14, sfx: 'whoosh' },
          sfxCues: [],
        });
      }

      // Insert extra depth scenes right before CTA
      const extrasCount = targetDurationSec >= 80 ? 3 : targetDurationSec >= 60 ? 2 : 1;
      selectedScenes = [
        ...coreScenes.slice(0, 5),
        ...extraDepthScenes.slice(0, extrasCount),
        coreScenes[5]!,
      ];
    }

    // Re-index scenes cleanly and ensure last scene has transitionOut: none
    const normalizedScenes = selectedScenes.map((scene, idx) => ({
      ...scene,
      order: idx + 1,
      transitionOut:
        idx === selectedScenes.length - 1
          ? { type: 'none' as const, durationFrames: 0, sfx: 'none' as const }
          : scene.transitionOut,
    }));

    const fullScript = normalizedScenes
      .map((sc) => `[Escena ${sc.order} · ${sc.template}] ${sc.narration.text}`)
      .join('\n');

    const baseSpec = parseVideoProjectSpec({
      version: '2.0.0',
      meta: {
        id: `fa-${slug}`,
        slug,
        title: cleanTopic,
        topic: cleanTopic,
        objective,
        audience,
        publishFormat,
        visualStyle,
        narrativeTone: tone,
        language: request.language ?? 'es',
        targetDurationSec,
        fps: brandConfig.video.fps,
        width: brandConfig.video.width,
        height: brandConfig.video.height,
        aspectRatio: '9:16',
        plannedExportFormats: ['9:16', '16:9', '1:1'],
        createdAt: new Date().toISOString(),
        generator: 'local',
      },
      fullScript,
      safeZones: {
        top: brandConfig.safeZones.top,
        bottom: brandConfig.safeZones.bottom,
        left: brandConfig.safeZones.left,
        right: brandConfig.safeZones.right,
        showGuides: brandConfig.safeZones.showGuidesInDev,
      },
      styleBible,
      characters,
      assetRegistry,
      audio: {
        narrationMode: request.narrationFilePath ? 'imported' : 'silent',
        narrationFilePath: request.narrationFilePath,
        musicFilePath: request.musicFilePath,
        narrationVolume: 1,
        musicVolume: 0.22,
        sfxVolume: 0.55,
        enableProceduralSfx: false,
        musicVolumeDb: -18,
        duckingDb: -10,
        speakingRateWpm: targetDurationSec <= 18 ? 190 : 175,
        loudnessTargetLufs: -14,
      },
      scenes: normalizedScenes,
    });

    const timeline = resolveStoryboardTimeline(baseSpec);
    const finalSpec = parseVideoProjectSpec({
      ...timeline.spec,
      meta: {
        ...timeline.spec.meta,
        totalDurationSec: timeline.totalDurationSec,
      },
    });

    if (!request.dryRun) {
      await this.cache.setJson(cacheKey, finalSpec);
    }

    return {
      spec: finalSpec,
      fromCache: false,
      dryRun: Boolean(request.dryRun),
      estimatedCostUsd: 0,
      providerName: this.name,
    };
  }
}

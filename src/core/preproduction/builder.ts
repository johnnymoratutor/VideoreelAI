import {
  type StoryboardScene,
  type VideoProjectSpec,
} from '../schema/storyboard.schema';
import {
  type CharacterBibleEntry,
  type ColorScriptEntry,
  type ColorTemperature,
  type EmotionalBeat,
  type EnvironmentBibleEntry,
  type LightingMood,
  type MotivatedTransition,
  parsePreProductionPackage,
  type PreProductionPackage,
  type RenderMode,
  type ShotDirectionSpec,
  type ShotType,
} from './preproduction.schema';

const SCHOOL_3D_PLATE_MAP: Record<string, string> = {
  'school3d-boy': 'school3d/scene1-boy.jpg',
  'school3d-friends': 'school3d/scene2-friends.jpg',
  'school3d-shutter': 'school3d/scene3-photographer.jpg',
  'school3d-family': 'school3d/scene4-family-grad.jpg',
  'school3d-collage': 'school3d/scene3b-sofia-portrait.jpg',
};

function inferShotType(scene: StoryboardScene, index: number, total: number): ShotType {
  const preset = scene.spotlight?.visualPreset ?? scene.visuals[0]?.preset ?? '';
  if (preset.includes('collage') || scene.template === 'cta_outro') return 'collage';
  if (preset.includes('boy') || index === 0) return 'medium-close';
  if (preset.includes('friends')) return 'wide';
  if (preset.includes('shutter')) return 'medium';
  if (preset.includes('family')) return 'close-up';
  if (scene.template === 'hook') return 'medium-close';
  if (scene.template === 'steps_list' || scene.template === 'comparison') return 'wide';
  if (index === total - 1) return 'collage';
  return 'medium';
}

function inferEmotionalBeat(scene: StoryboardScene, index: number, total: number): EmotionalBeat {
  const text = `${scene.badge ?? ''} ${scene.headline} ${scene.narration.text}`.toLowerCase();
  if (scene.template === 'cta_outro' || index === total - 1) return 'call-to-action';
  if (text.includes('recuerdo') || text.includes('volando') || text.includes('tiempo')) return 'nostalgia';
  if (text.includes('risa') || text.includes('sonri') || text.includes('amigo')) return 'joy';
  if (text.includes('cámara') || text.includes('retrato') || text.includes('fotógraf')) return 'wonder';
  if (text.includes('gradua') || text.includes('tesoro') || text.includes('familia')) return 'pride';
  if (index === 0) return 'anticipation';
  return 'warmth';
}

function inferLightingMood(spec: VideoProjectSpec, beat: EmotionalBeat): LightingMood {
  const lightText = spec.styleBible.lighting.toLowerCase();
  if (lightText.includes('golden') || lightText.includes('dorad') || beat === 'nostalgia' || beat === 'joy') {
    return 'golden-hour';
  }
  if (beat === 'pride' || lightText.includes('warm') || lightText.includes('cálid')) {
    return 'warm-interior';
  }
  if (spec.meta.visualStyle === 'cinematic-documentary') {
    return 'dramatic-rim';
  }
  if (spec.meta.visualStyle === 'educational-infographic') {
    return 'soft-daylight';
  }
  return 'studio-key';
}

function inferColorTemperature(spec: VideoProjectSpec, lightingMood: LightingMood): ColorTemperature {
  if (lightingMood === 'golden-hour' || lightingMood === 'warm-interior') return 'warm';
  if (spec.meta.visualStyle === 'educational-infographic' || spec.meta.visualStyle === 'modern-motion') {
    return 'cool';
  }
  return 'neutral';
}

function inferRenderMode(scene: StoryboardScene, referencePlatePath?: string): RenderMode {
  const preset = scene.spotlight?.visualPreset ?? scene.visuals[0]?.preset ?? '';
  if (preset.startsWith('school3d-')) {
    return 'full-bleed-cinema';
  }
  if (referencePlatePath) {
    return 'layered-25d';
  }
  return 'motion-template';
}

function inferMotivatedTransition(
  scene: StoryboardScene,
  isLast: boolean,
  beat: EmotionalBeat,
): MotivatedTransition {
  if (isLast) return 'cut';
  const preset = scene.spotlight?.visualPreset ?? scene.visuals[0]?.preset ?? '';
  if (preset.includes('shutter')) return 'shutter-flash';
  if (beat === 'nostalgia' || beat === 'pride') return 'light-leak';
  if (scene.camera.preset === 'zoomIn') return 'match-zoom';
  if (scene.camera.preset === 'panLeft' || scene.camera.preset === 'panRight') return 'whip-pan';
  return 'cross-dissolve';
}

function resolvePlatePath(scene: StoryboardScene, spec: VideoProjectSpec): string | undefined {
  const preset = scene.spotlight?.visualPreset ?? scene.visuals[0]?.preset;
  if (preset && SCHOOL_3D_PLATE_MAP[preset]) {
    return SCHOOL_3D_PLATE_MAP[preset];
  }
  const directVisual = scene.visuals.find((v) => Boolean(v.assetPath))?.assetPath;
  if (directVisual) return directVisual;

  const refIds = scene.visuals.map((v) => v.assetRefId).filter(Boolean);
  for (const refId of refIds) {
    const obj = spec.assetRegistry.objects.find((o) => o.id === refId);
    if (obj?.assetPath) return obj.assetPath;
    const bg = spec.assetRegistry.backgrounds.find((b) => b.id === refId);
    if (bg?.assetPath) return bg.assetPath;
  }
  return undefined;
}

function buildDefaultColorSwatch(
  spec: VideoProjectSpec,
  lightingMood: LightingMood,
  temperature: ColorTemperature,
) {
  if (temperature === 'warm') {
    return {
      key: lightingMood === 'golden-hour' ? '#F59E0B' : '#EA580C',
      shadow: '#1C1410',
      accent: spec.styleBible.accentColor || '#FBBF24',
      temperature,
    };
  }
  if (temperature === 'cool') {
    return {
      key: '#38BDF8',
      shadow: '#090D16',
      accent: spec.styleBible.accentColor || '#2563EB',
      temperature,
    };
  }
  return {
    key: '#14B8A6',
    shadow: '#111827',
    accent: spec.styleBible.accentColor || '#F59E0B',
    temperature,
  };
}

function buildEnvironmentEntries(spec: VideoProjectSpec): EnvironmentBibleEntry[] {
  const isSchool3d = spec.scenes.some(
    (s) =>
      s.spotlight?.visualPreset?.startsWith('school3d-') ||
      s.visuals.some((v) => v.preset?.startsWith('school3d-')),
  );

  if (isSchool3d) {
    return [
      {
        id: 'env-aula-dorada',
        name: 'Aula escolar en hora dorada',
        locationDescription:
          'Salón luminoso con pupitres de madera cálida, pizarra suave al fondo y rayos de sol entrando por ventanales altos.',
        timeOfDay: 'Tarde cálida · Hora dorada',
        lightingMood: 'golden-hour',
        lightDirection: 'top-right',
        palette: {
          key: '#F59E0B',
          shadow: '#1C1410',
          accent: '#FDE68A',
          atmosphere: '#FEF3C7',
        },
        depthLayers: {
          backgroundPath: 'school3d/scene1-boy.jpg',
        },
        directorNotes: 'Mantener polvo volumétrico sutil y bokeh cremoso detrás del rostro.',
        status: 'draft',
      },
      {
        id: 'env-patio-sesion',
        name: 'Patio escolar y set fotográfico',
        locationDescription:
          'Patio exterior arbolado con guirnaldas de luz suave, set fotográfico portátil y reflejo cálido en césped.',
        timeOfDay: 'Atardecer suave',
        lightingMood: 'golden-hour',
        lightDirection: 'right',
        palette: {
          key: '#F59E0B',
          shadow: '#1E293B',
          accent: '#14B8A6',
          atmosphere: '#FFFBEB',
        },
        depthLayers: {
          backgroundPath: 'school3d/scene2-friends.jpg',
        },
        directorNotes: 'Conservar continuidad de uniformes azul marino y luz rasante dorada.',
        status: 'draft',
      },
      {
        id: 'env-hogar-recuerdo',
        name: 'Sala familiar emotiva',
        locationDescription:
          'Interior acogedor con lámpara cálida, estantería de recuerdos en bokeh y foco en el retrato impreso enmarcado.',
        timeOfDay: 'Interior cálido de tarde',
        lightingMood: 'warm-interior',
        lightDirection: 'left',
        palette: {
          key: '#D97706',
          shadow: '#1A120E',
          accent: '#FCD34D',
          atmosphere: '#FEF3C7',
        },
        depthLayers: {
          backgroundPath: 'school3d/scene4-family-grad.jpg',
        },
        directorNotes: 'Subir intimidad visual con profundidad de campo baja y luz suave en el rostro.',
        status: 'draft',
      },
    ];
  }

  return [
    {
      id: 'env-principal',
      name: `Escenario principal · ${spec.meta.visualStyle}`,
      locationDescription: `${spec.styleBible.artDirection}. Atmósfera: ${spec.styleBible.colorMood}.`,
      timeOfDay: spec.styleBible.lighting,
      lightingMood: inferLightingMood(spec, 'warmth'),
      lightDirection: 'top-right',
      palette: {
        key: spec.styleBible.accentColor,
        shadow: '#090D16',
        accent: spec.styleBible.secondaryColor,
        atmosphere: '#E2E8F0',
      },
      depthLayers: {},
      directorNotes: 'Escenario base editable; puedes cargar capas locales bg/mid/fg para paralaje 2.5D real.',
      status: 'draft',
    },
  ];
}

function buildCharacterEntries(spec: VideoProjectSpec): CharacterBibleEntry[] {
  const sourceChars =
    spec.characters.length > 0 ? spec.characters : spec.assetRegistry.characters;

  return sourceChars.map((ch) => {
    const wardrobeByScene: Record<string, string> = {};
    for (const sc of spec.scenes) {
      if (sc.character?.characterId === ch.id || sc.spotlight?.visualPreset?.includes('boy')) {
        wardrobeByScene[sc.id] =
          sc.id.includes('familiar') || sc.headline.toLowerCase().includes('tesoro')
            ? 'Toga y birrete de graduación'
            : ch.svgTraits.outfit === 'school-uniform'
              ? 'Uniforme escolar azul marino + corbata dorada'
              : `Vestuario estándar (${ch.svgTraits.outfit})`;
      }
    }

    return {
      id: ch.id,
      name: ch.name,
      role: ch.role,
      representationMode: ch.referenceImagePath ? 'photo-cutout' : 'vector-rig',
      referenceImagePath: ch.referenceImagePath,
      expressionAssetPaths: {},
      wardrobeByScene,
      palette: {
        primary: ch.svgTraits.shirtColor,
        secondary: ch.svgTraits.hairColor,
        accent: ch.svgTraits.accentColor,
      },
      personalityNotes: ch.appearancePrompt,
      consistencyAnchors: [
        `Tono de piel: ${ch.svgTraits.skinTone}`,
        `Cabello (${ch.svgTraits.hairStyle}): ${ch.svgTraits.hairColor}`,
        `Vestuario base: ${ch.svgTraits.outfit}`,
      ],
      directorNotes: 'Revisar proporciones, paleta y vestuario antes de aprobar el personaje.',
      version: 1,
      status: 'draft',
    };
  });
}

function pickEnvironmentForScene(
  scene: StoryboardScene,
  environments: EnvironmentBibleEntry[],
): string {
  if (environments.length === 1) return environments[0]!.id;
  const preset = scene.spotlight?.visualPreset ?? scene.visuals[0]?.preset ?? '';
  if (preset.includes('boy')) return environments[0]!.id;
  if (preset.includes('friends') || preset.includes('shutter')) {
    return environments[1]?.id ?? environments[0]!.id;
  }
  return environments[2]?.id ?? environments[environments.length - 1]!.id;
}

/**
 * Pure, browser-safe deterministic Stage 3 PreProductionPackage builder ($0 local).
 */
export function generatePreProductionPackage(spec: VideoProjectSpec): PreProductionPackage {
  const environments = buildEnvironmentEntries(spec);
  const characters = buildCharacterEntries(spec);
  const sortedScenes = [...spec.scenes].sort((a, b) => a.order - b.order);

  const visualScript: ShotDirectionSpec[] = sortedScenes.map((scene, idx) => {
    const isLast = idx === sortedScenes.length - 1;
    const beat = inferEmotionalBeat(scene, idx, sortedScenes.length);
    const lightingMood = inferLightingMood(spec, beat);
    const temperature = inferColorTemperature(spec, lightingMood);
    const referencePlatePath = resolvePlatePath(scene, spec);
    const renderMode = inferRenderMode(scene, referencePlatePath);
    const shotCode = `SH-${String(idx + 1).padStart(2, '0')}`;
    const envId = pickEnvironmentForScene(scene, environments);

    const charIds: string[] = [];
    if (scene.character?.characterId) {
      charIds.push(scene.character.characterId);
    } else if (characters[0] && (idx === 0 || idx === 1 || idx === 3)) {
      charIds.push(characters[0].id);
    }

    const wardrobeNotes = charIds
      .map((cid) => characters.find((c) => c.id === cid)?.wardrobeByScene[scene.id])
      .filter(Boolean)
      .join(' · ');

    return {
      sceneId: scene.id,
      order: idx + 1,
      shotCode,
      shotType: inferShotType(scene, idx, sortedScenes.length),
      cameraAngle: idx === 0 ? 'eye-level' : idx === 2 ? 'over-shoulder' : 'eye-level',
      framingRule:
        idx % 3 === 0
          ? 'centered-portrait'
          : idx % 3 === 1
            ? 'rule-of-thirds-left'
            : 'rule-of-thirds-right',
      subjectAction:
        scene.visualDescription.trim() ||
        `${scene.headline} — acción principal sincronizada con narración.`,
      gazeDirection: idx === 0 || isLast ? 'camera' : idx % 2 === 1 ? 'right' : 'left',
      emotionalBeat: beat,
      lightingMood,
      renderMode,
      environmentId: envId,
      characterIds: charIds,
      wardrobeNotes,
      colorSwatch: buildDefaultColorSwatch(spec, lightingMood, temperature),
      motivatedTransitionOut: inferMotivatedTransition(scene, isLast, beat),
      audioLeadSec: isLast ? 0 : -0.2,
      directorNotes: `Encuadre ${shotCode}: mantener legibilidad total dentro de zonas seguras 9:16.`,
      referencePlatePath,
      layeredPlate: referencePlatePath
        ? {
            backgroundPath: referencePlatePath,
            lightDirection:
              environments.find((e) => e.id === envId)?.lightDirection ?? 'top-right',
          }
        : undefined,
      captionSafeBottomPx: isLast ? 355 : 340,
      approvalStatus: 'draft',
    };
  });

  const colorScript: ColorScriptEntry[] = visualScript.map((shot) => ({
    sceneId: shot.sceneId,
    order: shot.order,
    shotCode: shot.shotCode,
    emotionalBeat: shot.emotionalBeat,
    temperature: shot.colorSwatch.temperature,
    keyColor: shot.colorSwatch.key,
    shadowColor: shot.colorSwatch.shadow,
    accentColor: shot.colorSwatch.accent,
    lightingMood: shot.lightingMood,
  }));

  return parsePreProductionPackage({
    version: '3.0.0',
    projectSlug: spec.meta.slug,
    updatedAt: new Date().toISOString(),
    artDirectionSummary: `${spec.styleBible.artDirection} · Iluminación: ${spec.styleBible.lighting}`,
    visualScript,
    characters,
    environments,
    colorScript,
    gate: {
      visualScriptApproved: false,
      charactersApproved: false,
      environmentsApproved: false,
      storyboardApproved: false,
      animaticApproved: false,
      notes: 'Pendiente revisión de dirección artística y animatic antes del render HD 1080×1920.',
    },
  });
}

/**
 * Reconciles an existing PreProductionPackage when scenes change without discarding approvals.
 */
export function syncPreProductionWithSpec(
  spec: VideoProjectSpec,
  existing: PreProductionPackage,
): PreProductionPackage {
  const fresh = generatePreProductionPackage(spec);
  const existingByScene = new Map(existing.visualScript.map((s) => [s.sceneId, s]));

  const visualScript: ShotDirectionSpec[] = fresh.visualScript.map((freshShot, idx) => {
    const prev = existingByScene.get(freshShot.sceneId);
    if (!prev) return freshShot;
    return {
      ...prev,
      order: idx + 1,
      shotCode: `SH-${String(idx + 1).padStart(2, '0')}`,
    };
  });

  const colorScript: ColorScriptEntry[] = visualScript.map((shot) => ({
    sceneId: shot.sceneId,
    order: shot.order,
    shotCode: shot.shotCode,
    emotionalBeat: shot.emotionalBeat,
    temperature: shot.colorSwatch.temperature,
    keyColor: shot.colorSwatch.key,
    shadowColor: shot.colorSwatch.shadow,
    accentColor: shot.colorSwatch.accent,
    lightingMood: shot.lightingMood,
  }));

  return parsePreProductionPackage({
    ...existing,
    projectSlug: spec.meta.slug,
    updatedAt: new Date().toISOString(),
    visualScript,
    colorScript,
  });
}

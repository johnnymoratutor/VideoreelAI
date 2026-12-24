import { type VideoProjectSpec } from '../schema/storyboard.schema';
import { resolveStoryboardTimeline } from '../timeline/sync-engine';
import { type PreProductionPackage } from './preproduction.schema';

export type ContinuitySeverity = 'error' | 'warning' | 'info';

export type ContinuityCategory =
  | 'character-continuity'
  | 'visual-continuity'
  | 'camera-transitions'
  | 'audio-sync'
  | 'layout-collision'
  | 'gate-readiness';

export interface ContinuityIssue {
  id: string;
  severity: ContinuitySeverity;
  category: ContinuityCategory;
  sceneId?: string;
  shotCode?: string;
  title: string;
  detail: string;
  suggestion: string;
}

export interface ContinuityAuditReport {
  projectSlug: string;
  auditedAt: string;
  score: number;
  passedForFinalRender: boolean;
  summary: {
    errors: number;
    warnings: number;
    infos: number;
    totalShots: number;
  };
  issues: ContinuityIssue[];
}

function isTimestampsLikelyEstimated(
  words: Array<{ startSec: number; endSec: number }>,
): boolean {
  if (words.length < 4) return false;
  // Proportional generator always begins at exact 0.220s
  return Math.abs(words[0]!.startSec - 0.22) < 0.002;
}

/**
 * Deterministic Stage 3 Continuity & Quality Auditor ($0 local).
 * Audits character/wardrobe continuity, Color Script coherence, camera & transition motivation,
 * narration/subtitle sync, geometric safe-zone caption collisions, and approval gates.
 */
export function auditProjectContinuity(
  spec: VideoProjectSpec,
  preprod: PreProductionPackage,
): ContinuityAuditReport {
  const issues: ContinuityIssue[] = [];
  const timeline = resolveStoryboardTimeline(spec);
  const sceneMap = new Map(timeline.spec.scenes.map((s) => [s.id, s]));
  const charMap = new Map(preprod.characters.map((c) => [c.id, c]));
  const envMap = new Map(preprod.environments.map((e) => [e.id, e]));

  const shots = [...preprod.visualScript].sort((a, b) => a.order - b.order);

  // 1. Shot-to-scene alignment check
  for (const scene of timeline.spec.scenes) {
    if (!shots.some((sh) => sh.sceneId === scene.id)) {
      issues.push({
        id: `missing-shot-${scene.id}`,
        severity: 'error',
        category: 'visual-continuity',
        sceneId: scene.id,
        title: `Escena "${scene.id}" sin plano en el Guion Visual`,
        detail: 'La escena existe en storyboard.json pero no tiene ficha de dirección en preproduction.json.',
        suggestion: 'Sincroniza la preproducción para generar el plano faltante.',
      });
    }
  }

  // 2. Per-shot checks (characters, environments, audio sync, geometric layout collisions)
  const captionBoxHeightPx = 104;
  const captionBottomPx = Math.max(195, spec.safeZones.bottom - 75);
  const captionTopY = spec.meta.height - captionBottomPx - captionBoxHeightPx;

  for (let i = 0; i < shots.length; i += 1) {
    const shot = shots[i]!;
    const scene = sceneMap.get(shot.sceneId);
    if (!scene) continue;

    // 2a. Environment reference check
    const env = envMap.get(shot.environmentId);
    if (!env) {
      issues.push({
        id: `missing-env-${shot.shotCode}`,
        severity: 'error',
        category: 'visual-continuity',
        sceneId: shot.sceneId,
        shotCode: shot.shotCode,
        title: `Escenario "${shot.environmentId}" inexistente en ${shot.shotCode}`,
        detail: 'El plano hace referencia a un escenario que no está registrado en la Biblia de Escenarios.',
        suggestion: 'Asigna un escenario válido y apruébalo antes del render.',
      });
    } else if (env.status !== 'approved') {
      issues.push({
        id: `unapproved-env-${shot.shotCode}`,
        severity: 'warning',
        category: 'gate-readiness',
        sceneId: shot.sceneId,
        shotCode: shot.shotCode,
        title: `Escenario "${env.name}" aún en estado ${env.status}`,
        detail: `El plano ${shot.shotCode} usa un escenario que todavía no ha sido aprobado por dirección artística.`,
        suggestion: 'Revisa iluminación/capas del escenario y márcalo como aprobado.',
      });
    }

    // 2b. Character reference & approval continuity
    for (const cid of shot.characterIds) {
      const char = charMap.get(cid);
      if (!char) {
        issues.push({
          id: `missing-char-${shot.shotCode}-${cid}`,
          severity: 'error',
          category: 'character-continuity',
          sceneId: shot.sceneId,
          shotCode: shot.shotCode,
          title: `Personaje "${cid}" no registrado en CharacterBible`,
          detail: `El plano ${shot.shotCode} referencia a "${cid}" pero no existe ficha de consistencia.`,
          suggestion: 'Registra el personaje en la Biblia de Personajes o corrige la referencia.',
        });
      } else if (char.status !== 'approved') {
        issues.push({
          id: `unapproved-char-${shot.shotCode}-${cid}`,
          severity: 'warning',
          category: 'character-continuity',
          sceneId: shot.sceneId,
          shotCode: shot.shotCode,
          title: `Personaje "${char.name}" pendiente de aprobación`,
          detail: `Usado en ${shot.shotCode} con modo "${char.representationMode}".`,
          suggestion: 'Revisa su paleta, referencia visual y vestuario en la pestaña Personajes.',
        });
      }
    }

    // 2c. Geometric collision check between DynamicCaptions and bottom scene content
    if (scene.narration.wordTimestamps.length > 0) {
      const contentBottomY = spec.meta.height - shot.captionSafeBottomPx;
      if (contentBottomY > captionTopY + 12) {
        issues.push({
          id: `caption-collision-${shot.shotCode}`,
          severity: 'error',
          category: 'layout-collision',
          sceneId: shot.sceneId,
          shotCode: shot.shotCode,
          title: `Posible colisión entre subtítulos y contenido inferior en ${shot.shotCode}`,
          detail: `El contenido baja hasta Y=${contentBottomY}px mientras DynamicCaptions inicia en Y=${captionTopY}px (solapamiento de ${contentBottomY - captionTopY}px).`,
          suggestion: `Sube captionSafeBottomPx al menos a ${captionBottomPx + captionBoxHeightPx + 32}px en ${shot.shotCode}.`,
        });
      }
    }

    // 2d. Audio & narration pacing check
    const wordsCount = scene.narration.text.trim().split(/\s+/).filter(Boolean).length;
    const effectiveWpm = scene.durationSec > 0 ? Math.round((wordsCount / scene.durationSec) * 60) : 0;
    if (effectiveWpm > 215) {
      issues.push({
        id: `pacing-fast-${shot.shotCode}`,
        severity: 'warning',
        category: 'audio-sync',
        sceneId: shot.sceneId,
        shotCode: shot.shotCode,
        title: `Ritmo de locución demasiado rápido en ${shot.shotCode} (${effectiveWpm} WPM)`,
        detail: `${wordsCount} palabras en ${scene.durationSec.toFixed(1)}s dificultan la lectura de subtítulos.`,
        suggestion: 'Amplía la duración del plano o acorta la narración para mantener 140–185 WPM.',
      });
    }

    if (
      scene.narration.wordTimestamps.length > 0 &&
      isTimestampsLikelyEstimated(scene.narration.wordTimestamps) &&
      spec.audio.narrationMode === 'imported'
    ) {
      issues.push({
        id: `estimated-timestamps-${shot.shotCode}`,
        severity: 'warning',
        category: 'audio-sync',
        sceneId: shot.sceneId,
        shotCode: shot.shotCode,
        title: `Subtítulos estimados (no medidos) en ${shot.shotCode}`,
        detail: 'Hay audio importado pero los wordTimestamps parecen estimados proporcionalmente.',
        suggestion: 'Importa timestamps reales (WordBoundary JSON) para sincronización exacta al milisegundo.',
      });
    }

    // 2e. Transitions unsuitable for emotional/documentary storytelling
    if (
      (spec.meta.narrativeTone === 'inspirador' || spec.meta.narrativeTone === 'documental') &&
      (scene.transitionOut.type === 'flip' || scene.transitionOut.type === 'clockWipe')
    ) {
      issues.push({
        id: `ppt-transition-${shot.shotCode}`,
        severity: 'warning',
        category: 'camera-transitions',
        sceneId: shot.sceneId,
        shotCode: shot.shotCode,
        title: `Transición estilo diapositiva ("${scene.transitionOut.type}") en ${shot.shotCode}`,
        detail: 'En relatos emotivos o documentales, flip/clockWipe rompe la inmersión cinematográfica.',
        suggestion: 'Usa cross-dissolve, light-leak, shutter-flash o corte motivado.',
      });
    }

    // 2f. Contiguous shot continuity checks (i vs i-1)
    if (i > 0) {
      const prevShot = shots[i - 1]!;
      if (prevShot.renderMode !== shot.renderMode) {
        issues.push({
          id: `render-mode-jump-${prevShot.shotCode}-${shot.shotCode}`,
          severity: 'warning',
          category: 'visual-continuity',
          sceneId: shot.sceneId,
          shotCode: shot.shotCode,
          title: `Salto de estilo visual entre ${prevShot.shotCode} (${prevShot.renderMode}) y ${shot.shotCode} (${shot.renderMode})`,
          detail: 'Mezclar plantillas UI con cine full-bleed sin motivo quiebra la unidad visual.',
          suggestion: 'Unifica el renderMode en ambos planos o declara un cambio de acto intencional.',
        });
      }

      if (
        prevShot.colorSwatch.temperature === 'warm' &&
        shot.colorSwatch.temperature === 'cool' &&
        shot.emotionalBeat !== 'call-to-action'
      ) {
        issues.push({
          id: `color-jump-${prevShot.shotCode}-${shot.shotCode}`,
          severity: 'info',
          category: 'visual-continuity',
          sceneId: shot.sceneId,
          shotCode: shot.shotCode,
          title: `Cambio de temperatura cromática (${prevShot.colorSwatch.temperature} → ${shot.colorSwatch.temperature})`,
          detail: `Revisa el Color Script entre ${prevShot.shotCode} y ${shot.shotCode} para confirmar intención emocional.`,
          suggestion: 'Alinea las paletas cálidas/frías o suaviza el corte con light-leak/cross-dissolve.',
        });
      }
    }
  }

  // 3. Global audio check
  if (spec.audio.narrationMode === 'silent' && !spec.audio.narrationFilePath) {
    issues.push({
      id: 'silent-audio-info',
      severity: 'info',
      category: 'audio-sync',
      title: 'Proyecto en modo pista silenciosa ($0)',
      detail: 'No se ha adjuntado archivo .wav/.mp3 de narración todavía.',
      suggestion: 'Importa una voz local (.wav/.mp3) para validar el ritmo real en el animatic.',
    });
  }

  // 4. Gate readiness overview
  const unapprovedGates: string[] = [];
  if (!preprod.gate.visualScriptApproved) unapprovedGates.push('Guion Visual');
  if (!preprod.gate.charactersApproved) unapprovedGates.push('Personajes');
  if (!preprod.gate.environmentsApproved) unapprovedGates.push('Escenarios');
  if (!preprod.gate.storyboardApproved) unapprovedGates.push('Storyboard Gráfico');
  if (!preprod.gate.animaticApproved) unapprovedGates.push('Animatic');

  if (unapprovedGates.length > 0) {
    issues.push({
      id: 'pending-preprod-gates',
      severity: 'info',
      category: 'gate-readiness',
      title: `Compuertas de preproducción pendientes (${unapprovedGates.length}/5)`,
      detail: `Faltan por aprobar: ${unapprovedGates.join(', ')}.`,
      suggestion: 'Completa las aprobaciones en la vista de Preproducción antes del render final 1080×1920.',
    });
  }

  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.filter((i) => i.severity === 'warning').length;
  const infos = issues.filter((i) => i.severity === 'info').length;

  const rawScore = 100 - errors * 22 - warnings * 6 - Math.min(infos, 3) * 2;
  const score = Math.max(0, Math.min(100, rawScore));

  return {
    projectSlug: spec.meta.slug,
    auditedAt: new Date().toISOString(),
    score,
    passedForFinalRender: errors === 0,
    summary: {
      errors,
      warnings,
      infos,
      totalShots: shots.length,
    },
    issues,
  };
}

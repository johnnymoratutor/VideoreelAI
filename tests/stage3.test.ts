import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  generatePreProductionPackage,
  syncPreProductionWithSpec,
} from '../src/core/preproduction/builder';
import { auditProjectContinuity } from '../src/core/preproduction/continuity-auditor';
import {
  approveFullPreProduction,
  evaluatePreProductionGate,
} from '../src/core/preproduction/gate';
import {
  buildShotStoryboardSvg,
  buildStoryboardContactSheetHtml,
} from '../src/core/preproduction/storyboard-svg';
import { parseVideoProjectSpec } from '../src/core/schema/storyboard.schema';
import { reorderScenes } from '../src/core/storyboard/operations';
import { DEFAULT_STORYBOARD_SPEC } from '../src/remotion/compositions/default-storyboard';

describe('Stage 3 — Dirección Artística y Preproducción', () => {
  it('generates a complete PreProductionPackage ($0 local) with visual script, characters, environments, color script, and unapproved gate', () => {
    const preprod = generatePreProductionPackage(DEFAULT_STORYBOARD_SPEC);

    expect(preprod.version).toBe('3.0.0');
    expect(preprod.visualScript.length).toBe(DEFAULT_STORYBOARD_SPEC.scenes.length);
    expect(preprod.colorScript.length).toBe(DEFAULT_STORYBOARD_SPEC.scenes.length);
    expect(preprod.environments.length).toBeGreaterThanOrEqual(1);
    expect(preprod.characters.length).toBe(DEFAULT_STORYBOARD_SPEC.characters.length);
    expect(preprod.gate.visualScriptApproved).toBe(false);
    expect(preprod.gate.animaticApproved).toBe(false);
  });

  it('reconciles preproduction shots without losing approvals when scenes are reordered', () => {
    const initial = generatePreProductionPackage(DEFAULT_STORYBOARD_SPEC);
    const firstSceneId = initial.visualScript[0]!.sceneId;
    const edited = {
      ...initial,
      visualScript: initial.visualScript.map((sh) =>
        sh.sceneId === firstSceneId
          ? { ...sh, approvalStatus: 'approved' as const, directorNotes: 'Plano clave aprobado' }
          : sh,
      ),
    };

    const reorderedSpec = reorderScenes(DEFAULT_STORYBOARD_SPEC, 0, 1);
    const synced = syncPreProductionWithSpec(reorderedSpec, edited);

    const movedShot = synced.visualScript.find((s) => s.sceneId === firstSceneId);
    expect(movedShot?.order).toBe(2);
    expect(movedShot?.shotCode).toBe('SH-02');
    expect(movedShot?.approvalStatus).toBe('approved');
    expect(movedShot?.directorNotes).toBe('Plano clave aprobado');
  });

  it('detects geometric caption collision errors and blocks PreProductionGate until fixed and approved', () => {
    const preprod = generatePreProductionPackage(DEFAULT_STORYBOARD_SPEC);
    // Force an overlapping bottom margin (< caption top boundary)
    const broken = {
      ...preprod,
      visualScript: preprod.visualScript.map((sh, idx) =>
        idx === 0 ? { ...sh, captionSafeBottomPx: 200 } : sh,
      ),
    };

    const audit = auditProjectContinuity(DEFAULT_STORYBOARD_SPEC, broken);
    expect(audit.passedForFinalRender).toBe(false);
    expect(audit.issues.some((i) => i.category === 'layout-collision' && i.severity === 'error')).toBe(
      true,
    );

    // Even if all 5 gates are toggled, critical continuity errors still block final HD render
    const forceApproved = approveFullPreProduction(broken);
    const gate = evaluatePreProductionGate(DEFAULT_STORYBOARD_SPEC, forceApproved);
    expect(gate.canRenderFinal).toBe(false);
    expect(gate.blockingReasons.some((r) => r.includes('ContinuityAuditor'))).toBe(true);
  });

  it('unlocks final HD render once continuity has 0 errors and all 5 pre-production gates are approved', () => {
    const preprod = generatePreProductionPackage(DEFAULT_STORYBOARD_SPEC);
    const beforeGate = evaluatePreProductionGate(DEFAULT_STORYBOARD_SPEC, preprod);
    expect(beforeGate.canRenderFinal).toBe(false);
    expect(beforeGate.gateProgress.completed).toBe(0);

    const approved = approveFullPreProduction(preprod, 'Johnny Mora');
    const afterGate = evaluatePreProductionGate(DEFAULT_STORYBOARD_SPEC, approved);
    expect(afterGate.audit.summary.errors).toBe(0);
    expect(afterGate.gateProgress.completed).toBe(5);
    expect(afterGate.gateProgress.percent).toBe(100);
    expect(afterGate.canRenderFinal).toBe(true);
    expect(afterGate.blockingReasons).toHaveLength(0);
  });

  it('generates valid 9:16 graphic storyboard SVG panels and HTML contact sheets', () => {
    const preprod = generatePreProductionPackage(DEFAULT_STORYBOARD_SPEC);
    const svg = buildShotStoryboardSvg(
      DEFAULT_STORYBOARD_SPEC.scenes[0]!,
      preprod.visualScript[0]!,
    );
    expect(svg).toContain('viewBox="0 0 540 960"');
    expect(svg).toContain('SH-01');
    expect(svg).toContain('ZONA LIBRE SOBRE SUBTÍTULOS');

    const html = buildStoryboardContactSheetHtml(DEFAULT_STORYBOARD_SPEC, preprod);
    expect(html).toContain('Storyboard Gráfico 9:16');
    expect(html).toContain('data:image/svg+xml;base64,');
  });

  it('audits the real FotoAprendizaje 3D school promo storyboard cleanly with 0 critical errors', async () => {
    const sbPath = path.resolve(
      process.cwd(),
      'projects/fotoaprendizaje-escolar-3d/storyboard.json',
    );
    const spec = parseVideoProjectSpec(JSON.parse(await readFile(sbPath, 'utf-8')));
    const preprod = generatePreProductionPackage(spec);

    expect(preprod.visualScript).toHaveLength(5);
    expect(preprod.visualScript.every((s) => s.renderMode === 'full-bleed-cinema')).toBe(true);
    expect(preprod.environments.length).toBe(3);

    const approved = approveFullPreProduction(preprod);
    const gate = evaluatePreProductionGate(spec, approved);
    expect(gate.audit.summary.errors).toBe(0);
    expect(gate.canRenderFinal).toBe(true);
  });
});

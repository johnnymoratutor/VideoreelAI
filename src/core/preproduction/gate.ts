import { type VideoProjectSpec } from '../schema/storyboard.schema';
import { auditProjectContinuity, type ContinuityAuditReport } from './continuity-auditor';
import { type PreProductionPackage } from './preproduction.schema';

export interface GateEvaluationResult {
  canRenderFinal: boolean;
  blockingReasons: string[];
  gateProgress: {
    completed: number;
    total: 5;
    percent: number;
  };
  audit: ContinuityAuditReport;
}

/**
 * Evaluates whether a project satisfies all 5 Pre-Production Approval Gates
 * and has zero critical continuity errors before allowing a heavy 1080×1920 final render.
 */
export function evaluatePreProductionGate(
  spec: VideoProjectSpec,
  preprod: PreProductionPackage,
  existingAudit?: ContinuityAuditReport,
): GateEvaluationResult {
  const audit = existingAudit ?? auditProjectContinuity(spec, preprod);
  const blockingReasons: string[] = [];

  const flags = [
    { ok: preprod.gate.visualScriptApproved, label: 'Guion Visual (Shot List) no aprobado' },
    { ok: preprod.gate.charactersApproved, label: 'Diseño de Personajes no aprobado' },
    { ok: preprod.gate.environmentsApproved, label: 'Escenarios y Color Script no aprobados' },
    { ok: preprod.gate.storyboardApproved, label: 'Storyboard Gráfico 9:16 no aprobado' },
    { ok: preprod.gate.animaticApproved, label: 'Animatic de ritmo no aprobado' },
  ];

  let completed = 0;
  for (const flag of flags) {
    if (flag.ok) {
      completed += 1;
    } else {
      blockingReasons.push(flag.label);
    }
  }

  const unapprovedChars = preprod.characters.filter((c) => c.status !== 'approved');
  if (preprod.gate.charactersApproved && unapprovedChars.length > 0) {
    blockingReasons.push(
      `Hay personajes sin aprobar individualmente: ${unapprovedChars.map((c) => c.name).join(', ')}`,
    );
  }

  const unapprovedEnvs = preprod.environments.filter((e) => e.status !== 'approved');
  if (preprod.gate.environmentsApproved && unapprovedEnvs.length > 0) {
    blockingReasons.push(
      `Hay escenarios sin aprobar individualmente: ${unapprovedEnvs.map((e) => e.name).join(', ')}`,
    );
  }

  if (!audit.passedForFinalRender) {
    blockingReasons.push(
      `ContinuityAuditor detectó ${audit.summary.errors} error(es) crítico(s) de continuidad o colisión.`,
    );
  }

  return {
    canRenderFinal: blockingReasons.length === 0,
    blockingReasons,
    gateProgress: {
      completed,
      total: 5,
      percent: Math.round((completed / 5) * 100),
    },
    audit,
  };
}

/**
 * Helper to approve all characters, environments, shots, and the 5 pre-production gates
 * once the director signs off on the package.
 */
export function approveFullPreProduction(
  preprod: PreProductionPackage,
  approvedBy = 'Director Artístico',
): PreProductionPackage {
  const now = new Date().toISOString();
  return {
    ...preprod,
    updatedAt: now,
    visualScript: preprod.visualScript.map((shot) => ({
      ...shot,
      approvalStatus: 'approved',
    })),
    characters: preprod.characters.map((ch) => ({
      ...ch,
      status: 'approved',
      approvedAt: ch.approvedAt ?? now,
    })),
    environments: preprod.environments.map((env) => ({
      ...env,
      status: 'approved',
      approvedAt: env.approvedAt ?? now,
    })),
    gate: {
      ...preprod.gate,
      visualScriptApproved: true,
      charactersApproved: true,
      environmentsApproved: true,
      storyboardApproved: true,
      animaticApproved: true,
      approvedBy,
      approvedAt: now,
    },
  };
}

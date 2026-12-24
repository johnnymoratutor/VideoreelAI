import path from 'node:path';
import { loadAndResolveStoryboard } from '../core/orchestrator/pipeline';
import { evaluatePreProductionGate } from '../core/preproduction/gate';
import { loadOrCreatePreProduction } from '../core/preproduction/generator';

function resolveStoryboardArg(): string {
  const pos = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : undefined;
  const slugIdx = process.argv.indexOf('--slug');
  const slug = slugIdx !== -1 ? process.argv[slugIdx + 1] : undefined;
  if (pos) return path.resolve(pos);
  if (slug) return path.resolve(process.cwd(), 'projects', slug, 'storyboard.json');
  return path.resolve(process.cwd(), 'projects', 'fotoaprendizaje-escolar-3d', 'storyboard.json');
}

async function main(): Promise<void> {
  const storyboardPath = resolveStoryboardArg();
  const timeline = await loadAndResolveStoryboard(storyboardPath);
  const { preprod } = await loadOrCreatePreProduction(storyboardPath, timeline.spec);
  const gate = evaluatePreProductionGate(timeline.spec, preprod);

  console.log('\n=== Etapa 3 · Auditoría de Continuidad y Compuerta de Preproducción ===');
  console.log(`Proyecto:        ${timeline.spec.meta.slug}`);
  console.log(`Score:           ${gate.audit.score}/100`);
  console.log(
    `Resumen:         ${gate.audit.summary.errors} error(es) · ${gate.audit.summary.warnings} alerta(s) · ${gate.audit.summary.infos} nota(s)`,
  );
  console.log(`Compuertas:      ${gate.gateProgress.completed}/5 (${gate.gateProgress.percent}%)`);
  console.log(`Estado HD 1080p: ${gate.canRenderFinal ? 'APROBADO PARA RENDER' : 'BLOQUEADO'}`);

  if (gate.audit.issues.length > 0) {
    console.log('\nHallazgos:');
    for (const issue of gate.audit.issues) {
      const prefix = issue.severity.toUpperCase().padEnd(7, ' ');
      const tag = issue.shotCode ? `[${issue.shotCode}] ` : '';
      console.log(`  ${prefix} ${tag}${issue.title}`);
      console.log(`          ${issue.detail}`);
      console.log(`          → ${issue.suggestion}`);
    }
  } else {
    console.log('\nSin hallazgos: continuidad visual, audio y zonas seguras verificadas.');
  }
}

main().catch((err) => {
  console.error('Error ejecutando auditoría de continuidad:', err);
  process.exit(1);
});

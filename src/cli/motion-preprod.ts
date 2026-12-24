import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadAndResolveStoryboard } from '../core/orchestrator/pipeline';
import { approveFullPreProduction, evaluatePreProductionGate } from '../core/preproduction/gate';
import {
  loadOrCreatePreProduction,
  savePreProduction,
} from '../core/preproduction/generator';
import { buildStoryboardContactSheetHtml } from '../core/preproduction/storyboard-svg';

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
  const approveAll = process.argv.includes('--approve-all');

  const timeline = await loadAndResolveStoryboard(storyboardPath);
  let { preprodPath, preprod, created } = await loadOrCreatePreProduction(
    storyboardPath,
    timeline.spec,
  );

  if (approveAll) {
    preprod = await savePreProduction(storyboardPath, approveFullPreProduction(preprod));
  }

  const contactSheetPath = path.join(path.dirname(storyboardPath), 'storyboard-contact-sheet.html');
  await writeFile(contactSheetPath, buildStoryboardContactSheetHtml(timeline.spec, preprod), 'utf-8');

  const gate = evaluatePreProductionGate(timeline.spec, preprod);

  console.log('\n=== Etapa 3 · Paquete de Preproducción y Dirección Artística ===');
  console.log(`Proyecto:           ${timeline.spec.meta.title}`);
  console.log(`Preproducción JSON: ${preprodPath} (${created ? 'creado' : 'sincronizado'})`);
  console.log(`Storyboard HTML:    ${contactSheetPath}`);
  console.log(`Planos visuales:    ${preprod.visualScript.length}`);
  console.log(`Personajes:         ${preprod.characters.length}`);
  console.log(`Escenarios:         ${preprod.environments.length}`);
  console.log(`Score continuidad:  ${gate.audit.score}/100 (errores: ${gate.audit.summary.errors}, alertas: ${gate.audit.summary.warnings})`);
  console.log(`Compuertas:         ${gate.gateProgress.completed}/5 (${gate.gateProgress.percent}%)`);
  console.log(`Render final HD:    ${gate.canRenderFinal ? 'HABILITADO' : 'BLOQUEADO hasta aprobación'}`);
  if (gate.blockingReasons.length > 0) {
    console.log('Motivos pendientes:');
    for (const reason of gate.blockingReasons) {
      console.log(`  - ${reason}`);
    }
  }
}

main().catch((err) => {
  console.error('Error en preproducción:', err);
  process.exit(1);
});

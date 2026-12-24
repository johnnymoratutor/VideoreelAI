import { planVideoProject } from '../core/orchestrator/pipeline';
import {
  type NarrativeTone,
  type PublishFormat,
  type VisualStyleId,
} from '../core/schema/storyboard.schema';

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return undefined;
  return process.argv[idx + 1];
}

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

async function main(): Promise<void> {
  const topic =
    parseArg('--topic') || '3 claves de luz y composición para fotos profesionales';
  const slug = parseArg('--slug');
  const objective = parseArg('--objective');
  const audience = parseArg('--audience');
  const publishFormat = parseArg('--format') as PublishFormat | undefined;
  const visualStyle = parseArg('--style') as VisualStyleId | undefined;
  const providerArg = parseArg('--provider');
  const provider = providerArg === 'gemini' ? 'gemini' : 'local';
  const toneArg = parseArg('--tone') as NarrativeTone | undefined;
  const durationArg = parseArg('--duration');
  const narrationFilePath = parseArg('--audio');
  const musicFilePath = parseArg('--music');
  const dryRun = hasFlag('--dry-run');

  const result = await planVideoProject({
    topic,
    slug,
    objective,
    audience,
    publishFormat: publishFormat ?? 'instagram-reels',
    visualStyle: visualStyle ?? 'modern-motion',
    provider,
    tone: toneArg ?? 'educativo',
    targetDurationSec: durationArg ? Number(durationArg) : 30,
    narrationFilePath,
    musicFilePath,
    dryRun,
  });

  console.log('=== FotoAprendizaje Motion AI — Planificación de Storyboard ===');
  console.log(`Proveedor:        ${result.generation.providerName}`);
  console.log(`Estilo visual:    ${result.timeline.spec.meta.visualStyle}`);
  console.log(`Formato:          ${result.timeline.spec.meta.publishFormat}`);
  console.log(`Desde caché:      ${result.generation.fromCache ? 'sí' : 'no'}`);
  console.log(`Dry-run:          ${result.generation.dryRun ? 'sí' : 'no'}`);
  console.log(`Costo estimado:   $${result.generation.estimatedCostUsd.toFixed(4)} USD`);
  console.log(`Storyboard JSON:  ${result.storyboardPath}`);
  console.log(
    `Escenas:          ${result.timeline.scenes.length} · Duración total: ${result.timeline.totalDurationSec.toFixed(2)} s (${result.timeline.totalDurationFrames} frames @ ${result.timeline.fps} fps)`,
  );

  for (const sc of result.timeline.scenes) {
    console.log(
      `  [${String(sc.order).padStart(2, '0')}] ${sc.sceneId} — ${sc.durationSec.toFixed(2)}s (${sc.durationFrames}f, trans=${sc.transitionOutFrames}f)`,
    );
  }

  if (result.generation.promptPreview) {
    console.log('\n--- Vista previa de prompt (dry-run, sin llamadas externas) ---');
    console.log(result.generation.promptPreview);
  }
}

main().catch((err) => {
  console.error('Error planificando storyboard:', err);
  process.exit(1);
});

import path from 'node:path';
import { loadAndResolveStoryboard } from '../core/orchestrator/pipeline';

async function main(): Promise<void> {
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error('Uso: pnpm motion:validate <ruta/al/storyboard.json>');
    process.exit(1);
  }

  const resolvedPath = path.resolve(inputPath);
  const timeline = await loadAndResolveStoryboard(resolvedPath);

  console.log('=== Validación de Storyboard Exitosa ===');
  console.log(`Archivo:          ${resolvedPath}`);
  console.log(`Título:           ${timeline.spec.meta.title}`);
  console.log(
    `Formato:          ${timeline.spec.meta.width}×${timeline.spec.meta.height} @ ${timeline.fps} fps`,
  );
  console.log(
    `Duración total:   ${timeline.totalDurationSec.toFixed(2)} s (${timeline.totalDurationFrames} frames)`,
  );
  console.log(`Personajes:       ${timeline.spec.characters.map((c) => c.name).join(', ')}`);
  console.log(`Modo de audio:    ${timeline.spec.audio.narrationMode}`);
  console.log(`Escenas válidas:  ${timeline.scenes.length}`);
}

main().catch((err) => {
  console.error('Storyboard inválido:', err);
  process.exit(1);
});

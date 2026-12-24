import path from 'node:path';
import { renderAnimaticToMp4 } from '../media/render-service';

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
  const hideGuides = process.argv.includes('--no-guides');

  const result = await renderAnimaticToMp4(storyboardPath, {
    showDirectorGuides: !hideGuides,
    onProgress: (ev) => {
      console.log(`[${String(ev.percent).padStart(3, ' ')}%] ${ev.message}`);
    },
  });

  console.log('\n=== Etapa 3 · Animatic Borrador Generado y Validado ===');
  console.log(`Animatic MP4:      ${result.animaticMp4Path}`);
  console.log(`Storyboard HTML:   ${result.contactSheetHtmlPath}`);
  console.log(`Preproducción:     ${result.preprodPath}`);
  console.log(`Tiempo de render:  ${result.renderElapsedSec} s`);
  console.log(`Tamaño:            ${(result.probe.fileSizeBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Duración:          ${result.probe.durationSeconds.toFixed(2)} s`);
  console.log(
    `Video:             ${result.probe.video?.codec} · ${result.probe.video?.width}×${result.probe.video?.height} · ${result.probe.video?.pixFmt} · ${result.probe.video?.fps} fps`,
  );
  console.log(
    `Audio:             ${result.probe.audio?.codec} · ${result.probe.audio?.sampleRate} Hz · ${result.probe.audio?.channels} ch`,
  );
}

main().catch((err) => {
  console.error('Error generando Animatic:', err);
  process.exit(1);
});

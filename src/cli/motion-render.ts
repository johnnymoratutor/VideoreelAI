import path from 'node:path';
import { planVideoProject } from '../core/orchestrator/pipeline';
import { type VisualStyleId } from '../core/schema/storyboard.schema';
import { renderStoryboardToMp4 } from '../media/render-service';

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return undefined;
  return process.argv[idx + 1];
}

async function main(): Promise<void> {
  const positionalArg =
    process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : undefined;

  let storyboardPath: string;
  if (positionalArg) {
    storyboardPath = path.resolve(positionalArg);
  } else {
    const planned = await planVideoProject({
      topic: parseArg('--topic') || '3 claves de luz y composición para fotos profesionales',
      slug: parseArg('--slug') || 'demo-etapa2b',
      visualStyle: (parseArg('--style') as VisualStyleId | undefined) || 'modern-motion',
      provider: 'local',
      targetDurationSec: Number(parseArg('--duration') || 30),
      narrationFilePath: parseArg('--audio'),
      musicFilePath: parseArg('--music'),
    });
    storyboardPath = planned.storyboardPath;
  }

  const skipPreProductionGate = process.argv.includes('--skip-preprod-gate');
  const result = await renderStoryboardToMp4(storyboardPath, {
    skipPreProductionGate,
    onProgress: (ev) => {
      console.log(`[${String(ev.percent).padStart(3, ' ')}%] ${ev.message}`);
    },
  });

  console.log('\n=== Video MP4 generado y validado exitosamente ===');
  console.log(`Storyboard:  ${result.storyboardPath}`);
  console.log(`MP4 final:   ${result.mp4Path}`);
  console.log(`Tamaño:      ${(result.probe.fileSizeBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`Duración:    ${result.probe.durationSeconds.toFixed(2)} s`);
  console.log(
    `Video:       ${result.probe.video?.codec} · ${result.probe.video?.width}×${result.probe.video?.height} · ${result.probe.video?.pixFmt} · ${result.probe.video?.fps} fps`,
  );
  console.log(
    `Audio:       ${result.probe.audio?.codec} · ${result.probe.audio?.sampleRate} Hz · ${result.probe.audio?.channels} ch`,
  );
  console.log(`Capturas (${result.capturePaths.length}):`);
  for (const p of result.capturePaths) {
    console.log(`  - ${p}`);
  }
}

main().catch((err) => {
  console.error('Error renderizando storyboard:', err);
  process.exit(1);
});

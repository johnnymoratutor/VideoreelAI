import { CATEGORY_LABELS } from '../automation/schema/automation.schema';
import { runWeeklyEditorialBatch } from '../automation/orchestrator/weekly-runner';

function parseArgs(argv: string[]) {
  let render = false;
  let voiceover: boolean | undefined;
  let forceRender = false;
  let concurrency = Number(process.env.REMOTION_CONCURRENCY || 3);

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--render') {
      render = true;
    } else if (arg === '--voiceover') {
      voiceover = true;
    } else if (arg === '--no-voiceover') {
      voiceover = false;
    } else if (arg === '--force-render') {
      forceRender = true;
    } else if (arg === '--concurrency' && argv[i + 1]) {
      concurrency = Math.max(1, Number(argv[i + 1]) || 3);
      i += 1;
    }
  }

  return { render, voiceover, forceRender, concurrency };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const publishMode = process.env.INSTAGRAM_PUBLISH_MODE === 'live' ? 'live' : 'dry-run';

  console.log('==================================================================');
  console.log('FotoAprendizaje Motion AI — Automatización Editorial Semanal (Etapa 4)');
  console.log(
    `Modo publicación: ${publishMode.toUpperCase()} | Render MP4: ${args.render ? 'SÍ (1080×1920)' : 'NO'} | Voz en off: ${(args.voiceover ?? args.render) ? 'SÍ (es-DO-EmilioNeural)' : 'NO'} | Costo APIs: US$0.00`,
  );
  console.log('==================================================================');

  const result = await runWeeklyEditorialBatch({
    renderVideos: args.render,
    generateVoiceover: args.voiceover,
    forceRender: args.forceRender,
    concurrency: args.concurrency,
    onLog: (msg) => console.log(msg),
  });

  console.log('');
  console.log(`Semana editorial: ${result.weekId}`);
  console.log(
    `Ítems creados: ${result.createdItems.length} | Duplicados omitidos: ${result.skippedDuplicates}`,
  );
  console.log('');

  for (const item of result.createdItems) {
    const cat = CATEGORY_LABELS[item.category];
    console.log(`------------------------------------------------------------------`);
    console.log(`[${cat.code} · ${cat.name}] ${item.topicTitle}`);
    console.log(`  ID: ${item.id} | Estado: ${item.status} | Modo: ${item.publishMode}`);
    console.log(`  Programado (RD): ${item.scheduledLocalLabel}`);
    console.log(`  Proyecto: ${item.projectSlug}`);
    console.log(`  Storyboard: ${item.storyboardPath}`);
    console.log(`  MP4: ${item.mp4Path ?? '(pendiente de render)'}`);
    console.log(
      `  QA: passed=${item.qualityCheck.passed} | continuity=${item.qualityCheck.continuityScore}/100 | ffprobe=${item.qualityCheck.ffprobeValid} | dur=${item.qualityCheck.durationSec ?? '?'}s`,
    );
    console.log(`  Copy (${item.copy.characterCount}/2200 caracteres):`);
    console.log(
      item.copy.fullCaption
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n'),
    );
  }

  console.log('------------------------------------------------------------------');
  console.log('Cola guardada en automation/queue.json (ninguna publicación real enviada).');
}

main().catch((err: unknown) => {
  console.error('Error en motion:weekly:', err instanceof Error ? err.message : err);
  process.exit(1);
});

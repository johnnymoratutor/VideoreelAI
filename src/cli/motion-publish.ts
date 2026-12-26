import { dispatchScheduledPublications } from '../automation/orchestrator/weekly-runner';

function parseArgs(argv: string[]) {
  const dryRunFlag = argv.includes('--dry-run');
  const includeFuture = argv.includes('--include-future');
  return { dryRunFlag, includeFuture };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (args.dryRunFlag && process.env.INSTAGRAM_PUBLISH_MODE === 'live') {
    process.env.INSTAGRAM_PUBLISH_MODE = 'dry-run';
  }

  const effectiveMode = process.env.INSTAGRAM_PUBLISH_MODE === 'live' ? 'live' : 'dry-run';

  console.log('==================================================================');
  console.log('FotoAprendizaje Motion AI — Despachador de Publicación Instagram');
  console.log(
    `Modo efectivo: ${effectiveMode.toUpperCase()} | Incluir futuros (solo dry-run): ${args.includeFuture}`,
  );
  console.log('==================================================================');

  const outcome = await dispatchScheduledPublications({
    includeFutureInDryRun: args.includeFuture,
  });

  console.log(
    `Procesados: ${outcome.processed.length} | Omitidos (ya publicados / idempotencia): ${outcome.skippedAlreadyPublished}`,
  );

  for (const entry of outcome.processed) {
    console.log(`------------------------------------------------------------------`);
    console.log(`Post: ${entry.postId} -> success=${entry.result.success} (${entry.result.mode})`);
    if (entry.result.mediaId) console.log(`  Media ID: ${entry.result.mediaId}`);
    if (entry.result.permalink) console.log(`  Enlace:   ${entry.result.permalink}`);
    if (entry.result.error) console.log(`  Error:    ${entry.result.error}`);
    for (const step of entry.result.stepsLog) {
      console.log(`  · ${step}`);
    }
  }
}

main().catch((err: unknown) => {
  console.error('Error en motion:publish:', err instanceof Error ? err.message : err);
  process.exit(1);
});

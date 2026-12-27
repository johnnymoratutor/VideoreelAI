import {
  AnalyticsCollector,
  createAnalyticsAdapter,
  type InstagramAdapterMode,
  instagramAdapterModeSchema,
  IntelligenceStore,
} from '../intelligence';

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 ? process.argv[idx + 1] : undefined;
}

async function main() {
  const modeArg = parseArg('--mode');
  const force = process.argv.includes('--force');
  const dataDir = parseArg('--data-dir');

  const store = new IntelligenceStore(dataDir);
  const config = await store.loadConfig();

  const effectiveMode: InstagramAdapterMode = modeArg
    ? instagramAdapterModeSchema.parse(modeArg)
    : config.adapterMode;

  const adapter = createAnalyticsAdapter({
    ...config,
    adapterMode: effectiveMode,
  });

  const collector = new AnalyticsCollector({ store, adapter });
  const summary = await collector.syncAnalytics({ force });

  console.log(JSON.stringify(summary, null, 2));
  if (summary.errors.length > 0 && summary.snapshotsAppended === 0 && !summary.skippedByKillSwitch) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});

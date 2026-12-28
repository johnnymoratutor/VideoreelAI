import { YouTubeDistributionService } from '../youtube';

async function main() {
  const args = new Set(process.argv.slice(2));
  const service = new YouTubeDistributionService();
  const config = await service.store.loadConfig();

  console.log(
    `[Stage 6 YouTube] Modo: ${config.adapterMode} | Privacidad default: ${config.defaultPrivacyStatus} | Público permitido: ${config.allowPublicPublishing} | KillSwitch: ${config.killSwitch}`,
  );

  if (args.has('--dispatch')) {
    const dispatchRes = await service.dispatchScheduled({
      includeFutureInMock: args.has('--include-future'),
    });
    console.log(
      `[Stage 6 YouTube] Dispatch completado: ${dispatchRes.processed.length} procesados · ${dispatchRes.skipped} omitidos.`,
    );
  }

  const statsRes = await service.syncStatistics();
  console.log(
    `[Stage 6 YouTube] Estadísticas sincronizadas: ${statsRes.syncedCount} videos · +${statsRes.snapshotsAppended} snapshots históricos.`,
  );
}

main().catch((err) => {
  console.error('[Stage 6 YouTube] Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});

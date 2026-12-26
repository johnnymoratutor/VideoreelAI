import { verifyInstagramConnection } from '../automation/instagram/connect';

async function main(): Promise<void> {
  console.log('==================================================================');
  console.log('FotoAprendizaje Motion AI — Verificador Oficial Meta Instagram API');
  console.log('==================================================================');

  const report = await verifyInstagramConnection({ targetHandle: '@fotoaprendizaje' });

  if (!report.connected) {
    console.error(`Estado: NO CONECTADA`);
    console.error(`Motivo: ${report.error}`);
    process.exit(1);
  }

  console.log(`Estado:            CONECTADA OFICIALMENTE (${report.apiVersion})`);
  console.log(`Ruta Meta:         ${report.loginRoute}`);
  console.log(`Cuenta Instagram:  ${report.username ?? '(sin username)'} (${report.accountName ?? ''})`);
  console.log(`IG User ID:        ${report.igUserId}`);
  if (report.facebookPageName) {
    console.log(`Página Facebook:   ${report.facebookPageName} (${report.facebookPageId})`);
  }
  if (report.followersCount !== undefined) {
    console.log(`Seguidores/Posts:  ${report.followersCount} seguidores · ${report.mediaCount ?? 0} publicaciones`);
  }
  console.log(
    `Cuota Reels 24h:   ${report.quotaUsage ?? '?'} / ${report.quotaTotal ?? 50}`,
  );
  console.log(`Permisos activos:  ${report.grantedPermissions.join(', ') || '(ruta Instagram Login)'}`);
  if (report.missingPermissions.length > 0) {
    console.log(`Permisos faltantes: ${report.missingPermissions.join(', ')}`);
  }
  console.log(
    `Modo publicación:  ${report.liveModeAuthorized ? 'LIVE AUTORIZADO' : 'DRY-RUN (esperando confirmación final)'}`,
  );
  console.log('Metadatos no sensibles guardados en automation/ig-connection.json.');
}

main().catch((err: unknown) => {
  console.error('Error en motion:ig-connect:', err instanceof Error ? err.message : err);
  process.exit(1);
});

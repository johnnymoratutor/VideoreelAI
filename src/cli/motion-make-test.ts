import { sendMakeWebhookSchemaTest } from '../automation/instagram/make-publisher';

async function main(): Promise<void> {
  console.log('==================================================================');
  console.log('FotoAprendizaje Motion AI — Prueba de Conexión Webhook Make.com');
  console.log('Modo: TEST DE ESQUEMA (dryRun=true · NO publica en Instagram)');
  console.log('==================================================================');

  const res = await sendMakeWebhookSchemaTest();
  if (!res.ok) {
    console.error(`Error HTTP ${res.status}: ${res.responseText}`);
    process.exit(1);
  }
  console.log(`Conexión exitosa con Make.com (HTTP ${res.status}): ${res.responseText}`);
  console.log(
    'Estructura enviada: { test, dryRun, postId, idempotencyKey, igHandle, category, title, caption, videoUrl, scheduledIso, scheduledLocalLabel, durationSec }',
  );
}

main().catch((err: unknown) => {
  console.error('Error en motion:make-test:', err instanceof Error ? err.message : err);
  process.exit(1);
});

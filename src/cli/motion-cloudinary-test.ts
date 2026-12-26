import { verifyCloudinaryConnection } from '../automation/instagram/make-publisher';

async function main(): Promise<void> {
  console.log('==================================================================');
  console.log('FotoAprendizaje Motion AI — Verificador de Conexión Cloudinary');
  console.log('==================================================================');

  const res = await verifyCloudinaryConnection();
  if (!res.ok) {
    console.error(`Error Cloudinary (HTTP ${res.status}): ${res.detail}`);
    process.exit(1);
  }
  console.log(`Cloudinary conectado exitosamente (HTTP ${res.status}) · Cloud: ${res.cloudName}`);
  console.log(`Respuesta: ${res.detail}`);
}

main().catch((err: unknown) => {
  console.error('Error en motion:cloudinary-test:', err instanceof Error ? err.message : err);
  process.exit(1);
});

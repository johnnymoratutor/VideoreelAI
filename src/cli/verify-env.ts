import { existsSync } from 'node:fs';
import { checkFfmpegTools } from '../media/ffmpeg';
import { brandConfig } from '../remotion/theme/brand';
import { resolveAiProviderConfig } from '../core/config/ai-providers';

async function main(): Promise<void> {
  const ffmpegInfo = await checkFfmpegTools();
  const aiConfig = resolveAiProviderConfig();
  const browserPath = process.env.REMOTION_BROWSER_EXECUTABLE || '/usr/bin/google-chrome';

  console.log('=== FotoAprendizaje Motion AI — Verificación de Entorno ===');
  console.log(`Node.js:          ${process.version}`);
  console.log(`FFmpeg:           ${ffmpegInfo.ffmpegVersion}`);
  console.log(`FFprobe:          ${ffmpegInfo.ffprobeVersion}`);
  console.log(`Browser:          ${browserPath} (${existsSync(browserPath) ? 'disponible' : 'no encontrado'})`);
  console.log(`Brand Kit:        ${brandConfig.brand.name} v${brandConfig.version}`);
  console.log(
    `Video defaults:   ${brandConfig.video.width}x${brandConfig.video.height} (${brandConfig.video.aspectRatio}) @ ${brandConfig.video.fps} fps`,
  );
  console.log(`AI Mode:          ${aiConfig.mode} (paid APIs allowed: ${aiConfig.allowPaidApis})`);
}

main().catch((err) => {
  console.error('Error verificando el entorno:', err);
  process.exit(1);
});

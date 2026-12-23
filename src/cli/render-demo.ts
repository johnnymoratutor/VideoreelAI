import { existsSync } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import {
  extractThumbnail,
  finalizeSocialMp4,
  probeMedia,
} from '../media/ffmpeg';
import { DEMO_COMPOSITION_ID } from '../remotion/Root';
import { brandConfig } from '../remotion/theme/brand';

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const entryPoint = path.resolve(rootDir, 'src/remotion/index.ts');
  const publicDir = path.resolve(rootDir, 'public');
  const outputDir = path.resolve(rootDir, 'projects/demo-etapa1');
  const rawMp4 = path.join(outputDir, 'demo-raw.mp4');
  const finalMp4 = path.join(outputDir, 'fotoaprendizaje-demo-9x16.mp4');
  const thumbHook = path.join(outputDir, 'preview-hook.png');
  const thumbShowcase = path.join(outputDir, 'preview-showcase.png');

  await mkdir(outputDir, { recursive: true });

  const browserExecutable =
    process.env.REMOTION_BROWSER_EXECUTABLE ||
    (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : null);

  const concurrency = Number(process.env.REMOTION_CONCURRENCY || 2);

  console.log(`[1/4] Empaquetando composición Remotion (${DEMO_COMPOSITION_ID})...`);
  const serveUrl = await bundle({
    entryPoint,
    publicDir,
  });

  console.log('[2/4] Seleccionando composición 1080×1920...');
  const composition = await selectComposition({
    serveUrl,
    id: DEMO_COMPOSITION_ID,
    browserExecutable,
    chromiumOptions: {
      disableWebSecurity: false,
      gl: 'angle',
    },
  });

  console.log(
    `[3/4] Renderizando ${composition.durationInFrames} frames (${composition.width}×${composition.height} @ ${composition.fps} fps, concurrency=${concurrency})...`,
  );
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    pixelFormat: 'yuv420p',
    imageFormat: 'jpeg',
    outputLocation: rawMp4,
    concurrency,
    browserExecutable,
    chromiumOptions: {
      disableWebSecurity: false,
      gl: 'angle',
    },
    onProgress: ({ progress }) => {
      const pct = Math.round(progress * 100);
      if (pct % 25 === 0) {
        process.stdout.write(`  Progreso render: ${pct}%\n`);
      }
    },
  });

  console.log('[4/4] Finalizando MP4 con FFmpeg (+faststart, AAC 48kHz) y extrayendo vistas previas...');
  const finalProbe = await finalizeSocialMp4(rawMp4, finalMp4);
  await Promise.all([
    extractThumbnail(finalMp4, thumbHook, 1.5),
    extractThumbnail(finalMp4, thumbShowcase, 4.5),
  ]);

  // Remove temporary raw render once final mastered MP4 is verified
  await unlink(rawMp4);

  const verified = await probeMedia(finalMp4);
  console.log('\n=== Video de demostración generado exitosamente ===');
  console.log(`Archivo:     ${finalMp4}`);
  console.log(`Tamaño:      ${(verified.fileSizeBytes / 1024).toFixed(1)} KB`);
  console.log(`Duración:    ${verified.durationSeconds.toFixed(2)} s`);
  console.log(
    `Video:       ${verified.video?.codec} · ${verified.video?.width}×${verified.video?.height} · ${verified.video?.pixFmt} · ${verified.video?.fps} fps`,
  );
  console.log(
    `Audio:       ${verified.audio?.codec} · ${verified.audio?.sampleRate} Hz · ${verified.audio?.channels} ch`,
  );
  console.log(`Portadas:    ${thumbHook}, ${thumbShowcase}`);
  console.log(`Brand Kit:   ${brandConfig.brand.name} (${brandConfig.animation.preset})`);

  if (
    verified.video?.width !== 1080 ||
    verified.video?.height !== 1920 ||
    verified.video?.codec !== 'h264'
  ) {
    throw new Error('El video final no cumple con el objetivo 1080x1920 H.264.');
  }

  // Explicitly ensure finalProbe was consumed
  void finalProbe;
}

main().catch((err) => {
  console.error('Error durante el renderizado del demo:', err);
  process.exit(1);
});

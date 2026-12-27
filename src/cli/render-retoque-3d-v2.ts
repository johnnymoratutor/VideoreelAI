import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

async function main() {
  const projectDir = path.resolve('projects', 'reel-retoque-3d-v2');
  fs.mkdirSync(projectDir, { recursive: true });

  const audioSrc = 'audio/reel-retoque-3d-v2-master.mp3';
  const entryPoint = path.resolve('src', 'remotion', 'index.ts');
  console.log('[Retoque 3D Original] Empaquetando Remotion...');
  const serveUrl = await bundle({
    entryPoint,
    publicDir: path.resolve('public'),
  });

  const composition = await selectComposition({
    serveUrl,
    id: 'RetoquePiel3DOriginalReel',
    inputProps: { audioSrc },
  });

  const outMp4 = path.join(projectDir, 'reel-retoque-3d-original-9x16.mp4');
  console.log(
    `[Retoque 3D Original] Renderizando ${composition.durationInFrames} frames (${(composition.durationInFrames / composition.fps).toFixed(1)}s @ 1080x1920 30fps, US$0)...`,
  );

  let lastPct = -10;
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    pixelFormat: 'yuv420p',
    audioCodec: 'aac',
    imageFormat: 'jpeg',
    jpegQuality: 92,
    concurrency: 2,
    outputLocation: outMp4,
    inputProps: { audioSrc },
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 100);
      if (pct >= lastPct + 10) {
        lastPct = pct;
        console.log(`[Retoque 3D Original] Progreso: ${pct}%`);
      }
    },
  });

  console.log(`[Retoque 3D Original] Video completado: ${outMp4}`);
}

main().catch((err) => {
  console.error('[Retoque 3D Original] Error fatal:', err);
  process.exit(1);
});

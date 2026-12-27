import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const USER_EXACT_INSTAGRAM_COPY = `¿Quieres aprender a controlar la luz en tus fotografías? Entonces tienes que conocer el famoso triángulo de la exposición.

Está compuesto por tres elementos fundamentales: el ISO, que controla la sensibilidad a la luz; la velocidad de obturación, que determina cuánto tiempo entra la luz y cómo congelamos o capturamos el movimiento; y el diafragma, representado por los números F, que controla la entrada de luz y la profundidad de campo.

Los tres trabajan en conjunto. Cuando aprendes a equilibrarlos, dejas de depender del modo automático y comienzas a tomar fotografías con intención y creatividad.

¡Dominar estos tres conceptos es el primer paso para convertirte en un mejor fotógrafo! 📸✨

👉 Sigue a @fotoaprendizaje para más clases claras de fotografía.

#FotoAprendizaje #TrianguloDeExposicion #AprenderFotografia #FotografiaParaPrincipiantes #ConsejosDeFotografia #FotografiaRD`;

async function main() {
  const projectDir = path.resolve('projects', 'reel-pixar-triangulo-final');
  fs.mkdirSync(projectDir, { recursive: true });
  fs.writeFileSync(
    path.join(projectDir, 'instagram-copy.txt'),
    USER_EXACT_INSTAGRAM_COPY,
    'utf-8',
  );

  const audioSrc = 'audio/reel-pixar-triangulo-elevenlabs-master.mp3';
  const entryPoint = path.resolve('src', 'remotion', 'index.ts');
  console.log('[Master Pixar Reel] Empaquetando Remotion...');
  const serveUrl = await bundle({
    entryPoint,
    publicDir: path.resolve('public'),
  });

  const composition = await selectComposition({
    serveUrl,
    id: 'PixarTrianguloMasterReel',
    inputProps: { audioSrc },
  });

  const outMp4 = path.join(
    projectDir,
    'reel-pixar-triangulo-elevenlabs-9x16.mp4',
  );
  console.log(
    `[Master Pixar Reel] Renderizando ${composition.durationInFrames} frames (${(composition.durationInFrames / composition.fps).toFixed(1)}s @ 1080x1920 30fps)...`,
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
        console.log(`[Master Pixar Reel] Progreso: ${pct}%`);
      }
    },
  });

  console.log(`[Master Pixar Reel] Video completado: ${outMp4}`);
}

main().catch((err) => {
  console.error('[Master Pixar Reel] Error fatal:', err);
  process.exit(1);
});

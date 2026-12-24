import { existsSync } from 'node:fs';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { loadAndResolveStoryboard } from '../core/orchestrator/pipeline';
import { evaluatePreProductionGate } from '../core/preproduction/gate';
import {
  getPreProductionPath,
  loadOrCreatePreProduction,
  savePreProduction,
} from '../core/preproduction/generator';
import { type PreProductionPackage } from '../core/preproduction/preproduction.schema';
import { buildStoryboardContactSheetHtml } from '../core/preproduction/storyboard-svg';
import {
  extractThumbnail,
  finalizeSocialMp4,
  probeMedia,
  type MediaProbeResult,
} from './ffmpeg';
import {
  ANIMATIC_COMPOSITION_ID,
  ANIMATIC_HEIGHT,
  ANIMATIC_WIDTH,
  STORYBOARD_COMPOSITION_ID,
} from '../remotion/Root';
import { brandConfig } from '../remotion/theme/brand';

export interface RenderProgressEvent {
  phase: 'bundling' | 'selecting' | 'rendering' | 'mastering' | 'capturing' | 'done';
  percent: number;
  message: string;
}

export interface RenderStoryboardOptions {
  concurrency?: number;
  /** Explicitly bypass Stage 3 PreProductionGate for legacy or developer preview renders. */
  skipPreProductionGate?: boolean;
  onProgress?: (event: RenderProgressEvent) => void;
}

export interface RenderStoryboardResult {
  storyboardPath: string;
  mp4Path: string;
  capturesDir: string;
  capturePaths: string[];
  probe: MediaProbeResult;
}

export interface RenderAnimaticOptions {
  concurrency?: number;
  showDirectorGuides?: boolean;
  onProgress?: (event: RenderProgressEvent) => void;
}

export interface RenderAnimaticResult {
  storyboardPath: string;
  preprodPath: string;
  animaticMp4Path: string;
  contactSheetHtmlPath: string;
  renderElapsedSec: number;
  probe: MediaProbeResult;
}

let cachedServeUrl: string | null = null;

async function getBundleUrl(rootDir: string): Promise<string> {
  if (cachedServeUrl) {
    return cachedServeUrl;
  }
  const entryPoint = path.resolve(rootDir, 'src/remotion/index.ts');
  const publicDir = path.resolve(rootDir, 'public');
  cachedServeUrl = await bundle({ entryPoint, publicDir });
  return cachedServeUrl;
}

/**
 * Shared production export service used by both CLI (`motion:render`) and Web Studio API.
 * Enforces Stage 3 PreProductionGate when preproduction.json exists (unless skipPreProductionGate=true),
 * and guarantees 1080x1920, 30 fps, H.264 High, yuv420p, AAC 48 kHz, and +faststart.
 */
export async function renderStoryboardToMp4(
  storyboardPath: string,
  options: RenderStoryboardOptions = {},
): Promise<RenderStoryboardResult> {
  const rootDir = process.cwd();
  const resolvedStoryboard = path.resolve(storyboardPath);
  const timeline = await loadAndResolveStoryboard(resolvedStoryboard);

  if (timeline.spec.meta.aspectRatio !== '9:16') {
    throw new Error(
      `Formato "${timeline.spec.meta.aspectRatio}" planificado para etapas posteriores; la exportación activa es 9:16 (1080×1920).`,
    );
  }

  let activePreprod: PreProductionPackage | undefined;
  const preprodPath = getPreProductionPath(resolvedStoryboard);
  if (existsSync(preprodPath)) {
    const loaded = await loadOrCreatePreProduction(resolvedStoryboard, timeline.spec);
    activePreprod = loaded.preprod;
    if (!options.skipPreProductionGate) {
      const gate = evaluatePreProductionGate(timeline.spec, activePreprod);
      if (!gate.canRenderFinal) {
        throw new Error(
          `Compuerta de Preproducción bloqueada (${gate.gateProgress.completed}/5 aprobadas · Score continuidad ${gate.audit.score}/100): ${gate.blockingReasons.join(' | ')}`,
        );
      }
    }
  }

  const projectDir = path.dirname(resolvedStoryboard);
  await mkdir(projectDir, { recursive: true });

  const rawMp4 = path.join(projectDir, `${timeline.spec.meta.slug}-raw.mp4`);
  const finalMp4 = path.join(projectDir, `${timeline.spec.meta.slug}-9x16.mp4`);
  const capturesDir = path.join(projectDir, 'captures');
  await mkdir(capturesDir, { recursive: true });

  const browserExecutable =
    process.env.REMOTION_BROWSER_EXECUTABLE ||
    (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : null);
  const concurrency = options.concurrency ?? Number(process.env.REMOTION_CONCURRENCY || 2);

  options.onProgress?.({
    phase: 'bundling',
    percent: 5,
    message: 'Empaquetando motor visual Remotion...',
  });
  const serveUrl = await getBundleUrl(rootDir);

  const inputProps = {
    spec: timeline.spec,
    brand: brandConfig,
    preprod: activePreprod,
  };

  options.onProgress?.({
    phase: 'selecting',
    percent: 12,
    message: 'Calculando timeline 1080×1920 @ 30 FPS...',
  });

  const composition = await selectComposition({
    serveUrl,
    id: STORYBOARD_COMPOSITION_ID,
    inputProps,
    browserExecutable,
    chromiumOptions: { disableWebSecurity: false, gl: 'angle' },
  });

  let lastBucket = -1;
  await renderMedia({
    composition,
    serveUrl,
    inputProps,
    codec: 'h264',
    pixelFormat: 'yuv420p',
    imageFormat: 'jpeg',
    outputLocation: rawMp4,
    concurrency,
    browserExecutable,
    chromiumOptions: { disableWebSecurity: false, gl: 'angle' },
    onProgress: ({ progress }) => {
      const scaled = 15 + Math.round(progress * 70);
      const bucket = Math.floor(progress * 20) * 5;
      if (bucket > lastBucket) {
        lastBucket = bucket;
        options.onProgress?.({
          phase: 'rendering',
          percent: scaled,
          message: `Renderizando frames (${Math.round(progress * 100)}%)...`,
        });
      }
    },
  });

  options.onProgress?.({
    phase: 'mastering',
    percent: 88,
    message: 'Masterizando MP4 H.264 yuv420p + AAC 48 kHz con FFmpeg...',
  });

  const musicVolDb =
    timeline.spec.audio.musicVolume > 0
      ? Math.max(-40, Math.min(0, Math.round(20 * Math.log10(timeline.spec.audio.musicVolume))))
      : timeline.spec.audio.musicVolumeDb;

  await finalizeSocialMp4(rawMp4, finalMp4, {
    normalizeYuv420p: true,
    narrationAudioPath: timeline.spec.audio.narrationFilePath,
    musicAudioPath: timeline.spec.audio.musicFilePath,
    musicVolumeDb: musicVolDb,
    normalizeLoudnessLufs: timeline.spec.audio.loudnessTargetLufs,
  });

  options.onProgress?.({
    phase: 'capturing',
    percent: 94,
    message: `Extrayendo capturas de ${timeline.scenes.length} escenas...`,
  });

  const capturePaths: string[] = [];
  for (const sc of timeline.scenes) {
    const capturePath = path.join(
      capturesDir,
      `${String(sc.order).padStart(2, '0')}-${sc.sceneId}.png`,
    );
    await extractThumbnail(finalMp4, capturePath, sc.midpointSec);
    capturePaths.push(capturePath);
  }

  await unlink(rawMp4);

  const verified = await probeMedia(finalMp4);
  if (
    verified.video?.width !== 1080 ||
    verified.video?.height !== 1920 ||
    verified.video?.codec !== 'h264' ||
    verified.video?.pixFmt !== 'yuv420p'
  ) {
    throw new Error(
      `El MP4 final no cumple 1080x1920 H.264 yuv420p (obtenido: ${JSON.stringify(verified.video)})`,
    );
  }

  options.onProgress?.({
    phase: 'done',
    percent: 100,
    message: 'Exportación MP4 completada y validada con ffprobe.',
  });

  return {
    storyboardPath: resolvedStoryboard,
    mp4Path: finalMp4,
    capturesDir,
    capturePaths,
    probe: verified,
  };
}

/**
 * Stage 3 Fast Draft Animatic renderer (540x960 @ 15fps):
 * Renders 6x-8x faster on CPU so directors can review pacing, cuts, camera direction,
 * and synchronized voiceover + music before approving the heavy 1080x1920 final render.
 */
export async function renderAnimaticToMp4(
  storyboardPath: string,
  options: RenderAnimaticOptions = {},
): Promise<RenderAnimaticResult> {
  const startedAt = Date.now();
  const rootDir = process.cwd();
  const resolvedStoryboard = path.resolve(storyboardPath);
  const timeline = await loadAndResolveStoryboard(resolvedStoryboard);
  const { preprodPath, preprod } = await loadOrCreatePreProduction(
    resolvedStoryboard,
    timeline.spec,
  );

  const projectDir = path.dirname(resolvedStoryboard);
  await mkdir(projectDir, { recursive: true });

  const rawAnimatic = path.join(projectDir, `${timeline.spec.meta.slug}-animatic-raw.mp4`);
  const finalAnimatic = path.join(projectDir, `${timeline.spec.meta.slug}-animatic-540x960.mp4`);
  const contactSheetHtmlPath = path.join(projectDir, 'storyboard-contact-sheet.html');

  const contactHtml = buildStoryboardContactSheetHtml(timeline.spec, preprod);
  await writeFile(contactSheetHtmlPath, contactHtml, 'utf-8');

  const browserExecutable =
    process.env.REMOTION_BROWSER_EXECUTABLE ||
    (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : null);
  const concurrency = options.concurrency ?? Number(process.env.REMOTION_CONCURRENCY || 3);

  options.onProgress?.({
    phase: 'bundling',
    percent: 8,
    message: 'Preparando motor de Animatic rápido (540×960 @ 15 FPS)...',
  });
  const serveUrl = await getBundleUrl(rootDir);

  const inputProps = {
    spec: timeline.spec,
    preprod,
    brand: brandConfig,
    showDirectorGuides: options.showDirectorGuides ?? true,
  };

  options.onProgress?.({
    phase: 'selecting',
    percent: 15,
    message: 'Calculando plano-secuencia del Animatic...',
  });

  const composition = await selectComposition({
    serveUrl,
    id: ANIMATIC_COMPOSITION_ID,
    inputProps,
    browserExecutable,
    chromiumOptions: { disableWebSecurity: false, gl: 'angle' },
  });

  let lastBucket = -1;
  await renderMedia({
    composition,
    serveUrl,
    inputProps,
    codec: 'h264',
    pixelFormat: 'yuv420p',
    imageFormat: 'jpeg',
    jpegQuality: 76,
    outputLocation: rawAnimatic,
    concurrency,
    browserExecutable,
    chromiumOptions: { disableWebSecurity: false, gl: 'angle' },
    onProgress: ({ progress }) => {
      const scaled = 18 + Math.round(progress * 68);
      const bucket = Math.floor(progress * 10) * 10;
      if (bucket > lastBucket) {
        lastBucket = bucket;
        options.onProgress?.({
          phase: 'rendering',
          percent: scaled,
          message: `Renderizando Animatic borrador (${Math.round(progress * 100)}%)...`,
        });
      }
    },
  });

  options.onProgress?.({
    phase: 'mastering',
    percent: 90,
    message: 'Mezclando audio de referencia + subtítulos en el Animatic...',
  });

  const musicVolDb =
    timeline.spec.audio.musicVolume > 0
      ? Math.max(-40, Math.min(0, Math.round(20 * Math.log10(timeline.spec.audio.musicVolume))))
      : timeline.spec.audio.musicVolumeDb;

  await finalizeSocialMp4(rawAnimatic, finalAnimatic, {
    normalizeYuv420p: true,
    narrationAudioPath: timeline.spec.audio.narrationFilePath,
    musicAudioPath: timeline.spec.audio.musicFilePath,
    musicVolumeDb: musicVolDb,
    normalizeLoudnessLufs: timeline.spec.audio.loudnessTargetLufs,
  });

  await unlink(rawAnimatic);

  const verified = await probeMedia(finalAnimatic);
  if (
    verified.video?.width !== ANIMATIC_WIDTH ||
    verified.video?.height !== ANIMATIC_HEIGHT ||
    verified.video?.pixFmt !== 'yuv420p'
  ) {
    throw new Error(
      `El Animatic no cumple ${ANIMATIC_WIDTH}x${ANIMATIC_HEIGHT} yuv420p (obtenido: ${JSON.stringify(verified.video)})`,
    );
  }

  await savePreProduction(resolvedStoryboard, {
    ...preprod,
    gate: {
      ...preprod.gate,
      lastAnimaticPath: finalAnimatic,
      lastAnimaticGeneratedAt: new Date().toISOString(),
    },
  });

  const renderElapsedSec = Number(((Date.now() - startedAt) / 1000).toFixed(2));
  options.onProgress?.({
    phase: 'done',
    percent: 100,
    message: `Animatic listo en ${renderElapsedSec}s (${ANIMATIC_WIDTH}×${ANIMATIC_HEIGHT} @ 15 FPS).`,
  });

  return {
    storyboardPath: resolvedStoryboard,
    preprodPath,
    animaticMp4Path: finalAnimatic,
    contactSheetHtmlPath,
    renderElapsedSec,
    probe: verified,
  };
}

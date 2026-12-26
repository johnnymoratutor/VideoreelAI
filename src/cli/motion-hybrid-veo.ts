import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import {
  HybridPixarProjectSpecSchema,
  type HybridPixarProjectSpec,
} from '../core/schemas/hybrid-veo.schema';
import { DEFAULT_HYBRID_PIXAR_SPEC } from '../remotion/compositions/default-hybrid-pixar';
import {
  formatVeoPromptPackMarkdown,
  generateVeoPromptPack,
} from '../automation/veo/veo-prompt-pack';

interface VoiceLineEntry {
  id: string;
  text: string;
  wav: string;
  durationSec: number;
}

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx + 1 < process.argv.length ? process.argv[idx + 1] : undefined;
}

function probeDurationSec(filePath: string): number {
  const out = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ],
    { encoding: 'utf-8' },
  ).trim();
  const parsed = Number.parseFloat(out);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid media duration for ${filePath}: ${out}`);
  }
  return parsed;
}

function buildHybridDemoSpec(
  manifestPath: string,
  projectDir: string,
): HybridPixarProjectSpec {
  const entries = JSON.parse(
    fs.readFileSync(manifestPath, 'utf-8'),
  ) as VoiceLineEntry[];
  if (entries.length < 2) {
    throw new Error(`Expected >= 2 voice lines in ${manifestPath}`);
  }

  const clipPath = path.resolve('public', 'clips', 'veo-escolar-01.mp4');
  const clipDur = probeDurationSec(clipPath);

  const l1 = entries[0]!;
  const l2 = entries[1]!;

  const leadInSec = 0.12;
  const gapSec = 0.25;
  const line2StartSec = Number((leadInSec + l1.durationSec + gapSec).toFixed(3));
  const speechEndSec = Number((line2StartSec + l2.durationSec + 0.4).toFixed(3));
  // Keep video smoothly synced to clip duration (or slightly slowed playbackRate if speech is slightly longer)
  const totalDurationSec = Number(Math.max(clipDur, speechEndSec).toFixed(3));
  const playbackRate = Number(
    Math.max(0.75, Math.min(1.15, clipDur / totalDurationSec)).toFixed(3),
  );

  const speechWav = path.join(projectDir, 'audio', 'hybrid-speech.wav');
  const publicAudioDir = path.resolve('public', 'audio');
  fs.mkdirSync(publicAudioDir, { recursive: true });
  const masterRel = 'audio/hybrid-pixar-escolar-master.mp3';
  const masterAbs = path.join(publicAudioDir, 'hybrid-pixar-escolar-master.mp3');

  const d1 = Math.round(leadInSec * 1000);
  const d2 = Math.round(line2StartSec * 1000);

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      path.resolve(l1.wav),
      '-i',
      path.resolve(l2.wav),
      '-filter_complex',
      `[0:a]adelay=${d1}|${d1}[a0];[1:a]adelay=${d2}|${d2}[a1];[a0][a1]amix=inputs=2:duration=longest:normalize=0,apad=whole_dur=${totalDurationSec}[out]`,
      '-map',
      '[out]',
      '-ar',
      '48000',
      '-ac',
      '1',
      '-c:a',
      'pcm_s16le',
      speechWav,
    ],
    { stdio: 'pipe' },
  );

  const bgMusicPath = path.resolve('automation', 'audio', 'educational-bg-music.wav');
  if (fs.existsSync(bgMusicPath)) {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        speechWav,
        '-stream_loop',
        '-1',
        '-i',
        bgMusicPath,
        '-filter_complex',
        `[0:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[v_sc][v_mix];` +
          `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${totalDurationSec},afade=t=out:st=${Math.max(0, totalDurationSec - 1.1)}:d=1.1,volume=-14dB[bg];` +
          `[bg][v_sc]sidechaincompress=threshold=0.028:ratio=5.5:attack=18:release=240[duck];` +
          `[v_mix][duck]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=9[out]`,
        '-map',
        '[out]',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '192k',
        masterAbs,
      ],
      { stdio: 'pipe' },
    );
  } else {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        speechWav,
        '-ar',
        '48000',
        '-ac',
        '2',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '192k',
        masterAbs,
      ],
      { stdio: 'pipe' },
    );
  }

  const spec = structuredClone(DEFAULT_HYBRID_PIXAR_SPEC);
  spec.meta.totalDurationSec = totalDurationSec;
  spec.clips[0]!.durationSec = totalDurationSec;
  spec.clips[0]!.playbackRate = playbackRate;
  spec.audio.masterAudioPath = masterRel;
  spec.branding.endCardStartSec = Number(Math.max(line2StartSec + 1.2, totalDurationSec - 3.0).toFixed(2));

  const l1Mid = Number((leadInSec + l1.durationSec * 0.48).toFixed(2));
  const l2Mid = Number((line2StartSec + l2.durationSec * 0.56).toFixed(2));

  spec.overlays = [
    {
      id: 'ov-escolar-1',
      startSec: 0.7,
      endSec: Number((line2StartSec - 0.15).toFixed(2)),
      eyebrow: 'NICHO RENTABLE · RD',
      title: 'Fotografía Escolar Profesional',
      highlight: 'ALTA DEMANDA',
      bullets: ['Colegios todo el año', 'Ingresos recurrentes'],
      accentColor: '#FF6B4A',
    },
    {
      id: 'ov-escolar-2',
      startSec: Number((line2StartSec + 0.1).toFixed(2)),
      endSec: Number((totalDurationSec - 0.3).toFixed(2)),
      eyebrow: 'MÉTODO FOTOAPRENDIZAJE',
      title: 'Escala tu negocio paso a paso',
      highlight: 'V2 VOZ + PIXAR',
      bullets: ['Propuesta comercial', 'Flujo ágil de entrega'],
      accentColor: '#38BDF8',
    },
  ];

  spec.captions = [
    {
      startSec: Number(leadInSec.toFixed(2)),
      endSec: l1Mid,
      text: '¿Eres fotógrafo y todavía no exploras',
      highlightWords: ['fotógrafo'],
    },
    {
      startSec: l1Mid,
      endSec: Number((line2StartSec - 0.08).toFixed(2)),
      text: 'el mundo de la fotografía escolar?',
      highlightWords: ['fotografía', 'escolar'],
    },
    {
      startSec: Number(line2StartSec.toFixed(2)),
      endSec: l2Mid,
      text: 'Quizás estás dejando pasar una gran oportunidad',
      highlightWords: ['gran', 'oportunidad'],
    },
    {
      startSec: l2Mid,
      endSec: totalDurationSec,
      text: 'para crecer con FotoAprendizaje.',
      highlightWords: ['crecer', 'FotoAprendizaje'],
    },
  ];

  const specPath = path.join(projectDir, 'hybrid-spec.json');
  fs.writeFileSync(specPath, JSON.stringify(spec, null, 2), 'utf-8');
  return HybridPixarProjectSpecSchema.parse(spec);
}

async function runPromptsCommand() {
  const topic = parseArg('--topic') ?? 'El Triángulo de Exposición en fotografía';
  const category = parseArg('--category') ?? 'Manejo de Cámaras';
  const pack = generateVeoPromptPack({ topic, category });

  const outDir = path.resolve('automation', 'veo-prompts');
  fs.mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, `${pack.slug}.json`);
  const mdPath = path.join(outDir, `${pack.slug}.md`);
  fs.writeFileSync(jsonPath, JSON.stringify(pack, null, 2), 'utf-8');
  fs.writeFileSync(mdPath, formatVeoPromptPackMarkdown(pack), 'utf-8');

  console.log(`[Veo Prompt Pack] Generado correctamente:`);
  console.log(`  - Markdown: ${mdPath}`);
  console.log(`  - JSON:     ${jsonPath}`);
}

async function runRenderCommand() {
  const projectDir = path.resolve(
    parseArg('--project') ?? 'projects/hybrid-pixar-escolar-demo',
  );
  const specArg = parseArg('--spec');
  const outArg = parseArg('--out');

  fs.mkdirSync(projectDir, { recursive: true });
  const manifestPath = path.join(projectDir, 'audio', 'voice-manifest.json');

  let spec: HybridPixarProjectSpec;
  if (specArg && fs.existsSync(specArg)) {
    spec = HybridPixarProjectSpecSchema.parse(
      JSON.parse(fs.readFileSync(specArg, 'utf-8')),
    );
  } else if (fs.existsSync(manifestPath)) {
    console.log(`[Hybrid Pixar] Sincronizando voz V2 limpia + clip Veo Pixar...`);
    spec = buildHybridDemoSpec(manifestPath, projectDir);
  } else {
    spec = HybridPixarProjectSpecSchema.parse(DEFAULT_HYBRID_PIXAR_SPEC);
  }

  console.log(
    `[Hybrid Pixar] Proyecto: ${spec.meta.title} (${spec.meta.totalDurationSec.toFixed(2)}s @ ${spec.meta.width}x${spec.meta.height} ${spec.meta.fps}fps)`,
  );

  const entryPoint = path.resolve('src', 'remotion', 'index.ts');
  const serveUrl = await bundle({
    entryPoint,
    publicDir: path.resolve('public'),
  });

  const composition = await selectComposition({
    serveUrl,
    id: 'HybridPixarReel',
    inputProps: { spec },
  });

  const outMp4 = path.resolve(
    outArg ?? path.join(projectDir, `${spec.meta.slug}-9x16.mp4`),
  );

  let lastLoggedPct = -20;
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
    inputProps: { spec },
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 100);
      if (pct >= lastLoggedPct + 20) {
        lastLoggedPct = pct;
        console.log(`[Hybrid Pixar] Progreso: ${pct}%`);
      }
    },
  });

  console.log(`[Hybrid Pixar] Video final listo: ${outMp4}`);
}

async function main() {
  const cmd = process.argv[2] ?? 'render';
  if (cmd === 'prompts') {
    await runPromptsCommand();
  } else if (cmd === 'render') {
    await runRenderCommand();
  } else {
    throw new Error(`Unknown subcommand "${cmd}". Use "prompts" or "render".`);
  }
}

main().catch((err) => {
  console.error('[Hybrid Pixar] Error fatal:', err);
  process.exit(1);
});

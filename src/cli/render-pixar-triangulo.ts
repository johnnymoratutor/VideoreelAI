import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import {
  HybridPixarProjectSpecSchema,
  type HybridPixarProjectSpec,
} from '../core/schemas/hybrid-veo.schema';

interface VoiceShotEntry {
  id: string;
  text: string;
  wav: string;
  durationSec: number;
}

const INSTAGRAM_COPY_TRIANGULO = `¿Tus fotos salen muy oscuras, quemadas o movidas aunque tengas una buena cámara? 📸✨

El secreto no está en gastar miles en equipo, sino en dominar los 3 pilares del Triángulo de Exposición:

1️⃣ Apertura (f/1.8): controla cuánta luz entra por el lente y te regala ese fondo desenfocado cinematográfico.
2️⃣ Velocidad (1/1000 s): congela saltos, risas y movimiento en el aire con total nitidez.
3️⃣ ISO (400): ajusta la sensibilidad en poca luz manteniéndolo lo más bajo posible para evitar ruido digital.

💡 Consejo práctico: la próxima vez que salgas a fotografiar, elige primero qué quieres lograr (fondo borroso o congelar acción) y deja que los otros dos controles equilibren la luz.

¿Cuál de los tres te cuesta más dominar todavía: Apertura, Velocidad o ISO? Cuéntame en los comentarios 👇

👉 Sigue a @fotoaprendizaje para aprender fotografía paso a paso con ejemplos claros.

#FotoAprendizaje #TrianguloDeExposicion #FotografiaParaPrincipiantes #AprenderFotografia #ConsejosDeFotografia #FotografiaRD`;

async function main() {
  const projectDir = path.resolve('projects', 'pixar-triangulo-exposicion');
  const manifestPath = path.join(projectDir, 'audio', 'voice-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing voice manifest: ${manifestPath}`);
  }

  const shots = JSON.parse(
    fs.readFileSync(manifestPath, 'utf-8'),
  ) as VoiceShotEntry[];
  if (shots.length < 5) {
    throw new Error(`Expected 5 voice scenes, found ${shots.length}`);
  }

  const leadIn = 0.18;
  const gap = 0.34;
  const tailHold = 1.1;

  const starts: number[] = [];
  const durs: number[] = [];
  let cursor = 0;

  shots.forEach((s, idx) => {
    const start = cursor;
    const dur =
      idx === 0
        ? Number((leadIn + s.durationSec + gap).toFixed(3))
        : idx === shots.length - 1
          ? Number((s.durationSec + tailHold).toFixed(3))
          : Number((s.durationSec + gap).toFixed(3));
    starts.push(Number(start.toFixed(3)));
    durs.push(dur);
    cursor = Number((cursor + dur).toFixed(3));
  });

  const totalDurationSec = Number(cursor.toFixed(3));
  const speechWav = path.join(projectDir, 'audio', 'pixar-triangulo-speech.wav');
  const publicAudioDir = path.resolve('public', 'audio');
  fs.mkdirSync(publicAudioDir, { recursive: true });
  const masterRel = 'audio/pixar-triangulo-exposicion-master.mp3';
  const masterAbs = path.join(publicAudioDir, 'pixar-triangulo-exposicion-master.mp3');

  // 1. Assemble 5 clean V2 voice scenes with exact per-scene adelay
  const ffmpegInputs: string[] = [];
  const delayFilters: string[] = [];
  const mixLabels: string[] = [];

  shots.forEach((s, idx) => {
    ffmpegInputs.push('-i', path.resolve(s.wav));
    const offsetSec = idx === 0 ? leadIn : starts[idx]!;
    const ms = Math.round(offsetSec * 1000);
    delayFilters.push(`[${idx}:a]adelay=${ms}|${ms}[v${idx}]`);
    mixLabels.push(`[v${idx}]`);
  });

  execFileSync(
    'ffmpeg',
    [
      '-y',
      ...ffmpegInputs,
      '-filter_complex',
      `${delayFilters.join(';')};${mixLabels.join('')}amix=inputs=${shots.length}:duration=longest:normalize=0,apad=whole_dur=${totalDurationSec}[out]`,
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

  // 2. Mix voice + subtle camera shutter clicks on scene cuts + ducked educational studio music (-14 LUFS)
  const bgMusic = path.resolve('automation', 'audio', 'educational-bg-music.wav');
  const cut2Ms = Math.round(starts[1]! * 1000);
  const cut3Ms = Math.round(starts[2]! * 1000);
  const cut4Ms = Math.round(starts[3]! * 1000);

  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      speechWav,
      '-stream_loop',
      '-1',
      '-i',
      bgMusic,
      '-f',
      'lavfi',
      '-t',
      '0.085',
      '-i',
      'anoisesrc=d=0.085:c=white:r=48000,highpass=f=1800,lowpass=f=7000,afade=t=out:st=0.012:d=0.072,volume=-15dB',
      '-filter_complex',
      `[0:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=2[v_sc][v_mix];` +
        `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${totalDurationSec},afade=t=out:st=${Math.max(0, totalDurationSec - 1.3)}:d=1.3,volume=-14.5dB[bg];` +
        `[bg][v_sc]sidechaincompress=threshold=0.028:ratio=5.5:attack=18:release=240[duck];` +
        `[2:a]aformat=sample_rates=48000:channel_layouts=stereo,asplit=3[s1][s2][s3];` +
        `[s1]adelay=${cut2Ms}|${cut2Ms}[c1];` +
        `[s2]adelay=${cut3Ms}|${cut3Ms}[c2];` +
        `[s3]adelay=${cut4Ms}|${cut4Ms}[c3];` +
        `[v_mix][duck][c1][c2][c3]amix=inputs=5:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=9[out]`,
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

  // 3. Build timed 5-scene Pixar Reel spec
  const [st0, st1, st2, st3, st4] = starts as [number, number, number, number, number];
  const [du0, du1, du2, du3, du4] = durs as [number, number, number, number, number];
  const [s0, s1, s2, s3, s4] = shots as [
    VoiceShotEntry,
    VoiceShotEntry,
    VoiceShotEntry,
    VoiceShotEntry,
    VoiceShotEntry,
  ];

  const spec: HybridPixarProjectSpec = HybridPixarProjectSpecSchema.parse({
    schemaVersion: '1.0.0',
    meta: {
      id: 'pixar-triangulo-exposicion-2026',
      slug: 'pixar-triangulo-exposicion',
      title: 'El Triángulo de Exposición — Johnny Pixar 3D',
      width: 1080,
      height: 1920,
      fps: 30,
      totalDurationSec,
    },
    masterCharacterRef: 'public/projects/pixar-triangulo-exposicion/sh01-hook.jpg',
    clips: [
      {
        id: 'sh01-hook',
        label: 'Gancho · Estudio Fotográfico Pixar',
        mediaType: 'image',
        src: 'projects/pixar-triangulo-exposicion/sh01-hook.jpg',
        startSec: st0,
        durationSec: du0,
        trimStartSec: 0,
        playbackRate: 1,
        muteVeoAudio: true,
        zoomFrom: 1.02,
        zoomTo: 1.1,
        panXFrom: -10,
        panXTo: 10,
        panYFrom: 6,
        panYTo: -8,
        hudMode: 'overview',
        shutterFlashOnEnter: false,
      },
      {
        id: 'sh02-apertura',
        label: 'Apertura f/1.8 · Bokeh Dorado',
        mediaType: 'image',
        src: 'projects/pixar-triangulo-exposicion/sh02-apertura.jpg',
        startSec: st1,
        durationSec: du1,
        trimStartSec: 0,
        playbackRate: 1,
        muteVeoAudio: true,
        zoomFrom: 1.08,
        zoomTo: 1.02,
        panXFrom: 14,
        panXTo: -14,
        panYFrom: -6,
        panYTo: 6,
        hudMode: 'aperture',
        shutterFlashOnEnter: true,
      },
      {
        id: 'sh03-velocidad',
        label: 'Velocidad 1/1000s · Acción Congelada',
        mediaType: 'image',
        src: 'projects/pixar-triangulo-exposicion/sh03-velocidad.jpg',
        startSec: st2,
        durationSec: du2,
        trimStartSec: 0,
        playbackRate: 1,
        muteVeoAudio: true,
        zoomFrom: 1.02,
        zoomTo: 1.1,
        panXFrom: -16,
        panXTo: 14,
        panYFrom: 8,
        panYTo: -6,
        hudMode: 'shutter',
        shutterFlashOnEnter: true,
      },
      {
        id: 'sh04-iso',
        label: 'ISO 400 · Fotografía Nocturna Limpia',
        mediaType: 'image',
        src: 'projects/pixar-triangulo-exposicion/sh04-iso.jpg',
        startSec: st3,
        durationSec: du3,
        trimStartSec: 0,
        playbackRate: 1,
        muteVeoAudio: true,
        zoomFrom: 1.09,
        zoomTo: 1.02,
        panXFrom: 12,
        panXTo: -12,
        panYFrom: -6,
        panYTo: 8,
        hudMode: 'iso',
        shutterFlashOnEnter: true,
      },
      {
        id: 'sh05-cta',
        label: 'Cierre · FotoAprendizaje',
        mediaType: 'image',
        src: 'projects/pixar-triangulo-exposicion/sh05-cta.jpg',
        startSec: st4,
        durationSec: du4,
        trimStartSec: 0,
        playbackRate: 1,
        muteVeoAudio: true,
        zoomFrom: 1.02,
        zoomTo: 1.08,
        panXFrom: 0,
        panXTo: 0,
        panYFrom: 10,
        panYTo: -6,
        hudMode: 'cta',
        shutterFlashOnEnter: true,
      },
    ],
    overlays: [
      {
        id: 'ov-01',
        startSec: Number((st0 + 1.0).toFixed(2)),
        endSec: Number((st1 - 0.15).toFixed(2)),
        eyebrow: 'CLASE EXPRESS · MANEJO DE CÁMARAS',
        title: 'Domina el Triángulo de Exposición',
        highlight: '3 CONTROLES',
        bullets: ['Luz perfecta', 'Sin fotos movidas'],
        accentColor: '#FF6B4A',
      },
      {
        id: 'ov-02',
        startSec: Number((st1 + 0.35).toFixed(2)),
        endSec: Number((st2 - 0.15).toFixed(2)),
        eyebrow: 'PILAR 1 · DIAFRAGMA',
        title: 'Apertura — Luz + Desenfoque',
        highlight: 'f/1.8',
        bullets: ['Más luz al sensor', 'Fondo bokeh de cine'],
        accentColor: '#FF6B4A',
      },
      {
        id: 'ov-03',
        startSec: Number((st2 + 0.35).toFixed(2)),
        endSec: Number((st3 - 0.15).toFixed(2)),
        eyebrow: 'PILAR 2 · OBTURADOR',
        title: 'Velocidad — Congela la Acción',
        highlight: '1/1000 s',
        bullets: ['Cero fotos movidas', 'Saltos y sonrisas nítidas'],
        accentColor: '#38BDF8',
      },
      {
        id: 'ov-04',
        startSec: Number((st3 + 0.35).toFixed(2)),
        endSec: Number((st4 - 0.15).toFixed(2)),
        eyebrow: 'PILAR 3 · SENSOR',
        title: 'ISO — Sensibilidad en Poca Luz',
        highlight: 'ISO 400',
        bullets: ['Fotografía nocturna', 'Mantenlo bajo = menos ruido'],
        accentColor: '#FBBF24',
      },
      {
        id: 'ov-05',
        startSec: Number((st4 + 0.3).toFixed(2)),
        endSec: Number((totalDurationSec - 0.25).toFixed(2)),
        eyebrow: 'GUARDA ESTE REEL · PRACTICA HOY',
        title: 'Equilibra Luz, Acción y Nitidez',
        highlight: 'NIVEL PRO',
        bullets: ['Apertura f/1.8', 'Velocidad 1/1000s', 'ISO 400'],
        accentColor: '#FF6B4A',
      },
    ],
    captions: [
      {
        startSec: Number(leadIn.toFixed(2)),
        endSec: Number((leadIn + s0.durationSec * 0.48).toFixed(2)),
        text: '¿Tus fotos salen muy oscuras, quemadas o movidas?',
        highlightWords: ['oscuras', 'quemadas', 'movidas'],
      },
      {
        startSec: Number((leadIn + s0.durationSec * 0.48).toFixed(2)),
        endSec: Number((st1 - 0.08).toFixed(2)),
        text: 'Todo se resuelve dominando el triángulo de exposición.',
        highlightWords: ['triángulo', 'exposición'],
      },
      {
        startSec: st1,
        endSec: Number((st1 + s1.durationSec * 0.46).toFixed(2)),
        text: 'Primero, la apertura: controla cuánta luz entra por el lente',
        highlightWords: ['apertura', 'luz'],
      },
      {
        startSec: Number((st1 + s1.durationSec * 0.46).toFixed(2)),
        endSec: Number((st2 - 0.08).toFixed(2)),
        text: 'y crea ese fondo desenfocado tan cinematográfico.',
        highlightWords: ['fondo', 'desenfocado', 'cinematográfico'],
      },
      {
        startSec: st2,
        endSec: Number((st2 + s2.durationSec * 0.46).toFixed(2)),
        text: 'Segundo, la velocidad de obturación.',
        highlightWords: ['velocidad', 'obturación'],
      },
      {
        startSec: Number((st2 + s2.durationSec * 0.46).toFixed(2)),
        endSec: Number((st3 - 0.08).toFixed(2)),
        text: 'Congela saltos y sonrisas en el aire con total nitidez.',
        highlightWords: ['Congela', 'nitidez'],
      },
      {
        startSec: st3,
        endSec: Number((st3 + s3.durationSec * 0.48).toFixed(2)),
        text: 'Y tercero, el ISO: regula la sensibilidad de noche,',
        highlightWords: ['ISO', 'sensibilidad', 'noche'],
      },
      {
        startSec: Number((st3 + s3.durationSec * 0.48).toFixed(2)),
        endSec: Number((st4 - 0.08).toFixed(2)),
        text: 'manteniéndolo bajo para evitar ruido digital.',
        highlightWords: ['bajo', 'ruido', 'digital'],
      },
      {
        startSec: st4,
        endSec: Number((st4 + s4.durationSec * 0.54).toFixed(2)),
        text: 'Equilibra estos tres controles y tus fotos cambiarán.',
        highlightWords: ['Equilibra', 'tres', 'controles'],
      },
      {
        startSec: Number((st4 + s4.durationSec * 0.54).toFixed(2)),
        endSec: totalDurationSec,
        text: 'Síguenos aquí en FotoAprendizaje.',
        highlightWords: ['FotoAprendizaje'],
      },
    ],
    audio: {
      masterAudioPath: masterRel,
      voiceEngine: 'f5-spanish-v2',
    },
    branding: {
      name: 'FotoAprendizaje',
      handle: '@fotoaprendizaje',
      tagline: 'Domina tu cámara · Crea recuerdos eternos',
      accentColor: '#FF6B4A',
      secondaryAccent: '#38BDF8',
      endCardStartSec: st4,
    },
  });

  fs.writeFileSync(
    path.join(projectDir, 'hybrid-spec.json'),
    JSON.stringify(spec, null, 2),
    'utf-8',
  );
  fs.writeFileSync(
    path.join(projectDir, 'instagram-copy.txt'),
    INSTAGRAM_COPY_TRIANGULO,
    'utf-8',
  );

  console.log(
    `[Pixar Triángulo] Renderizando Reel completo (${spec.meta.totalDurationSec.toFixed(2)}s @ 1080x1920 30fps)...`,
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

  const outMp4 = path.join(projectDir, 'pixar-triangulo-exposicion-9x16.mp4');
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
    inputProps: { spec },
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 100);
      if (pct >= lastPct + 10) {
        lastPct = pct;
        console.log(`[Pixar Triángulo] Progreso: ${pct}%`);
      }
    },
  });

  console.log(`[Pixar Triángulo] MP4 completado: ${outMp4}`);
}

main().catch((err) => {
  console.error('[Pixar Triángulo] Error fatal:', err);
  process.exit(1);
});

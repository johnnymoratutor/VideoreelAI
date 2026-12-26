import type { HybridPixarProjectSpec } from '../../core/schemas/hybrid-veo.schema';

export const DEFAULT_HYBRID_PIXAR_SPEC: HybridPixarProjectSpec = {
  schemaVersion: '1.0.0',
  meta: {
    id: 'hybrid-pixar-fotografia-escolar',
    slug: 'hybrid-pixar-escolar',
    title: 'FotoAprendizaje Pixar Híbrido — Fotografía Escolar',
    width: 1080,
    height: 1920,
    fps: 30,
    totalDurationSec: 10.0,
  },
  masterCharacterRef: 'projects/hybrid-pixar-escolar-demo/johnny-pixar-master-ref.jpg',
  clips: [
    {
      id: 'veo-clip-1',
      label: 'Plano Principal Veo Pixar — Fotografía Escolar',
      src: 'clips/veo-escolar-01.mp4',
      startSec: 0,
      durationSec: 10.0,
      trimStartSec: 0,
      playbackRate: 1,
      muteVeoAudio: true,
      zoomFrom: 1.0,
      zoomTo: 1.06,
    },
  ],
  overlays: [
    {
      id: 'ov-escolar-1',
      startSec: 1.1,
      endSec: 4.9,
      eyebrow: 'NICHO RENTABLE · RD',
      title: 'Fotografía Escolar Profesional',
      highlight: 'ALTA DEMANDA',
      bullets: ['Colegios todo el año', 'Ingresos recurrentes'],
      accentColor: '#FF6B4A',
    },
    {
      id: 'ov-escolar-2',
      startSec: 5.1,
      endSec: 9.6,
      eyebrow: 'MÉTODO FOTOAPRENDIZAJE',
      title: 'Escala tu negocio paso a paso',
      highlight: 'PRÓXIMA CLASE',
      bullets: ['Propuesta comercial', 'Flujo ágil de entrega'],
      accentColor: '#38BDF8',
    },
  ],
  captions: [
    {
      startSec: 0.1,
      endSec: 2.3,
      text: '¿Eres fotógrafo y todavía no exploras',
      highlightWords: ['fotógrafo'],
    },
    {
      startSec: 2.3,
      endSec: 4.8,
      text: 'el mundo de la fotografía escolar?',
      highlightWords: ['fotografía', 'escolar'],
    },
    {
      startSec: 4.9,
      endSec: 7.4,
      text: 'Quizás estás dejando pasar una gran oportunidad',
      highlightWords: ['gran', 'oportunidad'],
    },
    {
      startSec: 7.4,
      endSec: 9.9,
      text: 'para crecer con FotoAprendizaje.',
      highlightWords: ['crecer', 'FotoAprendizaje'],
    },
  ],
  audio: {
    voiceEngine: 'f5-spanish-v2',
  },
  branding: {
    name: 'FotoAprendizaje',
    handle: '@fotoaprendizaje',
    tagline: 'Aprende fotografía escolar y vive de tu cámara',
    accentColor: '#FF6B4A',
    secondaryAccent: '#38BDF8',
    endCardStartSec: 6.8,
  },
};

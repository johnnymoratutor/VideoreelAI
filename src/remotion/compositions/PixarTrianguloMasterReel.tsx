import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { KineticCaptions3D } from '../three/components/KineticCaptions3D';
import type { CaptionChunk3D } from '../../core/schemas/scene3d.schema';

export type PixarTrianguloMasterProps = {
  audioSrc: string;
};

type BeatSegment = {
  id: string;
  startSec: number;
  durationSec: number;
  mediaType: 'video' | 'image' | 'showcase-card' | 'manual-dial-motion';
  src: string;
  trimStartSec?: number;
  playbackRate?: number;
  zoomFrom: number;
  zoomTo: number;
  panXFrom?: number;
  panXTo?: number;
  panYFrom?: number;
  panYTo?: number;
  shutterFlash?: boolean;
  cardAccent?: string;
  cardLabel?: string;
  isLandscapeCard?: boolean;
  visualizer:
    | 'intro-pill'
    | 'clean-showcase'
    | 'shutter-veo'
    | 'aperture-veo'
    | 'equilibrium-bar'
    | 'outro-cta';
};

const TOTAL_DURATION_SEC = 45.0;

/**
 * Final Cinema Edit uniting Johnny's muted Pixar Veo intro clip,
 * his 3 custom educational Pixar infographics (ISO.jpg, Velocidad.jpg, Numeros F.jpg — 100% uncropped),
 * a fluid custom Remotion Manual-Mode Dial & Exposure Meter animation (30.26s-35.00s),
 * Johnny's muted Referencia de video 2 clip across the exact final 10 seconds (35.00s-45.00s),
 * and his 43.81s ElevenLabs IVC narration synced to 0.01s pause precision.
 */
const BEATS: BeatSegment[] = [
  {
    id: 'beat-1-veo-intro',
    startSec: 0.0,
    durationSec: 10.55,
    mediaType: 'video',
    src: 'clips/veo-triangulo-silent.mp4',
    trimStartSec: 0.0,
    playbackRate: 0.948,
    zoomFrom: 1.0,
    zoomTo: 1.04,
    shutterFlash: false,
    visualizer: 'intro-pill',
  },
  {
    id: 'beat-2-johnny-iso',
    startSec: 10.55,
    durationSec: 3.29,
    mediaType: 'showcase-card',
    src: 'projects/reel-pixar-triangulo-final/iso.jpg',
    zoomFrom: 1.0,
    zoomTo: 1.035,
    shutterFlash: true,
    cardAccent: '#FBBF24',
    cardLabel: 'ELEMENTO 1 · ISO',
    isLandscapeCard: false,
    visualizer: 'clean-showcase',
  },
  {
    id: 'beat-3a-veo-shutter',
    startSec: 13.84,
    durationSec: 2.56,
    mediaType: 'video',
    src: 'clips/veo-triangulo-silent.mp4',
    trimStartSec: 4.5,
    playbackRate: 0.92,
    zoomFrom: 1.06,
    zoomTo: 1.11,
    panXFrom: -8,
    panXTo: 6,
    shutterFlash: false,
    visualizer: 'shutter-veo',
  },
  {
    id: 'beat-3b-johnny-velocidad',
    startSec: 16.4,
    durationSec: 4.77,
    mediaType: 'showcase-card',
    src: 'projects/reel-pixar-triangulo-final/velocidad.jpg',
    zoomFrom: 1.0,
    zoomTo: 1.038,
    shutterFlash: true,
    cardAccent: '#38BDF8',
    cardLabel: 'ELEMENTO 2 · VELOCIDAD DE OBTURACIÓN',
    isLandscapeCard: false,
    visualizer: 'clean-showcase',
  },
  {
    id: 'beat-4a-veo-aperture',
    startSec: 21.17,
    durationSec: 2.43,
    mediaType: 'video',
    src: 'clips/veo-triangulo-silent.mp4',
    trimStartSec: 5.4,
    playbackRate: 0.88,
    zoomFrom: 1.07,
    zoomTo: 1.02,
    panXFrom: 8,
    panXTo: -6,
    shutterFlash: false,
    visualizer: 'aperture-veo',
  },
  {
    id: 'beat-4b-johnny-numeros-f',
    startSec: 23.6,
    durationSec: 4.38,
    mediaType: 'showcase-card',
    src: 'projects/reel-pixar-triangulo-final/numeros-f.jpg',
    zoomFrom: 1.0,
    zoomTo: 1.04,
    shutterFlash: true,
    cardAccent: '#FF6B4A',
    cardLabel: 'ELEMENTO 3 · DIAFRAGMA (NÚMEROS F)',
    isLandscapeCard: true,
    visualizer: 'clean-showcase',
  },
  {
    id: 'beat-5a-veo-clean-together',
    startSec: 27.98,
    durationSec: 2.28,
    mediaType: 'video',
    src: 'clips/veo-triangulo-silent.mp4',
    trimStartSec: 0.0,
    playbackRate: 0.61,
    zoomFrom: 1.03,
    zoomTo: 1.07,
    shutterFlash: false,
    visualizer: 'equilibrium-bar',
  },
  {
    id: 'beat-5b-manual-dial-motion',
    startSec: 30.26,
    durationSec: 4.74,
    mediaType: 'manual-dial-motion',
    src: 'projects/reel-pixar-triangulo-final/end-manual-dial.jpg',
    zoomFrom: 1.0,
    zoomTo: 1.04,
    shutterFlash: true,
    visualizer: 'clean-showcase',
  },
  {
    id: 'beat-6-veo-ref2-finale',
    startSec: 35.0,
    durationSec: 10.0,
    mediaType: 'video',
    src: 'clips/veo-ref2-silent.mp4',
    trimStartSec: 0.0,
    playbackRate: 1.0,
    zoomFrom: 1.0,
    zoomTo: 1.035,
    shutterFlash: true,
    visualizer: 'outro-cta',
  },
];

const CAPTIONS: CaptionChunk3D[] = [
  {
    startSec: 0.0,
    endSec: 2.95,
    text: '¿Quieres aprender a controlar la luz en tus fotografías?',
    highlightWords: ['controlar', 'luz'],
  },
  {
    startSec: 3.05,
    endSec: 7.35,
    text: 'Entonces tienes que conocer el famoso triángulo de la exposición.',
    highlightWords: ['triángulo', 'exposición'],
  },
  {
    startSec: 7.48,
    endSec: 10.48,
    text: 'Está compuesto por tres elementos fundamentales:',
    highlightWords: ['tres', 'elementos'],
  },
  {
    startSec: 10.55,
    endSec: 13.78,
    text: 'el ISO, que controla la sensibilidad a la luz;',
    highlightWords: ['ISO', 'sensibilidad'],
  },
  {
    startSec: 13.86,
    endSec: 16.4,
    text: 'la velocidad de obturación, que determina cuánto tiempo entra la luz',
    highlightWords: ['velocidad', 'obturación', 'tiempo'],
  },
  {
    startSec: 16.4,
    endSec: 21.1,
    text: 'y cómo congelamos o capturamos el movimiento;',
    highlightWords: ['congelamos', 'movimiento'],
  },
  {
    startSec: 21.18,
    endSec: 23.6,
    text: 'y el diafragma, representado por los números F,',
    highlightWords: ['diafragma', 'números', 'F'],
  },
  {
    startSec: 23.6,
    endSec: 27.9,
    text: 'que controla la entrada de luz y la profundidad de campo.',
    highlightWords: ['luz', 'profundidad', 'campo'],
  },
  {
    startSec: 28.0,
    endSec: 30.22,
    text: 'Los tres trabajan en conjunto.',
    highlightWords: ['tres', 'conjunto'],
  },
  {
    startSec: 30.28,
    endSec: 34.4,
    text: 'Cuando aprendes a equilibrarlos, dejas de depender del modo automático',
    highlightWords: ['equilibrarlos', 'automático'],
  },
  {
    startSec: 34.4,
    endSec: 38.1,
    text: 'y comienzas a tomar fotografías con intención y creatividad.',
    highlightWords: ['intención', 'creatividad'],
  },
  {
    startSec: 38.18,
    endSec: 41.3,
    text: '¡Dominar estos tres conceptos es el primer paso',
    highlightWords: ['Dominar', 'primer', 'paso'],
  },
  {
    startSec: 41.3,
    endSec: 45.0,
    text: 'para convertirte en un mejor fotógrafo!',
    highlightWords: ['mejor', 'fotógrafo'],
  },
];

/**
 * Renders Johnny's custom educational Pixar infographics 100% UNCROPPED inside a glowing cinema
 * showcase frame over a softly blurred atmospheric ambient backdrop — zero text collision, zero cropping!
 */
const ShowcaseCardSlide: React.FC<{
  beat: BeatSegment;
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ beat, localFrame, durFrames, fps }) => {
  const accent = beat.cardAccent ?? '#FF6B4A';
  const resolvedSrc = staticFile(beat.src);
  const t = localFrame / fps;

  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 15, stiffness: 175, mass: 0.72 },
  });

  const gentleScale = interpolate(
    localFrame,
    [0, durFrames],
    [beat.zoomFrom, beat.zoomTo],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  // Portrait 3:4 cards (ISO.jpg, Velocidad.jpg) fit tall & uncropped with generous top/bottom margin;
  // Landscape 4:3 (Numeros F.jpg) gets an animated live 8-blade iris bar underneath!
  const cardWidth = beat.isLandscapeCard ? 968 : 906;
  const cardHeight = beat.isLandscapeCard ? 726 : 1208;

  const irisOpen = 0.45 + 0.45 * Math.sin(t * 3.4);
  const blades = Array.from({ length: 8 }, (_, i) => i);

  return (
    <AbsoluteFill style={{ backgroundColor: '#091024', overflow: 'hidden' }}>
      {/* Soft blurred color-matched ambient background (eliminates black bars seamlessly) */}
      <Img
        src={resolvedSrc}
        style={{
          position: 'absolute',
          inset: -60,
          width: 'calc(100% + 120px)',
          height: 'calc(100% + 120px)',
          objectFit: 'cover',
          filter: 'blur(34px) brightness(0.42) saturate(1.25)',
          transform: `scale(${1.08 + gentleScale * 0.04})`,
        }}
      />

      {/* Centered Cinema Showcase Stack (strictly below top captions & above bottom brand pill) */}
      <div
        style={{
          position: 'absolute',
          top: 268,
          bottom: 278,
          left: 0,
          right: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
          transform: `translateY(${(1 - enter) * 44}px) scale(${0.92 + enter * 0.08})`,
          opacity: Math.min(1, enter * 1.5),
        }}
      >
        {/* Crisp Category Pill floating cleanly above the card */}
        {beat.cardLabel && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 26px',
              borderRadius: 999,
              background: 'rgba(10, 18, 38, 0.88)',
              border: `2px solid ${accent}`,
              boxShadow: `0 10px 28px rgba(0,0,0,0.45), 0 0 22px ${accent}44`,
              fontFamily: "'Inter', system-ui, sans-serif",
              fontSize: 22,
              fontWeight: 900,
              letterSpacing: '0.1em',
              color: '#FFFFFF',
            }}
          >
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: '50%',
                background: accent,
                boxShadow: `0 0 10px ${accent}`,
              }}
            />
            {beat.cardLabel}
          </div>
        )}

        {/* Uncropped Glowing Cinema Frame holding Johnny's exact image */}
        <div
          style={{
            width: cardWidth,
            height: cardHeight,
            borderRadius: 34,
            overflow: 'hidden',
            border: `3.5px solid ${accent}`,
            boxShadow: `0 28px 70px rgba(0,0,0,0.72), 0 0 38px ${accent}44`,
            backgroundColor: '#0B1324',
          }}
        >
          <Img
            src={resolvedSrc}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              transform: `scale(${gentleScale})`,
            }}
          />
        </div>

        {/* For Landscape 4:3 Numeros F card, fill lower breathing space with a live animated 8-blade F-stop iris bar */}
        {beat.isLandscapeCard && (
          <div
            style={{
              width: 960,
              display: 'flex',
              alignItems: 'center',
              gap: 24,
              padding: '20px 30px',
              borderRadius: 26,
              background: 'rgba(10, 18, 38, 0.88)',
              border: `2px solid ${accent}`,
              boxShadow: `0 16px 40px rgba(0,0,0,0.52), 0 0 24px ${accent}33`,
              fontFamily: "'Inter', system-ui, sans-serif",
            }}
          >
            <svg width="84" height="84" viewBox="-50 -50 100 100" style={{ flexShrink: 0 }}>
              <circle cx="0" cy="0" r="45" fill="#0B1324" stroke="#FF6B4A" strokeWidth="3.5" />
              {blades.map((idx) => {
                const angle = (idx / 8) * 360 + (1 - irisOpen) * 32;
                const offset = 13 + irisOpen * 18;
                return (
                  <g key={idx} transform={`rotate(${angle}) translate(${offset}, 0)`}>
                    <rect x="-10" y="-16" width="22" height="32" rx="4" fill="#FF6B4A" stroke="#FFF7ED" strokeWidth="1.2" opacity="0.92" />
                  </g>
                );
              })}
              <circle cx="0" cy="0" r={10 + irisOpen * 12} fill="none" stroke="#FDE68A" strokeWidth="2.4" />
            </svg>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 22, fontWeight: 900, color: '#FF6B4A', letterSpacing: '0.08em' }}>
                  DIAFRAGMA EN VIVO
                </span>
                <span style={{ fontSize: 26, fontWeight: 900, color: '#FFFFFF', padding: '4px 14px', borderRadius: 10, background: 'rgba(255,107,74,0.22)', border: '1.5px solid #FF6B4A' }}>
                  {irisOpen > 0.65 ? 'f/1.8 · Bokeh' : irisOpen > 0.35 ? 'f/4.0 · Equilibrio' : 'f/16 · Todo Nítido'}
                </span>
              </div>
              <div style={{ fontSize: 23, fontWeight: 600, color: '#E2E8F0' }}>
                Número F bajo = más luz y fondo borroso · Número F alto = escena completa enfocada
              </div>
            </div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

/**
 * Custom 30fps Remotion Motion-Graphics scene (30.26s-35.00s):
 * Animated tactile DSLR Mode Dial rotating smoothly from AUTO to M (MANUAL PRO)
 * synced with a live camera viewfinder exposure balance meter (-2..0..+2)
 * and the 3 pillars locking into harmony. Zero static frozen-face photos.
 */
const ManualDialMotionSlide: React.FC<{
  beat: BeatSegment;
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ beat, localFrame, durFrames, fps }) => {
  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 15, stiffness: 170, mass: 0.72 },
  });

  // Smooth rotation from AUTO (0 deg) -> P -> Tv -> Av -> M (-144 deg)
  const dialProgress = interpolate(localFrame, [16, 86], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const dialRotation = interpolate(dialProgress, [0, 1], [0, -144]);
  const isManualLocked = dialProgress > 0.88;

  // Live exposure needle gliding from -1.8 EV to balanced 0.0 EV
  const meterEV = interpolate(localFrame, [12, 92], [-1.8, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const isoVal = Math.round(interpolate(dialProgress, [0, 1], [3200, 400]));
  const shutterDenom = Math.round(interpolate(dialProgress, [0, 1], [60, 250]));
  const fStopVal = interpolate(dialProgress, [0, 1], [5.6, 2.8]).toFixed(1);

  const modes = [
    { label: 'AUTO', angle: 0, color: '#EF4444' },
    { label: 'P', angle: 36, color: '#94A3B8' },
    { label: 'Tv', angle: 72, color: '#38BDF8' },
    { label: 'Av', angle: 108, color: '#FF6B4A' },
    { label: 'M', angle: 144, color: '#22C55E' },
    { label: 'C1', angle: 216, color: '#64748B' },
    { label: 'C2', angle: 288, color: '#64748B' },
  ];
  const knurls = Array.from({ length: 48 }, (_, i) => i * 7.5);
  const evTicks = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];

  const bgScale = interpolate(localFrame, [0, durFrames], [1.08, 1.15], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ backgroundColor: '#070D1D', overflow: 'hidden' }}>
      {/* Soft warm blurred studio ambiance */}
      <Img
        src={staticFile(beat.src)}
        style={{
          position: 'absolute',
          inset: -60,
          width: 'calc(100% + 120px)',
          height: 'calc(100% + 120px)',
          objectFit: 'cover',
          filter: 'blur(38px) brightness(0.28) saturate(1.2)',
          transform: `scale(${bgScale})`,
        }}
      />

      {/* Subtle architectural viewfinder grid */}
      <svg
        width="1080"
        height="1920"
        style={{ position: 'absolute', inset: 0, opacity: 0.14 }}
      >
        <line x1="360" y1="260" x2="360" y2="1650" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="8 10" />
        <line x1="720" y1="260" x2="720" y2="1650" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="8 10" />
        <line x1="80" y1="740" x2="1000" y2="740" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="8 10" />
        <line x1="80" y1="1200" x2="1000" y2="1200" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="8 10" />
      </svg>

      {/* Main Centered Motion Graphics Card */}
      <div
        style={{
          position: 'absolute',
          top: 280,
          bottom: 270,
          left: 64,
          right: 64,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 34,
          fontFamily: "'Inter', system-ui, sans-serif",
          opacity: Math.min(1, enter * 1.4),
          transform: `translateY(${(1 - enter) * 40}px) scale(${0.94 + enter * 0.06})`,
        }}
      >
        {/* Top Status Pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            padding: '12px 28px',
            borderRadius: 999,
            background: isManualLocked ? 'rgba(20, 83, 45, 0.85)' : 'rgba(15, 23, 42, 0.88)',
            border: `2px solid ${isManualLocked ? '#22C55E' : '#38BDF8'}`,
            boxShadow: isManualLocked
              ? '0 0 32px rgba(34, 197, 94, 0.45)'
              : '0 10px 28px rgba(0, 0, 0, 0.45)',
          }}
        >
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: isManualLocked ? '#4ADE80' : '#38BDF8',
              boxShadow: `0 0 12px ${isManualLocked ? '#4ADE80' : '#38BDF8'}`,
            }}
          />
          <span style={{ fontSize: 24, fontWeight: 900, letterSpacing: '0.1em', color: '#FFFFFF' }}>
            {isManualLocked ? 'MODO MANUAL ACTIVADO · CONTROL TOTAL' : 'CAMBIANDO DE AUTO A MODO MANUAL'}
          </span>
        </div>

        {/* Tactile Rotating Camera Mode Dial */}
        <div style={{ position: 'relative', width: 500, height: 500, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {/* Fixed White Index Pointer at Top (12 o'clock) */}
          <div
            style={{
              position: 'absolute',
              top: -8,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 0,
              height: 0,
              borderLeft: '16px solid transparent',
              borderRight: '16px solid transparent',
              borderTop: `28px solid ${isManualLocked ? '#22C55E' : '#FF6B4A'}`,
              filter: `drop-shadow(0 0 12px ${isManualLocked ? '#22C55E' : '#FF6B4A'})`,
              zIndex: 10,
            }}
          />

          <svg width="480" height="480" viewBox="-240 -240 480 480">
            <defs>
              <radialGradient id="dialMetal" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#334155" />
                <stop offset="55%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#0F172A" />
              </radialGradient>
              <radialGradient id="dialCenter" cx="40%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="100%" stopColor="#0F172A" />
              </radialGradient>
            </defs>

            {/* Outer ambient halo */}
            <circle
              cx="0"
              cy="0"
              r="224"
              fill="none"
              stroke={isManualLocked ? '#22C55E' : '#38BDF8'}
              strokeWidth="4"
              opacity={isManualLocked ? 0.75 : 0.35}
            />

            {/* Rotating Dial Wheel */}
            <g transform={`rotate(${dialRotation})`}>
              {/* Metallic base */}
              <circle cx="0" cy="0" r="210" fill="url(#dialMetal)" stroke="#64748B" strokeWidth="3" />
              {/* Knurled grip ridges */}
              {knurls.map((deg) => (
                <line
                  key={deg}
                  x1="0"
                  y1="-210"
                  x2="0"
                  y2="-194"
                  stroke="#94A3B8"
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity="0.55"
                  transform={`rotate(${deg})`}
                />
              ))}
              {/* Inner ring */}
              <circle cx="0" cy="0" r="182" fill="#0B1222" stroke="#334155" strokeWidth="2.5" />

              {/* Engraved Mode Labels */}
              {modes.map((m) => {
                const isM = m.label === 'M';
                const isAuto = m.label === 'AUTO';
                return (
                  <g key={m.label} transform={`rotate(${m.angle})`}>
                    <text
                      x="0"
                      y="-132"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={isM ? '#4ADE80' : isAuto ? '#F87171' : '#E2E8F0'}
                      fontSize={isM ? '42' : isAuto ? '28' : '30'}
                      fontWeight="900"
                      fontFamily="Inter, system-ui, sans-serif"
                    >
                      {m.label}
                    </text>
                  </g>
                );
              })}

              {/* Center lock button */}
              <circle cx="0" cy="0" r="78" fill="url(#dialCenter)" stroke="#475569" strokeWidth="3" />
              <circle cx="0" cy="0" r="52" fill="#091020" stroke={isManualLocked ? '#22C55E' : '#38BDF8'} strokeWidth="2.5" />
            </g>

            {/* Upright center readout */}
            <text
              x="0"
              y="-6"
              textAnchor="middle"
              fill={isManualLocked ? '#4ADE80' : '#FFFFFF'}
              fontSize="44"
              fontWeight="900"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {dialProgress < 0.2 ? 'AUTO' : dialProgress < 0.45 ? 'P' : dialProgress < 0.68 ? 'Tv' : dialProgress < 0.88 ? 'Av' : 'M'}
            </text>
            <text
              x="0"
              y="26"
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="16"
              fontWeight="800"
              letterSpacing="2"
              fontFamily="Inter, system-ui, sans-serif"
            >
              {isManualLocked ? 'PRO' : 'DIAL'}
            </text>
          </svg>
        </div>

        {/* Live Viewfinder Exposure Balance Bar (-2 .. 0 .. +2) */}
        <div
          style={{
            width: '100%',
            padding: '26px 32px',
            borderRadius: 28,
            background: 'rgba(10, 18, 38, 0.9)',
            border: `2px solid ${isManualLocked ? '#22C55E' : 'rgba(56, 189, 248, 0.7)'}`,
            boxShadow: '0 22px 50px rgba(0, 0, 0, 0.55)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <span style={{ fontSize: 21, fontWeight: 900, color: '#94A3B8', letterSpacing: '0.1em' }}>
              EXPOSÍMETRO EN VIVO
            </span>
            <span
              style={{
                fontSize: 22,
                fontWeight: 900,
                color: isManualLocked ? '#4ADE80' : '#FBBF24',
              }}
            >
              {isManualLocked ? '0.0 EV · EQUILIBRIO PERFECTO ✓' : `${meterEV.toFixed(1)} EV · AJUSTANDO...`}
            </span>
          </div>

          {/* EV Scale + Sliding Indicator */}
          <div style={{ position: 'relative', height: 56, marginBottom: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', height: 34, padding: '0 12px' }}>
              {evTicks.map((tick) => {
                const isMajor = Number.isInteger(tick);
                const isZero = tick === 0;
                return (
                  <div key={tick} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <div
                      style={{
                        width: isZero ? 5 : isMajor ? 3.5 : 2,
                        height: isZero ? 28 : isMajor ? 20 : 12,
                        borderRadius: 3,
                        background: isZero ? '#22C55E' : '#94A3B8',
                      }}
                    />
                    {isMajor && (
                      <span style={{ fontSize: 18, fontWeight: 800, color: isZero ? '#4ADE80' : '#CBD5E1' }}>
                        {tick > 0 ? `+${tick}` : tick}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            {/* Moving EV Needle */}
            <div
              style={{
                position: 'absolute',
                top: -6,
                left: `${((meterEV + 2) / 4) * 96 + 2}%`,
                transform: 'translateX(-50%)',
                width: 18,
                height: 18,
                borderRadius: '50%',
                background: isManualLocked ? '#4ADE80' : '#FF6B4A',
                boxShadow: `0 0 18px ${isManualLocked ? '#4ADE80' : '#FF6B4A'}`,
                border: '3px solid #FFFFFF',
              }}
            />
          </div>

          {/* Live 3-Pillar Readout Row */}
          <div style={{ display: 'flex', gap: 14 }}>
            {[
              { label: 'ISO', val: `${isoVal}`, color: '#FBBF24' },
              { label: 'VELOCIDAD', val: `1/${shutterDenom}s`, color: '#38BDF8' },
              { label: 'DIAFRAGMA', val: `f/${fStopVal}`, color: '#FF6B4A' },
            ].map((p) => (
              <div
                key={p.label}
                style={{
                  flex: 1,
                  padding: '14px 16px',
                  borderRadius: 18,
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: `2px solid ${p.color}`,
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 18, fontWeight: 900, color: p.color, letterSpacing: '0.08em' }}>
                  {p.label}
                </div>
                <div style={{ fontSize: 32, fontWeight: 900, color: '#FFFFFF', marginTop: 4 }}>
                  {p.val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const LowerThirdVisualizer: React.FC<{
  beat: BeatSegment;
  frame: number;
  fps: number;
}> = ({ beat, frame, fps }) => {
  // Never place a duplicate box over Johnny's own infographics!
  if (beat.visualizer === 'clean-showcase') return null;

  const localFrame = Math.max(0, frame - Math.round(beat.startSec * fps));
  const beatDurFrames = Math.max(1, Math.round(beat.durationSec * fps));

  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 185, mass: 0.7 },
  });

  const exitFade = interpolate(
    localFrame,
    [beatDurFrames - 8, beatDurFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  const opacity =
    Math.min(1, enter * 1.4) * (beat.visualizer === 'outro-cta' ? 1 : exitFade);

  if (beat.visualizer === 'intro-pill') {
    return (
      <div
        style={{
          position: 'absolute',
          bottom: 330,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          opacity,
          transform: `translateY(${(1 - enter) * 18}px)`,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            padding: '14px 30px',
            borderRadius: 999,
            background: 'rgba(10, 18, 38, 0.82)',
            border: '2px solid rgba(255, 107, 74, 0.8)',
            boxShadow: '0 14px 36px rgba(0,0,0,0.48)',
            fontFamily: "'Inter', system-ui, sans-serif",
          }}
        >
          <span style={{ fontSize: 22, fontWeight: 900, color: '#FF6B4A', letterSpacing: '0.1em' }}>
            CLASE EXPRESS
          </span>
          <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: 22 }}>|</span>
          <span style={{ fontSize: 24, fontWeight: 800, color: '#FFFFFF' }}>
            El Triángulo de la Exposición
          </span>
        </div>
      </div>
    );
  }

  if (beat.visualizer === 'shutter-veo') {
    return (
      <div
        style={{
          position: 'absolute',
          bottom: 330,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          opacity,
          transform: `translateY(${(1 - enter) * 18}px)`,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            padding: '14px 30px',
            borderRadius: 999,
            background: 'rgba(10, 18, 38, 0.86)',
            border: '2px solid #38BDF8',
            boxShadow: '0 14px 36px rgba(0,0,0,0.48)',
            fontFamily: "'Inter', system-ui, sans-serif",
          }}
        >
          <span style={{ fontSize: 22, fontWeight: 900, color: '#38BDF8', letterSpacing: '0.1em' }}>
            ELEMENTO 2
          </span>
          <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: 22 }}>|</span>
          <span style={{ fontSize: 24, fontWeight: 800, color: '#FFFFFF' }}>
            Velocidad de Obturación
          </span>
        </div>
      </div>
    );
  }

  if (beat.visualizer === 'aperture-veo') {
    return (
      <div
        style={{
          position: 'absolute',
          bottom: 330,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          opacity,
          transform: `translateY(${(1 - enter) * 18}px)`,
          pointerEvents: 'none',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            padding: '14px 30px',
            borderRadius: 999,
            background: 'rgba(10, 18, 38, 0.86)',
            border: '2px solid #FF6B4A',
            boxShadow: '0 14px 36px rgba(0,0,0,0.48)',
            fontFamily: "'Inter', system-ui, sans-serif",
          }}
        >
          <span style={{ fontSize: 22, fontWeight: 900, color: '#FF6B4A', letterSpacing: '0.1em' }}>
            ELEMENTO 3
          </span>
          <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: 22 }}>|</span>
          <span style={{ fontSize: 24, fontWeight: 800, color: '#FFFFFF' }}>
            Diafragma · Números F
          </span>
        </div>
      </div>
    );
  }

  if (beat.visualizer === 'equilibrium-bar') {
    const eqStartFrame = Math.round(27.98 * fps);
    const eqEndFrame = Math.round(30.26 * fps);
    const eqLocal = Math.max(0, frame - eqStartFrame);
    const eqEnter = spring({
      frame: eqLocal,
      fps,
      config: { damping: 16, stiffness: 185, mass: 0.7 },
    });
    const eqExit = interpolate(frame, [eqEndFrame - 6, eqEndFrame], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const eqOpacity = Math.min(1, eqEnter * 1.4) * eqExit;
    return (
      <div
        style={{
          position: 'absolute',
          bottom: 330,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          opacity: eqOpacity,
          transform: `translateY(${(1 - eqEnter) * 18}px)`,
          pointerEvents: 'none',
          fontFamily: "'Inter', system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            padding: '14px 30px',
            borderRadius: 999,
            background: 'rgba(10, 18, 38, 0.86)',
            border: '2px solid #22C55E',
            boxShadow: '0 14px 36px rgba(0,0,0,0.48)',
          }}
        >
          <span style={{ fontSize: 22, fontWeight: 900, color: '#4ADE80', letterSpacing: '0.08em' }}>
            EQUILIBRIO TOTAL
          </span>
          <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: 22 }}>|</span>
          <span style={{ fontSize: 23, fontWeight: 800, color: '#FFFFFF' }}>
            ISO + Velocidad + Diafragma
          </span>
        </div>
      </div>
    );
  }

  // outro-cta spans the final 10.0s (35.0s - 45.0s) over Johnny's Referencia de video 2:
  // Sleek compact overlays placed strictly below all faces so Johnny and the children stay 100% unobstructed.
  const currentSec = frame / fps;
  if (currentSec < 38.17) {
    return (
      <div
        style={{
          position: 'absolute',
          bottom: 320,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'center',
          opacity,
          transform: `translateY(${(1 - enter) * 18}px)`,
          pointerEvents: 'none',
          fontFamily: "'Inter', system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            padding: '12px 26px',
            borderRadius: 999,
            background: 'rgba(10, 18, 38, 0.84)',
            border: '2px solid #22C55E',
            boxShadow: '0 14px 36px rgba(0,0,0,0.52)',
          }}
        >
          <span style={{ padding: '4px 12px', borderRadius: 8, background: 'rgba(34,197,94,0.22)', color: '#86EFAC', fontSize: 20, fontWeight: 900 }}>
            MANUAL PRO ✓
          </span>
          <span style={{ fontSize: 23, fontWeight: 800, color: '#FFFFFF' }}>
            Intención + Creatividad
          </span>
        </div>
      </div>
    );
  }

  // From 38.17s onward, KineticCaptions3D renders the clean FotoAprendizaje end card;
  // return null here so no extra card competes with it or covers the children's faces.
  return null;
};

export const PixarTrianguloMasterReel: React.FC<PixarTrianguloMasterProps> = ({
  audioSrc,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;

  const activeBeat =
    [...BEATS].reverse().find((b) => currentSec >= b.startSec) ?? BEATS[0]!;
  const showBrandEndCard = currentSec >= 38.17;

  return (
    <AbsoluteFill style={{ backgroundColor: '#091024' }}>
      {BEATS.map((beat, idx) => {
        const fromFrame = Math.round(beat.startSec * fps);
        const durFrames = Math.max(1, Math.round(beat.durationSec * fps));
        const localFrame = Math.max(0, Math.min(durFrames, frame - fromFrame));
        const tLocal = localFrame / fps;

        const scale =
          interpolate(localFrame, [0, durFrames], [beat.zoomFrom, beat.zoomTo], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }) +
          Math.sin(tLocal * 1.4) * 0.004;

        const tx =
          interpolate(
            localFrame,
            [0, durFrames],
            [beat.panXFrom ?? 0, beat.panXTo ?? 0],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
          ) +
          Math.sin(tLocal * 1.0) * 3;

        const ty =
          interpolate(
            localFrame,
            [0, durFrames],
            [beat.panYFrom ?? 0, beat.panYTo ?? 0],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
          ) +
          Math.cos(tLocal * 0.85) * 2.5;

        const fadeIn =
          idx === 0
            ? 1
            : interpolate(localFrame, [0, 7], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });

        const flashAlpha =
          beat.shutterFlash && localFrame <= 8
            ? interpolate(localFrame, [0, 2, 8], [0, 0.7, 0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              })
            : 0;

        const resolvedSrc = staticFile(beat.src);

        return (
          <Sequence key={beat.id} from={fromFrame} durationInFrames={durFrames}>
            <AbsoluteFill style={{ opacity: fadeIn, overflow: 'hidden' }}>
              {beat.mediaType === 'showcase-card' ? (
                <ShowcaseCardSlide
                  beat={beat}
                  localFrame={localFrame}
                  durFrames={durFrames}
                  fps={fps}
                />
              ) : beat.mediaType === 'manual-dial-motion' ? (
                <ManualDialMotionSlide
                  beat={beat}
                  localFrame={localFrame}
                  durFrames={durFrames}
                  fps={fps}
                />
              ) : beat.mediaType === 'video' ? (
                <OffthreadVideo
                  src={resolvedSrc}
                  muted
                  startFrom={Math.round((beat.trimStartSec ?? 0) * fps)}
                  playbackRate={beat.playbackRate ?? 1}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
                    filter: 'contrast(1.04) saturate(1.06)',
                  }}
                />
              ) : (
                <Img
                  src={resolvedSrc}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
                    filter: 'contrast(1.05) saturate(1.07)',
                  }}
                />
              )}
              {flashAlpha > 0.01 && (
                <AbsoluteFill
                  style={{
                    backgroundColor: '#FFF7ED',
                    opacity: flashAlpha,
                    pointerEvents: 'none',
                  }}
                />
              )}
            </AbsoluteFill>
          </Sequence>
        );
      })}

      {/* Purpose-Built Animated Telemetry (hidden on Johnny's infographic beats for zero clutter) */}
      <LowerThirdVisualizer beat={activeBeat} frame={frame} fps={fps} />

      {/* Top Kinetic Subtitles & Bottom Brand Pill */}
      <KineticCaptions3D
        frame={frame}
        fps={fps}
        captions={CAPTIONS}
        accentColor="#FF6B4A"
        secondaryAccent="#38BDF8"
        showBrandEndCard={showBrandEndCard}
        brandName="FotoAprendizaje"
        brandHandle="@fotoaprendizaje"
        brandTagline="Domina la luz · Fotografía con intención"
      />

      {/* Mastered ElevenLabs Johnny Voice + Ducked Music + Shutter SFX */}
      <Audio src={staticFile(audioSrc)} />
    </AbsoluteFill>
  );
};

export const PIXAR_TRIANGULO_MASTER_DURATION_FRAMES = Math.round(
  TOTAL_DURATION_SEC * 30,
);

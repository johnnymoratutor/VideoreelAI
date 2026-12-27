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

export type PixarRetoqueMasterProps = {
  audioSrc: string;
};

type RetoqueBeat = {
  id: string;
  startSec: number;
  durationSec: number;
  mediaType:
    | 'video'
    | 'showcase-card'
    | 'ps-frequency-texture'
    | 'ps-frequency-color'
    | 'ps-opacity-slider'
    | 'editorial-zoom';
  src: string;
  trimStartSec?: number;
  playbackRate?: number;
  zoomFrom: number;
  zoomTo: number;
  shutterFlash?: boolean;
  cardAccent?: string;
  cardLabel?: string;
  pillText?: { tag: string; label: string; color: string };
};

const TOTAL_DURATION_SEC = 57.2;

/**
 * Broadcast-Grade Reel #3 synced to exact millisecond word alignment returned by ElevenLabs API
 * (Johnny Mora IVC voiceId 6HAnL3qMGlc5quCfbjSG + ducked music + 3 custom 30fps Photoshop animations).
 */
const BEATS: RetoqueBeat[] = [
  {
    id: 'beat-1-veo-intro',
    startSec: 0.0,
    durationSec: 3.9,
    mediaType: 'video',
    src: 'clips/veo-triangulo-silent.mp4',
    trimStartSec: 8.5,
    playbackRate: 0.39,
    zoomFrom: 1.0,
    zoomTo: 1.06,
    shutterFlash: false,
    pillText: {
      tag: 'CLASE PHOTOSHOP',
      label: 'Retoque de Piel Natural',
      color: '#FF6B4A',
    },
  },
  {
    id: 'beat-2-infographic-piel',
    startSec: 3.9,
    durationSec: 5.05,
    mediaType: 'showcase-card',
    src: 'projects/reel-pixar-retoque-piel/01-piel-natural.jpg',
    zoomFrom: 1.0,
    zoomTo: 1.04,
    shutterFlash: true,
    cardAccent: '#FBBF24',
    cardLabel: 'ERROR COMÚN · PIEL PLÁSTICA VS PIEL REAL',
  },
  {
    id: 'beat-3-infographic-separacion',
    startSec: 8.95,
    durationSec: 8.1,
    mediaType: 'showcase-card',
    src: 'projects/reel-pixar-retoque-piel/02-separacion-frecuencias.jpg',
    zoomFrom: 1.0,
    zoomTo: 1.045,
    shutterFlash: true,
    cardAccent: '#38BDF8',
    cardLabel: 'MÉTODO PRO · SEPARACIÓN DE FRECUENCIAS',
  },
  {
    id: 'beat-4-motion-capa-textura',
    startSec: 17.05,
    durationSec: 7.75,
    mediaType: 'ps-frequency-texture',
    src: 'projects/reel-pixar-retoque-piel/02-separacion-frecuencias.jpg',
    zoomFrom: 1.0,
    zoomTo: 1.04,
    shutterFlash: true,
  },
  {
    id: 'beat-5-motion-capa-color',
    startSec: 24.8,
    durationSec: 8.95,
    mediaType: 'ps-frequency-color',
    src: 'projects/reel-pixar-retoque-piel/02-separacion-frecuencias.jpg',
    zoomFrom: 1.0,
    zoomTo: 1.04,
    shutterFlash: false,
  },
  {
    id: 'beat-6-motion-opacidad-70',
    startSec: 33.75,
    durationSec: 4.45,
    mediaType: 'ps-opacity-slider',
    src: 'projects/reel-pixar-retoque-piel/03-opacidad-70.jpg',
    zoomFrom: 1.0,
    zoomTo: 1.04,
    shutterFlash: true,
  },
  {
    id: 'beat-7-infographic-opacidad',
    startSec: 38.2,
    durationSec: 5.15,
    mediaType: 'showcase-card',
    src: 'projects/reel-pixar-retoque-piel/03-opacidad-70.jpg',
    zoomFrom: 1.0,
    zoomTo: 1.04,
    shutterFlash: true,
    cardAccent: '#22C55E',
    cardLabel: 'TRUCO EDITORIAL · OPACIDAD AL 70%',
  },
  {
    id: 'beat-8-editorial-zoom',
    startSec: 43.35,
    durationSec: 7.8,
    mediaType: 'editorial-zoom',
    src: 'projects/reel-pixar-retoque-piel/01-piel-natural.jpg',
    zoomFrom: 1.0,
    zoomTo: 1.04,
    shutterFlash: false,
  },
  {
    id: 'beat-9-veo-finale',
    startSec: 51.15,
    durationSec: 6.05,
    mediaType: 'video',
    src: 'clips/veo-ref2-silent.mp4',
    trimStartSec: 3.9,
    playbackRate: 1.0,
    zoomFrom: 1.0,
    zoomTo: 1.04,
    shutterFlash: true,
  },
];

const CAPTIONS: CaptionChunk3D[] = [
  {
    startSec: 0.15,
    endSec: 3.85,
    text: '¿Tus retratos en Photoshop terminan pareciendo de plástico?',
    highlightWords: ['Photoshop', 'plástico'],
  },
  {
    startSec: 3.95,
    endSec: 8.85,
    text: 'Entonces tienes que dominar el retoque natural de piel sin borrar un solo poro.',
    highlightWords: ['retoque', 'natural', 'poro'],
  },
  {
    startSec: 8.95,
    endSec: 13.45,
    text: 'El secreto profesional está en la separación de frecuencias:',
    highlightWords: ['separación', 'frecuencias'],
  },
  {
    startSec: 13.48,
    endSec: 16.95,
    text: 'dividimos la imagen en dos capas independientes.',
    highlightWords: ['dos', 'capas'],
  },
  {
    startSec: 17.05,
    endSec: 20.95,
    text: 'En la capa superior trabajamos únicamente la textura real,',
    highlightWords: ['capa', 'superior', 'textura'],
  },
  {
    startSec: 20.98,
    endSec: 24.75,
    text: 'limpiando imperfecciones puntuales sin tocar el color.',
    highlightWords: ['imperfecciones', 'color'],
  },
  {
    startSec: 24.8,
    endSec: 29.35,
    text: 'En la capa inferior suavizamos las rojeces, ojeras',
    highlightWords: ['capa', 'inferior', 'rojeces'],
  },
  {
    startSec: 29.38,
    endSec: 33.7,
    text: 'y transiciones de luz sin perder ni un detalle de la piel.',
    highlightWords: ['luz', 'detalle', 'piel'],
  },
  {
    startSec: 33.75,
    endSec: 37.35,
    text: 'Y aquí va el truco editorial que marca la diferencia:',
    highlightWords: ['truco', 'editorial', 'diferencia'],
  },
  {
    startSec: 37.38,
    endSec: 43.2,
    text: 'al terminar, baja la opacidad de todo tu grupo de retoque al 70%.',
    highlightWords: ['opacidad', '70%'],
  },
  {
    startSec: 43.35,
    endSec: 48.9,
    text: 'Así el rostro se ve limpio, luminoso y 100% humano,',
    highlightWords: ['limpio', 'luminoso', '100%', 'humano'],
  },
  {
    startSec: 48.92,
    endSec: 51.05,
    text: 'tanto de cerca como de lejos.',
    highlightWords: ['cerca', 'lejos'],
  },
  {
    startSec: 51.15,
    endSec: 56.9,
    text: '¡Retocar bien no es transformar a la persona, es resaltar su mejor versión!',
    highlightWords: ['resaltar', 'mejor', 'versión'],
  },
];

const ShowcaseCardSlide: React.FC<{
  beat: RetoqueBeat;
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ beat, localFrame, durFrames, fps }) => {
  const accent = beat.cardAccent ?? '#FF6B4A';
  const resolvedSrc = staticFile(beat.src);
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

  return (
    <AbsoluteFill style={{ backgroundColor: '#091024', overflow: 'hidden' }}>
      <Img
        src={resolvedSrc}
        style={{
          position: 'absolute',
          inset: -60,
          width: 'calc(100% + 120px)',
          height: 'calc(100% + 120px)',
          objectFit: 'cover',
          filter: 'blur(34px) brightness(0.38) saturate(1.2)',
          transform: `scale(${1.08 + gentleScale * 0.04})`,
        }}
      />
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
          transform: `translateY(${(1 - enter) * 42}px) scale(${0.92 + enter * 0.08})`,
          opacity: Math.min(1, enter * 1.5),
        }}
      >
        {beat.cardLabel && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 26px',
              borderRadius: 999,
              background: 'rgba(10, 18, 38, 0.9)',
              border: `2px solid ${accent}`,
              boxShadow: `0 10px 28px rgba(0,0,0,0.45), 0 0 22px ${accent}44`,
              fontFamily: "'Inter', system-ui, sans-serif",
              fontSize: 21,
              fontWeight: 900,
              letterSpacing: '0.09em',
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
        <div
          style={{
            width: 906,
            height: 1208,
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
      </div>
    </AbsoluteFill>
  );
};

/**
 * Custom 30fps Remotion Photoshop Motion-Graphics Scene:
 * Animates Frequency Separation layers (High Frequency Texture vs Low Frequency Color)
 * with live Healing Brush / Mixer Brush feedback inside a dark-studio Ps HUD.
 */
const PhotoshopFrequencyMotionSlide: React.FC<{
  mode: 'texture' | 'color';
  bgSrc: string;
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ mode, bgSrc, localFrame, durFrames, fps }) => {
  const isTexture = mode === 'texture';
  const accent = isTexture ? '#FF6B4A' : '#38BDF8';
  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 15, stiffness: 170, mass: 0.72 },
  });
  const prog = interpolate(localFrame, [15, Math.max(40, durFrames - 25)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  // 3 blemish targets healed sequentially on Texture layer
  const blemishes = [
    { x: 185, y: 120, healAt: 0.25 },
    { x: 320, y: 165, healAt: 0.55 },
    { x: 245, y: 215, healAt: 0.82 },
  ];

  // Brush cursor smoothly travelling between points
  const cursorX = isTexture
    ? interpolate(prog, [0, 0.25, 0.55, 0.82, 1], [110, 185, 320, 245, 290])
    : interpolate(prog, [0, 0.35, 0.7, 1], [115, 345, 155, 365]);
  const cursorY = isTexture
    ? interpolate(prog, [0, 0.25, 0.55, 0.82, 1], [185, 120, 165, 215, 160])
    : interpolate(prog, [0, 0.35, 0.7, 1], [135, 145, 200, 195]);

  return (
    <AbsoluteFill style={{ backgroundColor: '#070D1D', overflow: 'hidden' }}>
      <Img
        src={staticFile(bgSrc)}
        style={{
          position: 'absolute',
          inset: -60,
          width: 'calc(100% + 120px)',
          height: 'calc(100% + 120px)',
          objectFit: 'cover',
          filter: 'blur(42px) brightness(0.24) saturate(1.25)',
          transform: `scale(${1.08 + prog * 0.06})`,
        }}
      />

      <div
        style={{
          position: 'absolute',
          top: 276,
          bottom: 274,
          left: 58,
          right: 58,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 28,
          fontFamily: "'Inter', system-ui, sans-serif",
          opacity: Math.min(1, enter * 1.4),
          transform: `translateY(${(1 - enter) * 38}px) scale(${0.94 + enter * 0.06})`,
        }}
      >
        {/* Top Photoshop Tool Badge */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            padding: '12px 28px',
            borderRadius: 999,
            background: 'rgba(10, 18, 38, 0.92)',
            border: `2px solid ${accent}`,
            boxShadow: `0 0 28px ${accent}44`,
          }}
        >
          <span
            style={{
              padding: '4px 12px',
              borderRadius: 8,
              background: '#001E36',
              border: '1.5px solid #31A8FF',
              color: '#31A8FF',
              fontSize: 20,
              fontWeight: 900,
            }}
          >
            Ps
          </span>
          <span style={{ fontSize: 23, fontWeight: 900, color: '#FFFFFF', letterSpacing: '0.07em' }}>
            {isTexture
              ? 'CAPA SUPERIOR · ALTA FRECUENCIA (TEXTURA)'
              : 'CAPA INFERIOR · BAJA FRECUENCIA (COLOR)'}
          </span>
        </div>

        {/* Interactive Photoshop Canvas Viewport */}
        <div
          style={{
            width: '100%',
            borderRadius: 30,
            background: 'rgba(11, 18, 36, 0.94)',
            border: `2.5px solid ${accent}`,
            boxShadow: `0 28px 65px rgba(0,0,0,0.65), 0 0 32px ${accent}33`,
            padding: 28,
          }}
        >
          {/* Window header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#EF4444' }} />
              <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#FBBF24' }} />
              <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#22C55E' }} />
              <span style={{ marginLeft: 10, fontSize: 20, fontWeight: 800, color: '#CBD5E1' }}>
                {isTexture ? 'Herramienta: Tampón de Clonar / Corrector' : 'Herramienta: Pincel Mezclador Suave'}
              </span>
            </div>
            <span
              style={{
                padding: '6px 14px',
                borderRadius: 10,
                background: `${accent}22`,
                border: `1.5px solid ${accent}`,
                color: accent,
                fontSize: 19,
                fontWeight: 900,
              }}
            >
              {isTexture ? 'Modo: Luz Lineal' : 'Desenfoque: 6 px'}
            </span>
          </div>

          {/* Animated SVG Canvas demonstrating skin frequency isolation */}
          <svg width="100%" height="340" viewBox="0 0 500 320" style={{ borderRadius: 20, background: '#0F172A' }}>
            <defs>
              <radialGradient id="skinToneSmooth" cx="50%" cy="48%" r="55%">
                <stop offset="0%" stopColor="#F2C6A0" />
                <stop offset="65%" stopColor="#D99B72" />
                <stop offset="100%" stopColor="#9D6242" />
              </radialGradient>
              <pattern id="poreGrid" width="14" height="14" patternUnits="userSpaceOnUse">
                <circle cx="4" cy="4" r="1.15" fill="#FFFFFF" opacity="0.22" />
                <circle cx="11" cy="10" r="0.95" fill="#0F172A" opacity="0.28" />
              </pattern>
            </defs>

            {isTexture ? (
              <>
                {/* Neutral 50% gray high-frequency texture field with intact real pores */}
                <rect x="24" y="20" width="452" height="280" rx="18" fill="#64748B" />
                <rect x="24" y="20" width="452" height="280" rx="18" fill="url(#poreGrid)" />
                {/* 3 blemishes disappearing cleanly as brush passes */}
                {blemishes.map((b, i) => {
                  const healed = interpolate(prog, [b.healAt - 0.08, b.healAt + 0.06], [1, 0], {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                  });
                  return (
                    <g key={i}>
                      <circle cx={b.x} cy={b.y} r={16 * healed + 3} fill="#EF4444" opacity={0.78 * healed} />
                      <circle cx={b.x} cy={b.y} r="22" fill="none" stroke={healed < 0.2 ? '#4ADE80' : '#FCA5A5'} strokeWidth="2.5" strokeDasharray="5 4" opacity={healed < 0.2 ? 0.9 : 0.75} />
                      {healed < 0.2 && (
                        <text x={b.x} y={b.y + 6} textAnchor="middle" fill="#4ADE80" fontSize="18" fontWeight="900">
                          ✓
                        </text>
                      )}
                    </g>
                  );
                })}
              </>
            ) : (
              <>
                {/* Warm skin color layer with redness & under-eye shadow smoothing out seamlessly */}
                <rect x="24" y="20" width="452" height="280" rx="18" fill="url(#skinToneSmooth)" />
                {/* Uneven redness & shadow patches fading cleanly as mixer brush glides */}
                <ellipse
                  cx="175"
                  cy="145"
                  rx="74"
                  ry="42"
                  fill="#DC2626"
                  opacity={interpolate(prog, [0, 0.55], [0.46, 0.04], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
                />
                <ellipse
                  cx="325"
                  cy="195"
                  rx="82"
                  ry="38"
                  fill="#4338CA"
                  opacity={interpolate(prog, [0.25, 0.85], [0.42, 0.04], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
                />
                {/* Soft glowing sweep trail */}
                <path
                  d={`M 115 135 Q 230 140 ${cursorX} ${cursorY}`}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="12"
                  strokeLinecap="round"
                  opacity="0.35"
                />
              </>
            )}

            {/* Animated Photoshop Brush Reticle */}
            <g transform={`translate(${cursorX}, ${cursorY})`}>
              <circle cx="0" cy="0" r="28" fill="none" stroke="#FFFFFF" strokeWidth="3" />
              <circle cx="0" cy="0" r="24" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="6 4" />
              <line x1="-8" y1="0" x2="8" y2="0" stroke="#FFFFFF" strokeWidth="2" />
              <line x1="0" y1="-8" x2="0" y2="8" stroke="#FFFFFF" strokeWidth="2" />
            </g>
          </svg>
        </div>

        {/* Photoshop Layers Stack Panel */}
        <div
          style={{
            width: '100%',
            padding: '22px 26px',
            borderRadius: 26,
            background: 'rgba(10, 18, 38, 0.92)',
            border: '2px solid rgba(148, 163, 184, 0.35)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ fontSize: 19, fontWeight: 900, color: '#94A3B8', letterSpacing: '0.1em' }}>
            PANEL DE CAPAS · SEPARACIÓN ACTIVA
          </div>

          {[
            {
              active: isTexture,
              title: 'CAPA 1: TEXTURA (Alta Frecuencia)',
              sub: 'Poros reales 100% intactos · Limpieza puntual',
              badge: isTexture ? 'EDITANDO' : 'BLOQUEADA ✓',
              color: '#FF6B4A',
            },
            {
              active: !isTexture,
              title: 'CAPA 2: COLOR Y TONO (Baja Frecuencia)',
              sub: 'Rojeces, ojeras y luz suavizadas sin borrar textura',
              badge: !isTexture ? 'EDITANDO' : 'PROTEGIDA ✓',
              color: '#38BDF8',
            },
          ].map((layer) => (
            <div
              key={layer.title}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderRadius: 18,
                background: layer.active ? `${layer.color}22` : 'rgba(255,255,255,0.04)',
                border: `2px solid ${layer.active ? layer.color : 'rgba(148,163,184,0.25)'}`,
                transform: layer.active ? 'scale(1.015)' : 'scale(0.99)',
              }}
            >
              <div>
                <div style={{ fontSize: 22, fontWeight: 900, color: layer.active ? '#FFFFFF' : '#94A3B8' }}>
                  {layer.title}
                </div>
                <div style={{ fontSize: 19, fontWeight: 600, color: layer.active ? '#E2E8F0' : '#64748B', marginTop: 2 }}>
                  {layer.sub}
                </div>
              </div>
              <span
                style={{
                  padding: '6px 14px',
                  borderRadius: 10,
                  background: layer.active ? layer.color : 'rgba(255,255,255,0.08)',
                  color: layer.active ? '#091024' : '#94A3B8',
                  fontSize: 18,
                  fontWeight: 900,
                  whiteSpace: 'nowrap',
                }}
              >
                {layer.badge}
              </span>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Custom 30fps Remotion Animation #3:
 * Live Photoshop Group Opacity Slider gliding from 100% (artificial) to 70% (editorial natural lock).
 */
const OpacitySliderMotionSlide: React.FC<{
  bgSrc: string;
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ bgSrc, localFrame, durFrames, fps }) => {
  const enter = spring({
    frame: localFrame,
    fps,
    config: { damping: 15, stiffness: 175, mass: 0.72 },
  });
  const opacityPct = Math.round(
    interpolate(localFrame, [16, Math.max(40, durFrames - 24)], [100, 70], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.inOut(Easing.cubic),
    }),
  );
  const locked70 = opacityPct <= 72;

  return (
    <AbsoluteFill style={{ backgroundColor: '#070D1D', overflow: 'hidden' }}>
      <Img
        src={staticFile(bgSrc)}
        style={{
          position: 'absolute',
          inset: -60,
          width: 'calc(100% + 120px)',
          height: 'calc(100% + 120px)',
          objectFit: 'cover',
          filter: 'blur(38px) brightness(0.28) saturate(1.25)',
          transform: 'scale(1.1)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 280,
          bottom: 274,
          left: 64,
          right: 64,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 36,
          fontFamily: "'Inter', system-ui, sans-serif",
          opacity: Math.min(1, enter * 1.4),
          transform: `translateY(${(1 - enter) * 38}px) scale(${0.94 + enter * 0.06})`,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            padding: '12px 28px',
            borderRadius: 999,
            background: locked70 ? 'rgba(20, 83, 45, 0.88)' : 'rgba(15, 23, 42, 0.9)',
            border: `2px solid ${locked70 ? '#22C55E' : '#FBBF24'}`,
            boxShadow: locked70 ? '0 0 32px rgba(34, 197, 94, 0.45)' : '0 10px 28px rgba(0,0,0,0.45)',
          }}
        >
          <span style={{ fontSize: 23, fontWeight: 900, color: '#FFFFFF', letterSpacing: '0.08em' }}>
            {locked70 ? 'REGLA EDITORIAL APLICADA · 70% NATURAL ✓' : 'AJUSTANDO OPACIDAD DEL GRUPO DE RETOQUE'}
          </span>
        </div>

        {/* Big Animated Opacity Dial / Readout Card */}
        <div
          style={{
            width: '100%',
            padding: '44px 38px',
            borderRadius: 34,
            background: 'rgba(10, 18, 38, 0.94)',
            border: `3px solid ${locked70 ? '#22C55E' : '#FBBF24'}`,
            boxShadow: `0 28px 68px rgba(0,0,0,0.65), 0 0 38px ${locked70 ? '#22C55E44' : '#FBBF2433'}`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 900, color: '#94A3B8', letterSpacing: '0.1em' }}>
                GRUPO DE RETOQUE · PHOTOSHOP
              </div>
              <div style={{ fontSize: 32, fontWeight: 900, color: '#FFFFFF', marginTop: 4 }}>
                📁 Piel + Separación de Frecuencias
              </div>
            </div>
            <div
              style={{
                fontSize: 72,
                fontWeight: 900,
                color: locked70 ? '#4ADE80' : '#FBBF24',
                lineHeight: 1,
                textShadow: locked70 ? '0 0 24px rgba(74, 222, 128, 0.5)' : 'none',
              }}
            >
              {opacityPct}%
            </div>
          </div>

          {/* Animated Slider Bar */}
          <div style={{ position: 'relative', height: 26, borderRadius: 999, background: '#1E293B', marginBottom: 26, border: '1.5px solid #334155' }}>
            <div
              style={{
                width: `${opacityPct}%`,
                height: '100%',
                borderRadius: 999,
                background: locked70
                  ? 'linear-gradient(90deg, #38BDF8, #22C55E)'
                  : 'linear-gradient(90deg, #FBBF24, #EF4444)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: `${opacityPct}%`,
                transform: 'translate(-50%, -50%)',
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: '#FFFFFF',
                border: `5px solid ${locked70 ? '#22C55E' : '#FBBF24'}`,
                boxShadow: '0 8px 24px rgba(0,0,0,0.55)',
              }}
            />
          </div>

          {/* Scale labels */}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, fontWeight: 800 }}>
            <span style={{ color: '#94A3B8' }}>0% Original</span>
            <span style={{ color: '#4ADE80' }}>70% Punto Dulce Editorial ✓</span>
            <span style={{ color: '#F87171' }}>100% Excesivo ✕</span>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Editorial Close-Up to Full-Frame Inspection HUD (42.27s - 48.60s):
 * Zooms cleanly onto the natural retouched portrait ("de cerca") and pulls back ("de lejos").
 */
const EditorialZoomSlide: React.FC<{
  src: string;
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ src, localFrame, durFrames, fps }) => {
  const t = localFrame / Math.max(1, durFrames);
  // Start zoomed into the radiant natural right portrait, then smoothly pull back to full comparison
  const zoom = interpolate(t, [0, 0.45, 0.85, 1], [1.78, 1.65, 1.04, 1.0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const panX = interpolate(t, [0, 0.45, 0.85, 1], [-195, -180, 0, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const panY = interpolate(t, [0, 0.45, 0.85, 1], [110, 95, 0, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const isCloseUp = t < 0.55;
  const enter = spring({ frame: localFrame, fps, config: { damping: 16, stiffness: 170 } });

  return (
    <AbsoluteFill style={{ backgroundColor: '#091024', overflow: 'hidden' }}>
      <Img
        src={staticFile(src)}
        style={{
          position: 'absolute',
          inset: -60,
          width: 'calc(100% + 120px)',
          height: 'calc(100% + 120px)',
          objectFit: 'cover',
          filter: 'blur(34px) brightness(0.36)',
        }}
      />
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
          opacity: Math.min(1, enter * 1.5),
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            padding: '10px 26px',
            borderRadius: 999,
            background: 'rgba(10, 18, 38, 0.92)',
            border: '2px solid #22C55E',
            boxShadow: '0 0 24px rgba(34,197,94,0.4)',
            fontFamily: "'Inter', system-ui, sans-serif",
            fontSize: 22,
            fontWeight: 900,
            color: '#FFFFFF',
          }}
        >
          <span style={{ color: '#4ADE80' }}>{isCloseUp ? '🔍 ZOOM 100% DE CERCA' : '👁️ VISTA COMPLETA DE LEJOS'}</span>
          <span style={{ color: 'rgba(255,255,255,0.35)' }}>|</span>
          <span>{isCloseUp ? 'Poros Reales Intactos ✓' : 'Luminoso y 100% Humano ✓'}</span>
        </div>

        <div
          style={{
            width: 906,
            height: 1208,
            borderRadius: 34,
            overflow: 'hidden',
            border: '3.5px solid #22C55E',
            boxShadow: '0 28px 70px rgba(0,0,0,0.72), 0 0 36px rgba(34,197,94,0.35)',
            backgroundColor: '#0B1324',
          }}
        >
          <Img
            src={staticFile(src)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const PixarRetoqueMasterReel: React.FC<PixarRetoqueMasterProps> = ({
  audioSrc,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;

  const activeBeat =
    [...BEATS].reverse().find((b) => currentSec >= b.startSec) ?? BEATS[0]!;
  const showBrandEndCard = currentSec >= 51.15;

  return (
    <AbsoluteFill style={{ backgroundColor: '#091024' }}>
      {BEATS.map((beat, idx) => {
        const fromFrame = Math.round(beat.startSec * fps);
        const durFrames = Math.max(1, Math.round(beat.durationSec * fps));
        const localFrame = Math.max(0, Math.min(durFrames, frame - fromFrame));

        const scale = interpolate(localFrame, [0, durFrames], [beat.zoomFrom, beat.zoomTo], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });

        const fadeIn =
          idx === 0
            ? 1
            : interpolate(localFrame, [0, 7], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });

        const flashAlpha =
          beat.shutterFlash && localFrame <= 8
            ? interpolate(localFrame, [0, 2, 8], [0, 0.65, 0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              })
            : 0;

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
              ) : beat.mediaType === 'ps-frequency-texture' ? (
                <PhotoshopFrequencyMotionSlide
                  mode="texture"
                  bgSrc={beat.src}
                  localFrame={localFrame}
                  durFrames={durFrames}
                  fps={fps}
                />
              ) : beat.mediaType === 'ps-frequency-color' ? (
                <PhotoshopFrequencyMotionSlide
                  mode="color"
                  bgSrc={beat.src}
                  localFrame={localFrame}
                  durFrames={durFrames}
                  fps={fps}
                />
              ) : beat.mediaType === 'ps-opacity-slider' ? (
                <OpacitySliderMotionSlide
                  bgSrc={beat.src}
                  localFrame={localFrame}
                  durFrames={durFrames}
                  fps={fps}
                />
              ) : beat.mediaType === 'editorial-zoom' ? (
                <EditorialZoomSlide
                  src={beat.src}
                  localFrame={localFrame}
                  durFrames={durFrames}
                  fps={fps}
                />
              ) : (
                <OffthreadVideo
                  src={staticFile(beat.src)}
                  muted
                  startFrom={Math.round((beat.trimStartSec ?? 0) * fps)}
                  playbackRate={beat.playbackRate ?? 1}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: `scale(${scale})`,
                    filter: 'contrast(1.04) saturate(1.06)',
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

      {/* Intro Pill only on Beat 1 (zero overlap on infographics or outro faces) */}
      {activeBeat.pillText && (
        <div
          style={{
            position: 'absolute',
            bottom: 330,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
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
              border: `2px solid ${activeBeat.pillText.color}`,
              boxShadow: '0 14px 36px rgba(0,0,0,0.48)',
            }}
          >
            <span style={{ fontSize: 22, fontWeight: 900, color: activeBeat.pillText.color, letterSpacing: '0.1em' }}>
              {activeBeat.pillText.tag}
            </span>
            <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: 22 }}>|</span>
            <span style={{ fontSize: 24, fontWeight: 800, color: '#FFFFFF' }}>
              {activeBeat.pillText.label}
            </span>
          </div>
        </div>
      )}

      {/* Top Kinetic Subtitles & Bottom Brand Pill / Clean Outro Card */}
      <KineticCaptions3D
        frame={frame}
        fps={fps}
        captions={CAPTIONS}
        accentColor="#FF6B4A"
        secondaryAccent="#38BDF8"
        showBrandEndCard={showBrandEndCard}
        brandName="FotoAprendizaje"
        brandHandle="@fotoaprendizaje"
        brandTagline="Retoque natural · Resalta tu mejor versión"
      />

      {/* Mastered Local Organic Cloned Voice + Ducked Music + UI Clicks (US$0) */}
      <Audio src={staticFile(audioSrc)} />
    </AbsoluteFill>
  );
};

export const PIXAR_RETOQUE_MASTER_DURATION_FRAMES = Math.round(
  TOTAL_DURATION_SEC * 30,
);

import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { KineticCaptions3D } from '../three/components/KineticCaptions3D';
import type { CaptionChunk3D } from '../../core/schemas/scene3d.schema';

export type RetoquePiel3DOriginalProps = {
  audioSrc: string;
};

const TOTAL_DURATION_SEC = 52.2;

/**
 * Exact captions synced to Johnny's emailed `Voz retoque.mp3` (50.76s + 0.20s lead-in).
 */
const CAPTIONS: CaptionChunk3D[] = [
  {
    startSec: 0.15,
    endSec: 3.55,
    text: '¿Tus retratos en Photoshop terminan pareciendo de plástico?',
    highlightWords: ['Photoshop', 'plástico'],
  },
  {
    startSec: 3.8,
    endSec: 8.75,
    text: 'Entonces tienes que dominar el retoque natural de piel sin borrar un solo poro.',
    highlightWords: ['retoque', 'natural', 'poro'],
  },
  {
    startSec: 9.05,
    endSec: 12.4,
    text: 'El secreto profesional está en la separación de frecuencias.',
    highlightWords: ['separación', 'frecuencias'],
  },
  {
    startSec: 12.5,
    endSec: 15.75,
    text: 'Dividimos la imagen en dos capas independientes.',
    highlightWords: ['dos', 'capas'],
  },
  {
    startSec: 15.95,
    endSec: 19.6,
    text: 'En la capa superior trabajamos únicamente la textura real,',
    highlightWords: ['capa', 'superior', 'textura'],
  },
  {
    startSec: 19.65,
    endSec: 23.0,
    text: 'limpiando imperfecciones puntuales sin tocar el color.',
    highlightWords: ['imperfecciones', 'color'],
  },
  {
    startSec: 23.3,
    endSec: 27.2,
    text: 'En la capa inferior suavizamos las rojeces, ojeras',
    highlightWords: ['capa', 'inferior', 'rojeces'],
  },
  {
    startSec: 27.25,
    endSec: 30.35,
    text: 'y transiciones de luz sin perder ni un detalle de la piel.',
    highlightWords: ['luz', 'detalle', 'piel'],
  },
  {
    startSec: 30.7,
    endSec: 33.55,
    text: 'Y aquí va el truco editorial que marca la diferencia.',
    highlightWords: ['truco', 'editorial', 'diferencia'],
  },
  {
    startSec: 33.7,
    endSec: 38.75,
    text: 'Al terminar, baja la opacidad de todo tu grupo de retoque al 70%.',
    highlightWords: ['opacidad', '70%'],
  },
  {
    startSec: 38.85,
    endSec: 43.35,
    text: 'Así el rostro se ve limpio, luminoso y 100% humano,',
    highlightWords: ['limpio', 'luminoso', '100%', 'humano'],
  },
  {
    startSec: 43.4,
    endSec: 45.6,
    text: 'tanto de cerca como de lejos.',
    highlightWords: ['cerca', 'lejos'],
  },
  {
    startSec: 45.85,
    endSec: 51.6,
    text: 'Retocar bien no es transformar a la persona, es resaltar su mejor versión.',
    highlightWords: ['resaltar', 'mejor', 'versión'],
  },
];

/**
 * Floating volumetric golden dust motes & cinema bokeh drifting smoothly across the 3D viewport.
 */
const CinemaAtmosphereLayer: React.FC<{ frame: number; fps: number }> = ({
  frame,
  fps,
}) => {
  const t = frame / fps;
  const particles = [
    { x: 14, y: 22, r: 5, speed: 0.35, phase: 0.2 },
    { x: 82, y: 18, r: 7, speed: 0.28, phase: 1.1 },
    { x: 28, y: 68, r: 6, speed: 0.31, phase: 2.0 },
    { x: 74, y: 74, r: 9, speed: 0.24, phase: 2.9 },
    { x: 52, y: 42, r: 4, speed: 0.42, phase: 0.8 },
    { x: 89, y: 54, r: 5, speed: 0.33, phase: 3.7 },
    { x: 18, y: 46, r: 8, speed: 0.22, phase: 4.4 },
    { x: 64, y: 86, r: 6, speed: 0.29, phase: 5.1 },
  ];

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Soft top & bottom cinematic gradient scrim for crystal-clear caption legibility */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(6,10,20,0.68) 0%, rgba(6,10,20,0.08) 20%, rgba(6,10,20,0.0) 72%, rgba(6,10,20,0.72) 100%)',
        }}
      />
      {particles.map((p, idx) => {
        const dx = Math.sin(t * p.speed + p.phase) * 28;
        const dy = ((t * (16 + idx * 3) + p.phase * 40) % 240) - 120;
        const alpha = 0.25 + 0.35 * Math.sin(t * 1.4 + p.phase);
        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: p.r * 2,
              height: p.r * 2,
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(255,226,168,0.95) 0%, rgba(255,176,92,0.35) 55%, rgba(255,176,92,0) 100%)',
              transform: `translate(${dx}px, ${-dy}px)`,
              opacity: alpha,
              filter: 'blur(1px)',
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/**
 * Minimal Apple/Cinema translucent glass badge (zero bulky card frames).
 */
const CinemaGlassBadge: React.FC<{
  dotColor: string;
  tag: string;
  label: string;
  opacity?: number;
  bottom?: number;
}> = ({ dotColor, tag, label, opacity = 1, bottom = 325 }) => (
  <div
    style={{
      position: 'absolute',
      bottom,
      left: 0,
      right: 0,
      display: 'flex',
      justifyContent: 'center',
      opacity,
      pointerEvents: 'none',
      fontFamily: "'Inter', system-ui, sans-serif",
    }}
  >
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 14,
        padding: '13px 28px',
        borderRadius: 999,
        background: 'rgba(10, 14, 24, 0.72)',
        backdropFilter: 'blur(16px)',
        border: `1.5px solid ${dotColor}CC`,
        boxShadow: `0 14px 40px rgba(0,0,0,0.48), 0 0 24px ${dotColor}33`,
      }}
    >
      <span
        style={{
          width: 11,
          height: 11,
          borderRadius: '50%',
          background: dotColor,
          boxShadow: `0 0 12px ${dotColor}`,
        }}
      />
      <span style={{ fontSize: 21, fontWeight: 900, color: dotColor, letterSpacing: '0.1em' }}>
        {tag}
      </span>
      <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: 21 }}>|</span>
      <span style={{ fontSize: 23, fontWeight: 700, color: '#FFFFFF' }}>{label}</span>
    </div>
  </div>
);

/**
 * SCENE 1 (0.00s - 3.70s): Full-bleed 3D waxy plastic skin hook with diagnostic scanline.
 */
const Scene1PlasticHook: React.FC<{ localFrame: number; durFrames: number }> = ({
  localFrame,
  durFrames,
}) => {
  const scale = interpolate(localFrame, [0, durFrames], [1.02, 1.13], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });
  const scanY = interpolate(localFrame, [10, durFrames - 8], [26, 68], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#090D16' }}>
      <Img
        src={staticFile('projects/reel-retoque-3d-v2/hero-plastic.jpg')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${scale})`,
          filter: 'saturate(0.84) contrast(1.03) hue-rotate(-4deg)',
        }}
      />
      {/* Subtle sterile cold warning tint */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(239,68,68,0.0) 25%, rgba(127,29,29,0.22) 100%)',
        }}
      />
      {/* Horizontal diagnostic red scan beam sweeping across plastic face */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: `${scanY}%`,
          height: 4,
          background:
            'linear-gradient(90deg, rgba(239,68,68,0) 0%, rgba(248,113,113,0.95) 50%, rgba(239,68,68,0) 100%)',
          boxShadow: '0 0 28px rgba(239,68,68,0.85)',
        }}
      />
      <CinemaGlassBadge
        dotColor="#EF4444"
        tag="PIEL PLÁSTICA ✕"
        label="Textura y poros borrados"
      />
    </AbsoluteFill>
  );
};

/**
 * SCENE 2 (3.70s - 9.05s): Full-bleed pixel-aligned 3D Before/After Laser Wipe!
 */
const Scene2BeforeAfterWipe: React.FC<{
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ localFrame, durFrames, fps }) => {
  const scale = interpolate(localFrame, [0, durFrames], [1.1, 1.03], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  // Sweep smoothly from left (8%) to right (92%) and settle full-natural!
  const wipePct = interpolate(localFrame, [10, durFrames - 28], [6, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const enter = spring({ frame: localFrame, fps, config: { damping: 16, stiffness: 180 } });

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#090D16' }}>
      {/* Underneath: Over-smoothed plastic version */}
      <Img
        src={staticFile('projects/reel-retoque-3d-v2/hero-plastic.jpg')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${scale})`,
          filter: 'saturate(0.86)',
        }}
      />

      {/* Top revealed via animated wipe: Radiant natural 3D skin with real pores & freckles! */}
      <AbsoluteFill
        style={{
          clipPath: `inset(0 ${Math.max(0, 100 - wipePct)}% 0 0)`,
        }}
      >
        <Img
          src={staticFile('projects/reel-retoque-3d-v2/hero-natural.jpg')}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: `scale(${scale})`,
            filter: 'contrast(1.04) saturate(1.08)',
          }}
        />
      </AbsoluteFill>

      {/* Luminous Golden-Coral 3D Glass Wipe Line */}
      {wipePct < 99.2 && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${wipePct}%`,
            width: 5,
            transform: 'translateX(-50%)',
            background:
              'linear-gradient(180deg, rgba(251,191,36,0.2) 0%, #FFFFFF 35%, #FF6B4A 65%, rgba(251,191,36,0.2) 100%)',
            boxShadow: '0 0 36px #FF6B4A, 0 0 16px #FFFFFF',
          }}
        />
      )}

      <CinemaGlassBadge
        dotColor="#22C55E"
        tag="PIEL REAL ✓"
        label="Luminosa · Poros intactos"
        opacity={Math.min(1, enter * 1.4)}
      />
    </AbsoluteFill>
  );
};

/**
 * SCENE 3 (9.05s - 15.95s): TRUE 3D Spatial Perspective Frequency Separation!
 * Uses real GPU 3D transforms (`perspective` + `rotateY` + `rotateX` + `translateZ`)
 * splitting the ACTUAL 3D portrait into floating High-Frequency Texture & Low-Frequency Color glass slabs!
 */
const Scene3FrequencySplit3D: React.FC<{
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ localFrame, durFrames, fps }) => {
  const t = localFrame / fps;
  const enter = spring({ frame: localFrame, fps, config: { damping: 16, stiffness: 150 } });

  // Unified portrait orbits into 3D isometric angle, then splits apart along Z-axis at t=3.2s ("dividimos en dos capas")
  const splitProgress = interpolate(t, [2.8, 4.6], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  const orbitY = interpolate(localFrame, [0, durFrames], [-14, -34], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const orbitX = interpolate(localFrame, [0, durFrames], [8, 18], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Dramatic 3D separation along Z and Y axes so both actual portrait slabs float clearly in 3D space!
  const topZ = interpolate(splitProgress, [0, 1], [6, 155]);
  const topY = interpolate(splitProgress, [0, 1], [0, -145]);
  const botZ = interpolate(splitProgress, [0, 1], [-6, -155]);
  const botY = interpolate(splitProgress, [0, 1], [0, 155]);

  return (
    <AbsoluteFill style={{ backgroundColor: '#060A14', overflow: 'hidden' }}>
      {/* Warm volumetric dark studio radial glow */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(255, 130, 74, 0.22) 0%, rgba(56, 189, 248, 0.12) 40%, rgba(6, 10, 20, 1) 82%)',
        }}
      />

      {/* True 3D Stage Container */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          perspective: 1400,
          opacity: Math.min(1, enter * 1.4),
        }}
      >
        <div
          style={{
            position: 'relative',
            width: 560,
            height: 860,
            transformStyle: 'preserve-3d',
            transform: `rotateX(${orbitX}deg) rotateY(${orbitY}deg) scale(${0.86 + enter * 0.1})`,
          }}
        >
          {/* BACK / BOTTOM 3D GLASS SLAB: REAL Low-Frequency Color & Light Plate */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 36,
              overflow: 'hidden',
              border: '3px solid rgba(56, 189, 248, 0.9)',
              boxShadow:
                '0 38px 90px rgba(0,0,0,0.75), 0 0 42px rgba(56, 189, 248, 0.45)',
              transform: `translateY(${botY}px) translateZ(${botZ}px)`,
              backgroundColor: '#0B1324',
            }}
          >
            <Img
              src={staticFile('projects/reel-retoque-3d-v2/layer-low-freq.jpg')}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                opacity: interpolate(splitProgress, [0, 0.25], [0.4, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                }),
              }}
            />
            {/* Sleek embedded floating glass tag on the 3D slab */}
            <div
              style={{
                position: 'absolute',
                bottom: 24,
                left: 24,
                right: 24,
                padding: '14px 20px',
                borderRadius: 18,
                background: 'rgba(8, 16, 32, 0.84)',
                border: '1.5px solid #38BDF8',
                fontFamily: "'Inter', system-ui, sans-serif",
                opacity: splitProgress,
              }}
            >
              <div style={{ fontSize: 20, fontWeight: 900, color: '#38BDF8', letterSpacing: '0.08em' }}>
                CAPA 2 · BAJA FRECUENCIA
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#FFFFFF', marginTop: 2 }}>
                Color, luz y tono de piel
              </div>
            </div>
          </div>

          {/* FRONT / TOP 3D GLASS SLAB: Unified Hero transitioning smoothly into REAL High-Frequency Texture Plate! */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 36,
              overflow: 'hidden',
              border: `3px solid ${splitProgress > 0.2 ? 'rgba(255, 107, 74, 0.95)' : 'rgba(251, 191, 36, 0.9)'}`,
              boxShadow:
                '0 38px 90px rgba(0,0,0,0.72), 0 0 46px rgba(255, 107, 74, 0.45)',
              transform: `translateY(${topY}px) translateZ(${topZ}px)`,
              backgroundColor: '#1E293B',
            }}
          >
            {/* Full hero portrait dissolves cleanly into the real monochrome high-pass texture plate as slabs split! */}
            <Img
              src={staticFile('projects/reel-retoque-3d-v2/layer-high-freq.jpg')}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
            <Img
              src={staticFile('projects/reel-retoque-3d-v2/hero-natural.jpg')}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                opacity: 1 - splitProgress * 0.92,
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 24,
                left: 24,
                right: 24,
                padding: '14px 20px',
                borderRadius: 18,
                background: 'rgba(18, 12, 16, 0.84)',
                border: '1.5px solid #FF6B4A',
                fontFamily: "'Inter', system-ui, sans-serif",
                opacity: splitProgress,
              }}
            >
              <div style={{ fontSize: 20, fontWeight: 900, color: '#FF6B4A', letterSpacing: '0.08em' }}>
                CAPA 1 · ALTA FRECUENCIA
              </div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#FFFFFF', marginTop: 2 }}>
                Poros y textura real 100% aislados
              </div>
            </div>
          </div>
        </div>
      </div>

      <CinemaGlassBadge
        dotColor={splitProgress > 0.35 ? '#38BDF8' : '#FBBF24'}
        tag="SEPARACIÓN DE FRECUENCIAS"
        label={splitProgress > 0.35 ? '2 Capas 3D Independientes' : 'Método Editorial Pro'}
      />
    </AbsoluteFill>
  );
};

/**
 * SCENE 4 (15.95s - 23.25s): Full-bleed 3D Macro Stylus healing high-frequency texture plate!
 */
const Scene4TextureMacro: React.FC<{
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ localFrame, durFrames, fps }) => {
  const t = localFrame / fps;
  const scale = interpolate(localFrame, [0, durFrames], [1.02, 1.12], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const panX = interpolate(localFrame, [0, durFrames], [-14, 14], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rippleScale = 0.6 + ((t * 0.85) % 1) * 1.4;
  const rippleAlpha = Math.max(0, 1 - ((t * 0.85) % 1));

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#090D16' }}>
      <Img
        src={staticFile('projects/reel-retoque-3d-v2/texture-macro.jpg')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `translateX(${panX}px) scale(${scale})`,
          filter: 'contrast(1.06) saturate(1.08)',
        }}
      />
      {/* Luminous golden healing pulse right at the stylus contact point */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '57%',
          width: 140,
          height: 140,
          borderRadius: '50%',
          border: '3px solid rgba(251, 191, 36, 0.9)',
          boxShadow: '0 0 36px rgba(251, 191, 36, 0.75)',
          transform: `translate(-50%, -50%) scale(${rippleScale})`,
          opacity: rippleAlpha * 0.75,
        }}
      />
      <CinemaGlassBadge
        dotColor="#FF6B4A"
        tag="CAPA SUPERIOR · TEXTURA"
        label="Limpieza puntual sin tocar color"
      />
    </AbsoluteFill>
  );
};

/**
 * SCENE 5 (23.25s - 30.65s): Full-bleed 3D Glowing Airbrush smoothing color & light waves!
 */
const Scene5ColorLight: React.FC<{
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ localFrame, durFrames, fps }) => {
  const t = localFrame / fps;
  const scale = interpolate(localFrame, [0, durFrames], [1.1, 1.02], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const panY = interpolate(localFrame, [0, durFrames], [16, -12], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const warmGlow = 0.2 + 0.14 * Math.sin(t * 2.2);

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#090D16' }}>
      <Img
        src={staticFile('projects/reel-retoque-3d-v2/color-light.jpg')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `translateY(${panY}px) scale(${scale})`,
          filter: 'contrast(1.06) saturate(1.1)',
        }}
      />
      {/* Breathing golden studio light bloom */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 58% 54%, rgba(251,191,36,${warmGlow}) 0%, rgba(56,189,248,0.06) 45%, rgba(0,0,0,0) 75%)`,
          mixBlendMode: 'screen',
        }}
      />
      <CinemaGlassBadge
        dotColor="#38BDF8"
        tag="CAPA INFERIOR · COLOR"
        label="Suaviza luz y rojeces sin borrar poros"
      />
    </AbsoluteFill>
  );
};

/**
 * SCENE 6 (30.65s - 38.80s): REAL LIVE FULL-BLEED 3D OPACITY BLEND (100% -> 70%)!
 * The viewer literally watches natural pores & warmth come back alive on the 3D portrait
 * as the floating glass opacity slider glides from 100% down to 70%!
 */
const Scene6LiveOpacity70: React.FC<{
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ localFrame, durFrames, fps }) => {
  const t = localFrame / fps;
  const scale = interpolate(localFrame, [0, durFrames], [1.03, 1.09], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Hold near 100% during "truco editorial", then glide smoothly to 70% during "baja la opacidad al 70%"
  const sliderPct = Math.round(
    interpolate(t, [2.6, 6.2], [100, 70], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.inOut(Easing.cubic),
    }),
  );
  // Visual blend: at 100% plastic dominates (0.95); at 70% real pores & freckles shine clearly (0.22 plastic residue)
  const plasticAlpha = interpolate(sliderPct, [70, 100], [0.18, 0.96], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const locked70 = sliderPct <= 72;

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#090D16' }}>
      {/* Base: Radiant natural 3D skin with real pores */}
      <Img
        src={staticFile('projects/reel-retoque-3d-v2/hero-natural.jpg')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${scale})`,
        }}
      />
      {/* Live fading top over-retouched plastic layer */}
      <Img
        src={staticFile('projects/reel-retoque-3d-v2/hero-plastic.jpg')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${scale})`,
          opacity: plasticAlpha,
        }}
      />

      {/* Sleek Translucent Floating Glass Opacity Slider HUD at bottom (never covers face!) */}
      <div
        style={{
          position: 'absolute',
          bottom: 315,
          left: 68,
          right: 68,
          padding: '22px 30px',
          borderRadius: 28,
          background: 'rgba(10, 14, 24, 0.78)',
          backdropFilter: 'blur(18px)',
          border: `2px solid ${locked70 ? '#22C55E' : '#FBBF24'}`,
          boxShadow: `0 20px 50px rgba(0,0,0,0.55), 0 0 30px ${locked70 ? '#22C55E44' : '#FBBF2433'}`,
          fontFamily: "'Inter', system-ui, sans-serif",
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <span style={{ fontSize: 21, fontWeight: 900, color: locked70 ? '#4ADE80' : '#FBBF24', letterSpacing: '0.09em' }}>
            {locked70 ? 'OPACIDAD EDITORIAL · NATURAL ✓' : 'OPACIDAD DEL GRUPO DE RETOQUE'}
          </span>
          <span style={{ fontSize: 38, fontWeight: 900, color: '#FFFFFF', lineHeight: 1 }}>
            {sliderPct}%
          </span>
        </div>
        <div style={{ position: 'relative', height: 14, borderRadius: 999, background: 'rgba(255,255,255,0.16)' }}>
          <div
            style={{
              width: `${sliderPct}%`,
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
              left: `${sliderPct}%`,
              transform: 'translate(-50%, -50%)',
              width: 30,
              height: 30,
              borderRadius: '50%',
              background: '#FFFFFF',
              border: `4px solid ${locked70 ? '#22C55E' : '#FBBF24'}`,
              boxShadow: '0 4px 16px rgba(0,0,0,0.55)',
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * SCENE 7 (38.80s - 45.85s): Cinematic 3D Macro Close-Up ("de cerca") -> Full Pull-Back ("de lejos")!
 */
const Scene7CloseToFar: React.FC<{
  localFrame: number;
  durFrames: number;
  fps: number;
}> = ({ localFrame, durFrames, fps }) => {
  const t = localFrame / durFrames;
  const zoom = interpolate(t, [0, 0.55, 0.92, 1], [1.62, 1.5, 1.03, 1.0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const panY = interpolate(t, [0, 0.55, 0.92, 1], [95, 78, 0, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const isClose = t < 0.62;
  const enter = spring({ frame: localFrame, fps, config: { damping: 16, stiffness: 170 } });

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#090D16' }}>
      <Img
        src={staticFile('projects/reel-retoque-3d-v2/hero-natural.jpg')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `translateY(${panY}px) scale(${zoom})`,
          filter: 'contrast(1.05) saturate(1.08)',
        }}
      />
      <CinemaGlassBadge
        dotColor="#22C55E"
        tag={isClose ? 'DE CERCA · 100% REAL' : 'DE LEJOS · LUZ EDITORIAL'}
        label={isClose ? 'Poros y textura intactos ✓' : 'Limpio, luminoso y humano ✓'}
        opacity={Math.min(1, enter * 1.4)}
      />
    </AbsoluteFill>
  );
};

/**
 * SCENE 8 (45.85s - 52.20s): Warm Sunlit 3D Studio Artist Finale + FotoAprendizaje Outro!
 */
const Scene8StudioFinale: React.FC<{ localFrame: number; durFrames: number }> = ({
  localFrame,
  durFrames,
}) => {
  const scale = interpolate(localFrame, [0, durFrames], [1.0, 1.07], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const panY = interpolate(localFrame, [0, durFrames], [10, -14], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#090D16' }}>
      <Img
        src={staticFile('projects/reel-retoque-3d-v2/finale-artist.jpg')}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `translateY(${panY}px) scale(${scale})`,
          filter: 'contrast(1.04) saturate(1.07)',
        }}
      />
    </AbsoluteFill>
  );
};

export const RetoquePiel3DOriginalReel: React.FC<RetoquePiel3DOriginalProps> = ({
  audioSrc,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;

  const scenes = [
    { id: 's1', start: 0.0, dur: 3.7, render: (lf: number, df: number) => <Scene1PlasticHook localFrame={lf} durFrames={df} /> },
    { id: 's2', start: 3.7, dur: 5.35, render: (lf: number, df: number) => <Scene2BeforeAfterWipe localFrame={lf} durFrames={df} fps={fps} /> },
    { id: 's3', start: 9.05, dur: 6.9, render: (lf: number, df: number) => <Scene3FrequencySplit3D localFrame={lf} durFrames={df} fps={fps} /> },
    { id: 's4', start: 15.95, dur: 7.3, render: (lf: number, df: number) => <Scene4TextureMacro localFrame={lf} durFrames={df} fps={fps} /> },
    { id: 's5', start: 23.25, dur: 7.4, render: (lf: number, df: number) => <Scene5ColorLight localFrame={lf} durFrames={df} fps={fps} /> },
    { id: 's6', start: 30.65, dur: 8.15, render: (lf: number, df: number) => <Scene6LiveOpacity70 localFrame={lf} durFrames={df} fps={fps} /> },
    { id: 's7', start: 38.8, dur: 7.05, render: (lf: number, df: number) => <Scene7CloseToFar localFrame={lf} durFrames={df} fps={fps} /> },
    { id: 's8', start: 45.85, dur: 6.35, render: (lf: number, df: number) => <Scene8StudioFinale localFrame={lf} durFrames={df} /> },
  ];

  const showBrandEndCard = currentSec >= 45.85;

  return (
    <AbsoluteFill style={{ backgroundColor: '#060A14' }}>
      {scenes.map((sc, idx) => {
        const fromFrame = Math.round(sc.start * fps);
        const durFrames = Math.max(1, Math.round(sc.dur * fps));
        const localFrame = Math.max(0, Math.min(durFrames, frame - fromFrame));
        const fadeIn =
          idx === 0
            ? 1
            : interpolate(localFrame, [0, 8], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
        return (
          <Sequence key={sc.id} from={fromFrame} durationInFrames={durFrames}>
            <AbsoluteFill style={{ opacity: fadeIn }}>
              {sc.render(localFrame, durFrames)}
            </AbsoluteFill>
          </Sequence>
        );
      })}

      {/* Volumetric golden dust motes & cinematic legibility gradient */}
      <CinemaAtmosphereLayer frame={frame} fps={fps} />

      {/* Crisp Top Kinetic Subtitles & Clean Bottom Brand Pill / Outro */}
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

      {/* Johnny's emailed Voz retoque.mp3 + ducked music + whoosh transitions */}
      <Audio src={staticFile(audioSrc)} />
    </AbsoluteFill>
  );
};

export const RETOQUE_PIEL_3D_ORIGINAL_DURATION_FRAMES = Math.round(
  TOTAL_DURATION_SEC * 30,
);

import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type {
  HybridOverlayCard,
  HybridPixarProjectSpec,
  OpticalHudMode,
  VeoClipSegment,
} from '../../core/schemas/hybrid-veo.schema';
import { KineticCaptions3D } from '../three/components/KineticCaptions3D';

export type HybridPixarReelProps = {
  spec: HybridPixarProjectSpec;
};

/**
 * Animated Optical Camera HUD Widget:
 * Shows live glowing Exposure Triangle telemetry (f/1.8 · 1/1000s · ISO 400)
 * plus a real 8-blade rotating aperture iris & exposure meter needle without obscuring the face.
 */
const OpticalCameraHud: React.FC<{
  mode: OpticalHudMode;
  frame: number;
  fps: number;
}> = ({ mode, frame, fps }) => {
  if (mode === 'none') return null;
  const t = frame / fps;

  const apertureOpen =
    mode === 'aperture'
      ? 0.55 + 0.4 * Math.sin(t * 3.5)
      : mode === 'overview'
        ? 0.72 + 0.12 * Math.sin(t * 2.2)
        : 0.78;

  const meterShift =
    mode === 'aperture'
      ? Math.sin(t * 3.2) * 32
      : mode === 'shutter'
        ? Math.cos(t * 5.0) * 38
        : mode === 'iso'
          ? Math.sin(t * 2.8) * 28
          : Math.sin(t * 1.8) * 16;

  const blades = Array.from({ length: 8 }, (_, i) => i);

  const pills: Array<{
    key: 'aperture' | 'shutter' | 'iso';
    label: string;
    value: string;
    color: string;
  }> = [
    { key: 'aperture', label: 'APERTURA', value: 'f/1.8', color: '#FF6B4A' },
    { key: 'shutter', label: 'VELOCIDAD', value: '1/1000s', color: '#38BDF8' },
    { key: 'iso', label: 'ISO', value: '400', color: '#FBBF24' },
  ];

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Subtle Viewfinder Corner Brackets */}
      <div
        style={{
          position: 'absolute',
          top: 56,
          left: 44,
          right: 44,
          bottom: 165,
          opacity: 0.42,
        }}
      >
        <div style={{ position: 'absolute', top: 0, left: 0, width: 42, height: 42, borderTop: '3px solid #FFFFFF', borderLeft: '3px solid #FFFFFF', borderTopLeftRadius: 8 }} />
        <div style={{ position: 'absolute', top: 0, right: 0, width: 42, height: 42, borderTop: '3px solid #FFFFFF', borderRight: '3px solid #FFFFFF', borderTopRightRadius: 8 }} />
        <div style={{ position: 'absolute', bottom: 0, left: 0, width: 42, height: 42, borderBottom: '3px solid #FFFFFF', borderLeft: '3px solid #FFFFFF', borderBottomLeftRadius: 8 }} />
        <div style={{ position: 'absolute', bottom: 0, right: 0, width: 42, height: 42, borderBottom: '3px solid #FFFFFF', borderRight: '3px solid #FFFFFF', borderBottomRightRadius: 8 }} />
      </div>

      {/* Live 8-Blade Optical Aperture Iris Badge (top-right corner, clear of captions & face) */}
      {(mode === 'aperture' || mode === 'overview' || mode === 'shutter' || mode === 'iso') && (
        <div
          style={{
            position: 'absolute',
            top: 295,
            right: 48,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            padding: '14px 16px',
            borderRadius: 22,
            background: 'rgba(10, 18, 38, 0.78)',
            border: '1.5px solid rgba(56, 189, 248, 0.55)',
            boxShadow: '0 12px 30px rgba(0,0,0,0.45)',
          }}
        >
          <svg width="78" height="78" viewBox="-50 -50 100 100">
            <circle cx="0" cy="0" r="44" fill="#0B1324" stroke="#38BDF8" strokeWidth="3" />
            {blades.map((idx) => {
              const angleDeg = (idx / 8) * 360 + (1 - apertureOpen) * 28;
              const offset = 13 + apertureOpen * 17;
              return (
                <g key={idx} transform={`rotate(${angleDeg}) translate(${offset}, 0)`}>
                  <rect
                    x="-10"
                    y="-16"
                    width="22"
                    height="32"
                    rx="4"
                    fill={mode === 'aperture' ? '#FF6B4A' : '#334155'}
                    stroke="#E2E8F0"
                    strokeWidth="1.2"
                    opacity="0.92"
                  />
                </g>
              );
            })}
            <circle
              cx="0"
              cy="0"
              r={10 + apertureOpen * 12}
              fill="none"
              stroke="#FBBF24"
              strokeWidth="2.2"
              opacity="0.9"
            />
          </svg>
          <span
            style={{
              fontFamily: "'Inter', system-ui, sans-serif",
              fontSize: 17,
              fontWeight: 800,
              color: '#F8FAFC',
              letterSpacing: '0.06em',
            }}
          >
            {mode === 'aperture' ? 'f/1.8' : mode === 'shutter' ? '1/1000s' : mode === 'iso' ? 'ISO 400' : 'EV 0.0'}
          </span>
        </div>
      )}

      {/* Compact Live Exposure Bar (above lower glass card) */}
      {mode !== 'cta' && (
        <div
          style={{
            position: 'absolute',
            bottom: 655,
            left: 60,
            right: 60,
            display: 'flex',
            justifyContent: 'center',
            gap: 14,
          }}
        >
          {pills.map((p) => {
            const active = mode === p.key || mode === 'overview';
            return (
              <div
                key={p.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 20px',
                  borderRadius: 999,
                  background: active
                    ? 'rgba(10, 18, 38, 0.88)'
                    : 'rgba(10, 18, 38, 0.56)',
                  border: `2px solid ${active ? p.color : 'rgba(148,163,184,0.3)'}`,
                  boxShadow: active ? `0 0 20px ${p.color}55` : 'none',
                  transform: mode === p.key ? 'scale(1.07)' : 'scale(0.96)',
                  opacity: active ? 1 : 0.65,
                  fontFamily: "'Inter', system-ui, sans-serif",
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: p.color,
                  }}
                />
                <span style={{ fontSize: 19, fontWeight: 700, color: '#CBD5E1' }}>
                  {p.label}
                </span>
                <span style={{ fontSize: 22, fontWeight: 900, color: '#FFFFFF' }}>
                  {p.value}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle Floating Golden Cinema Bokeh Particles (2.5D atmosphere) */}
      {[
        { x: 110, y: 420, size: 18, speed: 0.9, color: '#FDE68A' },
        { x: 960, y: 540, size: 14, speed: 1.2, color: '#7DD3FC' },
        { x: 160, y: 780, size: 22, speed: 0.7, color: '#FDBA74' },
        { x: 920, y: 860, size: 16, speed: 1.05, color: '#FDE68A' },
      ].map((orb, idx) => (
        <div
          key={idx}
          style={{
            position: 'absolute',
            left: orb.x + Math.sin(t * orb.speed + idx) * 18 + meterShift * 0.15,
            top: orb.y + Math.cos(t * orb.speed * 0.8 + idx) * 22,
            width: orb.size,
            height: orb.size,
            borderRadius: '50%',
            background: orb.color,
            opacity: 0.32 + 0.16 * Math.sin(t * 2 + idx),
            filter: 'blur(3px)',
          }}
        />
      ))}
    </AbsoluteFill>
  );
};

const GlassOverlayCard: React.FC<{
  card: HybridOverlayCard;
  frame: number;
  fps: number;
}> = ({ card, frame, fps }) => {
  const startFrame = Math.round(card.startSec * fps);
  const endFrame = Math.round(card.endSec * fps);
  if (frame < startFrame || frame > endFrame) return null;

  const enter = spring({
    frame: frame - startFrame,
    fps,
    config: { damping: 15, stiffness: 190, mass: 0.7 },
  });

  const fadeOut = interpolate(frame, [endFrame - 10, endFrame], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const opacity = Math.min(1, enter * 1.4) * fadeOut;

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 405,
        left: 60,
        right: 60,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        opacity,
        transform: `translateY(${(1 - enter) * 28}px) scale(${0.94 + enter * 0.06})`,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 920,
          padding: '24px 32px',
          borderRadius: 28,
          background:
            'linear-gradient(135deg, rgba(10, 18, 38, 0.88) 0%, rgba(15, 29, 58, 0.84) 100%)',
          border: `2.5px solid ${card.accentColor}`,
          boxShadow: `0 20px 50px rgba(0,0,0,0.55), 0 0 28px ${card.accentColor}44`,
          backdropFilter: 'blur(12px)',
          fontFamily: "'Inter', 'Montserrat', system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 10,
          }}
        >
          <span
            style={{
              fontSize: 21,
              fontWeight: 800,
              letterSpacing: '0.12em',
              color: card.accentColor,
              textTransform: 'uppercase',
            }}
          >
            {card.eyebrow}
          </span>
          {card.highlight && (
            <span
              style={{
                padding: '6px 16px',
                borderRadius: 999,
                background: `${card.accentColor}28`,
                border: `1.5px solid ${card.accentColor}`,
                color: '#FFFFFF',
                fontSize: 20,
                fontWeight: 800,
              }}
            >
              {card.highlight}
            </span>
          )}
        </div>

        <div
          style={{
            fontSize: 36,
            fontWeight: 900,
            color: '#FFFFFF',
            lineHeight: 1.15,
            marginBottom: card.bullets.length > 0 ? 12 : 0,
          }}
        >
          {card.title}
        </div>

        {card.bullets.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {card.bullets.map((b, i) => (
              <div
                key={i}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 16px',
                  borderRadius: 14,
                  background: 'rgba(255,255,255,0.09)',
                  color: '#E2E8F0',
                  fontSize: 23,
                  fontWeight: 600,
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: card.accentColor,
                  }}
                />
                {b}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

function resolveActiveClip(clips: VeoClipSegment[], currentSec: number): VeoClipSegment {
  for (let i = clips.length - 1; i >= 0; i--) {
    const c = clips[i];
    if (c && currentSec >= c.startSec) return c;
  }
  return clips[0]!;
}

/**
 * Hybrid Pixar-Veo + FotoAprendizaje Motion AI composition.
 * Supports both muted Gemini/Veo MP4 clips and cohesive Pixar 3D scenes,
 * enhanced with animated optical camera HUD, 8-blade iris, shutter flashes,
 * floating glass cards, top kinetic subtitles, Johnny's V2 cloned voice, and ducked music.
 */
export const HybridPixarReel: React.FC<HybridPixarReelProps> = ({ spec }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;

  const activeClip = resolveActiveClip(spec.clips, currentSec);
  const endCardStart =
    spec.branding.endCardStartSec ??
    Math.max(0, spec.meta.totalDurationSec - 4.0);
  const showBrandEndCard = currentSec >= endCardStart;

  const audioSrc = spec.audio.masterAudioPath
    ? spec.audio.masterAudioPath.startsWith('http')
      ? spec.audio.masterAudioPath
      : staticFile(spec.audio.masterAudioPath.replace(/^public\//, ''))
    : null;

  return (
    <AbsoluteFill style={{ backgroundColor: '#091024' }}>
      {/* Visual Layer: Veo MP4 Clips or Cohesive Pixar 3D Scenes with Cinema Motion */}
      {spec.clips.map((clip, idx) => {
        const fromFrame = Math.round(clip.startSec * fps);
        const durFrames = Math.max(1, Math.round(clip.durationSec * fps));
        const localFrame = Math.max(0, Math.min(durFrames, frame - fromFrame));
        const tLocal = localFrame / fps;

        const scale =
          interpolate(localFrame, [0, durFrames], [clip.zoomFrom, clip.zoomTo], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }) +
          Math.sin(tLocal * 1.6) * 0.004;

        const tx =
          interpolate(localFrame, [0, durFrames], [clip.panXFrom, clip.panXTo], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }) +
          Math.sin(tLocal * 1.1) * 4;

        const ty =
          interpolate(localFrame, [0, durFrames], [clip.panYFrom, clip.panYTo], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }) +
          Math.cos(tLocal * 0.9) * 3;

        const fadeIn =
          idx === 0
            ? 1
            : interpolate(localFrame, [0, 8], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });

        const flashAlpha =
          clip.shutterFlashOnEnter && localFrame <= 8
            ? interpolate(localFrame, [0, 2, 8], [0.0, 0.72, 0.0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              })
            : 0;

        const mediaSrc = clip.src.startsWith('http')
          ? clip.src
          : staticFile(clip.src.replace(/^public\//, ''));

        return (
          <Sequence key={clip.id} from={fromFrame} durationInFrames={durFrames}>
            <AbsoluteFill style={{ opacity: fadeIn, overflow: 'hidden' }}>
              {clip.mediaType === 'image' ? (
                <Img
                  src={mediaSrc}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
                    filter: 'contrast(1.05) saturate(1.08)',
                  }}
                />
              ) : (
                <OffthreadVideo
                  src={mediaSrc}
                  muted={clip.muteVeoAudio}
                  startFrom={Math.round(clip.trimStartSec * fps)}
                  playbackRate={clip.playbackRate}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
                    filter: 'contrast(1.04) saturate(1.08)',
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

      {/* Animated Optical Camera Viewfinder HUD, 8-Blade Iris & Floating Bokeh */}
      <OpticalCameraHud mode={activeClip.hudMode} frame={frame} fps={fps} />

      {/* Floating Translucent Glass Educational Overlays */}
      {spec.overlays.map((card) => (
        <GlassOverlayCard key={card.id} card={card} frame={frame} fps={fps} />
      ))}

      {/* Top Kinetic Subtitles & Bottom Brand Pill */}
      <KineticCaptions3D
        frame={frame}
        fps={fps}
        captions={spec.captions}
        accentColor={spec.branding.accentColor}
        secondaryAccent={spec.branding.secondaryAccent}
        showBrandEndCard={showBrandEndCard}
        brandName={spec.branding.name}
        brandHandle={spec.branding.handle}
        brandTagline={spec.branding.tagline}
      />

      {/* Mastered Johnny V2 Cloned Voice + Ducked Studio Music */}
      {audioSrc && <Audio src={audioSrc} />}
    </AbsoluteFill>
  );
};

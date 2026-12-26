import React from 'react';
import {
  AbsoluteFill,
  Audio,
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
} from '../../core/schemas/hybrid-veo.schema';
import { KineticCaptions3D } from '../three/components/KineticCaptions3D';

export type HybridPixarReelProps = {
  spec: HybridPixarProjectSpec;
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
          padding: '26px 34px',
          borderRadius: 28,
          background:
            'linear-gradient(135deg, rgba(10, 18, 38, 0.86) 0%, rgba(15, 29, 58, 0.82) 100%)',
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
              fontSize: 22,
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
                fontSize: 21,
                fontWeight: 800,
              }}
            >
              {card.highlight}
            </span>
          )}
        </div>

        <div
          style={{
            fontSize: 38,
            fontWeight: 900,
            color: '#FFFFFF',
            lineHeight: 1.15,
            marginBottom: card.bullets.length > 0 ? 12 : 0,
          }}
        >
          {card.title}
        </div>

        {card.bullets.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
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
                  fontSize: 24,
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

/**
 * Hybrid Pixar-Veo + FotoAprendizaje Motion AI composition.
 * Combines Pixar-grade Gemini/Veo video clips (muted) with Johnny's clean V2 cloned voice,
 * synchronized kinetic subtitles, floating glass educational cards, ducked music, and branding.
 */
export const HybridPixarReel: React.FC<HybridPixarReelProps> = ({ spec }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;

  const endCardStart =
    spec.branding.endCardStartSec ??
    Math.max(0, spec.meta.totalDurationSec - 3.2);
  const showBrandEndCard = currentSec >= endCardStart;

  const audioSrc = spec.audio.masterAudioPath
    ? spec.audio.masterAudioPath.startsWith('http')
      ? spec.audio.masterAudioPath
      : staticFile(spec.audio.masterAudioPath.replace(/^public\//, ''))
    : null;

  return (
    <AbsoluteFill style={{ backgroundColor: '#091024' }}>
      {/* Pixar-grade Gemini/Veo Clips (muted, upscaled cleanly to 1080x1920 with subtle cinema motion) */}
      {spec.clips.map((clip, idx) => {
        const fromFrame = Math.round(clip.startSec * fps);
        const durFrames = Math.max(1, Math.round(clip.durationSec * fps));
        const localFrame = Math.max(0, Math.min(durFrames, frame - fromFrame));
        const scale = interpolate(
          localFrame,
          [0, durFrames],
          [clip.zoomFrom, clip.zoomTo],
          { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
        );
        const fadeIn =
          idx === 0
            ? 1
            : interpolate(localFrame, [0, 8], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });

        const videoSrc = clip.src.startsWith('http')
          ? clip.src
          : staticFile(clip.src.replace(/^public\//, ''));

        return (
          <Sequence key={clip.id} from={fromFrame} durationInFrames={durFrames}>
            <AbsoluteFill style={{ opacity: fadeIn, overflow: 'hidden' }}>
              <OffthreadVideo
                src={videoSrc}
                muted={clip.muteVeoAudio}
                startFrom={Math.round(clip.trimStartSec * fps)}
                playbackRate={clip.playbackRate}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: `scale(${scale})`,
                  filter: 'contrast(1.04) saturate(1.08)',
                }}
              />
            </AbsoluteFill>
          </Sequence>
        );
      })}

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

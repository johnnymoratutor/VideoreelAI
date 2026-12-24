import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { type StoryboardScene } from '../../../core/schema/storyboard.schema';
import {
  type EnvironmentBibleEntry,
  type ShotDirectionSpec,
} from '../../../core/preproduction/preproduction.schema';
import { DynamicCaptions } from '../captions/DynamicCaptions';
import { KineticText } from '../motion/KineticText';

export interface LayeredCinemaStageProps {
  scene: StoryboardScene;
  shot: ShotDirectionSpec;
  environment?: EnvironmentBibleEntry;
  brand: BrandConfig;
}

function resolveImgSrc(assetPath: string): string {
  if (assetPath.startsWith('http://') || assetPath.startsWith('https://') || assetPath.startsWith('/')) {
    return assetPath;
  }
  return staticFile(assetPath);
}

function getDirectionalLightGradient(
  direction: ShotDirectionSpec['colorSwatch']['temperature'] | string,
  lightDir: 'left' | 'right' | 'top-right' | 'back-rim',
  keyColor: string,
): string {
  const pos =
    lightDir === 'left'
      ? '12% 35%'
      : lightDir === 'right'
        ? '88% 35%'
        : lightDir === 'back-rim'
          ? '50% 15%'
          : '85% 12%';
  const alpha = direction === 'warm' ? '44' : '30';
  return `radial-gradient(circle at ${pos}, ${keyColor}${alpha} 0%, transparent 62%)`;
}

/**
 * Full-bleed 2.5D multi-layer parallax cinema stage (Stage 3):
 * - Separates background, midground, and foreground depth planes with distinct Z-parallax velocity
 * - Applies directional lighting driven by EnvironmentBible + ColorScript
 * - Eliminates PowerPoint-style card chrome and enforces captionSafeBottomPx to prevent subtitle overlap
 */
export const LayeredCinemaStage: React.FC<LayeredCinemaStageProps> = ({
  scene,
  shot,
  environment,
  brand,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = frame / Math.max(1, durationInFrames - 1);
  const eased = Easing.inOut(Easing.cubic)(progress);

  const bgPath =
    shot.layeredPlate?.backgroundPath ??
    environment?.depthLayers.backgroundPath ??
    shot.referencePlatePath;
  const midPath = shot.layeredPlate?.midgroundPath ?? environment?.depthLayers.midgroundPath;
  const fgPath = shot.layeredPlate?.foregroundPath ?? environment?.depthLayers.foregroundPath;

  const intensity = Math.max(0.25, Math.min(1, scene.camera.intensity));
  const preset = scene.camera.preset;

  // Differential 2.5D parallax transforms per depth plane
  const bgScale =
    preset === 'zoomOut'
      ? interpolate(eased, [0, 1], [1.14, 1.04])
      : interpolate(eased, [0, 1], [1.04, 1.04 + 0.1 * intensity]);
  const midScale =
    preset === 'zoomOut'
      ? interpolate(eased, [0, 1], [1.18, 1.02])
      : interpolate(eased, [0, 1], [1.0, 1.0 + 0.14 * intensity]);
  const fgScale = interpolate(eased, [0, 1], [1.02, 1.02 + 0.2 * intensity]);

  const panRange = preset === 'panLeft' ? -36 : preset === 'panRight' ? 36 : 18;
  const bgTx = interpolate(eased, [0, 1], [-panRange * 0.45 * intensity, panRange * 0.45 * intensity]);
  const midTx = interpolate(eased, [0, 1], [-panRange * 0.9 * intensity, panRange * 0.9 * intensity]);
  const fgTx = interpolate(eased, [0, 1], [-panRange * 1.45 * intensity, panRange * 1.45 * intensity]);

  // Subtle entrance rack-focus settling
  const rackBlur = interpolate(frame, [0, 12], [4, 0], { extrapolateRight: 'clamp' });
  const lightDir = shot.layeredPlate?.lightDirection ?? environment?.lightDirection ?? 'top-right';

  return (
    <AbsoluteFill
      style={{
        backgroundColor: shot.colorSwatch.shadow,
        overflow: 'hidden',
      }}
    >
      {/* Layer 1: Background depth plane */}
      {bgPath ? (
        <AbsoluteFill
          style={{
            transform: `translate3d(${bgTx.toFixed(1)}px, 0, 0) scale(${bgScale.toFixed(4)})`,
            filter: rackBlur > 0.1 ? `blur(${rackBlur.toFixed(2)}px)` : undefined,
          }}
        >
          <Img
            src={resolveImgSrc(bgPath)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{
            background: `linear-gradient(155deg, ${shot.colorSwatch.shadow} 0%, #111827 52%, ${shot.colorSwatch.key}44 100%)`,
          }}
        />
      )}

      {/* Layer 2: Midground subject cutout / parallax layer */}
      {midPath ? (
        <AbsoluteFill
          style={{
            transform: `translate3d(${midTx.toFixed(1)}px, ${interpolate(eased, [0, 1], [10, -10]).toFixed(1)}px, 0) scale(${midScale.toFixed(4)})`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Img
            src={resolveImgSrc(midPath)}
            style={{ width: '92%', height: '84%', objectFit: 'contain' }}
          />
        </AbsoluteFill>
      ) : null}

      {/* Layer 3: Foreground atmospheric / bokeh layer */}
      {fgPath ? (
        <AbsoluteFill
          style={{
            transform: `translate3d(${fgTx.toFixed(1)}px, 0, 0) scale(${fgScale.toFixed(4)})`,
            pointerEvents: 'none',
            opacity: 0.85,
          }}
        >
          <Img
            src={resolveImgSrc(fgPath)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </AbsoluteFill>
      ) : null}

      {/* Directional Color Script lighting wash */}
      <AbsoluteFill
        style={{
          background: getDirectionalLightGradient(
            shot.colorSwatch.temperature,
            lightDir,
            shot.colorSwatch.key,
          ),
          pointerEvents: 'none',
        }}
      />

      {/* Cinematic top & bottom legibility scrims */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(9,13,22,0.52) 0%, rgba(9,13,22,0.06) 28%, rgba(9,13,22,0.08) 58%, rgba(9,13,22,0.88) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Minimalist cinema headline safely positioned above DynamicCaptions */}
      <div
        style={{
          position: 'absolute',
          left: 72,
          right: 112,
          bottom: Math.max(340, shot.captionSafeBottomPx),
          zIndex: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {scene.badge ? (
          <div
            style={{
              alignSelf: 'flex-start',
              padding: '6px 14px',
              borderRadius: 999,
              backgroundColor: 'rgba(9, 13, 22, 0.72)',
              border: `1px solid ${shot.colorSwatch.accent}88`,
              color: shot.colorSwatch.accent,
              fontFamily: brand.typography.bodyFamily,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.08em',
            }}
          >
            {scene.badge}
          </div>
        ) : null}

        <KineticText
          text={scene.headline}
          brand={brand}
          highlightWords={scene.highlightWords}
          fontSize={52}
          lineHeight={1.12}
        />

        {scene.subheadline ? (
          <div
            style={{
              fontFamily: brand.typography.bodyFamily,
              fontSize: 26,
              color: '#E2E8F0',
              textShadow: '0 2px 14px rgba(0,0,0,0.65)',
              lineHeight: 1.35,
            }}
          >
            {scene.subheadline}
          </div>
        ) : null}
      </div>

      {/* Synchronized captions */}
      <DynamicCaptions
        wordTimestamps={scene.narration.wordTimestamps}
        brand={brand}
        wordsPerGroup={3}
      />
    </AbsoluteFill>
  );
};

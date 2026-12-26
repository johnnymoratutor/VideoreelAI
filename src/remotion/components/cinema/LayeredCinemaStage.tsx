import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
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
import { BrandBadge } from '../BrandBadge';
import { DynamicCaptions } from '../captions/DynamicCaptions';
import { KineticText } from '../motion/KineticText';

export interface LayeredCinemaStageProps {
  scene: StoryboardScene;
  shot: ShotDirectionSpec;
  environment?: EnvironmentBibleEntry;
  brand: BrandConfig;
}

type Choreography =
  | 'travelling-right'
  | 'travelling-left'
  | 'dolly-follow'
  | 'rack-focus-glide'
  | 'handheld-intimate'
  | 'orbital-crane';

function resolveImgSrc(assetPath: string): string {
  if (assetPath.startsWith('http://') || assetPath.startsWith('https://') || assetPath.startsWith('/')) {
    return assetPath;
  }
  return staticFile(assetPath);
}

function getDirectionalLightGradient(
  temperature: ShotDirectionSpec['colorSwatch']['temperature'] | string,
  lightDir: 'left' | 'right' | 'top-right' | 'back-rim',
  keyColor: string,
  driftPct: number,
): string {
  const pos =
    lightDir === 'left'
      ? `${(10 + driftPct * 8).toFixed(1)}% 32%`
      : lightDir === 'right'
        ? `${(90 - driftPct * 8).toFixed(1)}% 32%`
        : lightDir === 'back-rim'
          ? `${(50 + driftPct * 6).toFixed(1)}% 14%`
          : `${(86 - driftPct * 10).toFixed(1)}% 12%`;
  const alpha = temperature === 'warm' ? '3C' : '2A';
  return `radial-gradient(circle at ${pos}, ${keyColor}${alpha} 0%, transparent 64%)`;
}

/**
 * Computes non-repetitive, organic cinema camera transform for travelling, dolly-follow,
 * rack-focus-glide, intimate handheld breathing, and overhead orbital crane shots.
 */
export function computeCinemaCameraTransform(
  choreography: Choreography,
  localFrame: number,
  localDuration: number,
  intensity: number,
  baseScale: number,
  focusX: number,
  focusY: number,
  organicHandheld: boolean,
): { tx: number; ty: number; scale: number; rotateDeg: number; blurPx: number } {
  const progress = localFrame / Math.max(1, localDuration - 1);
  const eased = Easing.inOut(Easing.cubic)(progress);
  const k = Math.max(0.25, Math.min(1, intensity));

  let tx = 0;
  let ty = 0;
  let scale = baseScale;
  let rotateDeg = 0;
  let blurPx = 0;

  switch (choreography) {
    case 'travelling-right':
      scale = baseScale + 0.085 + interpolate(eased, [0, 1], [0, 0.03 * k]);
      tx = interpolate(eased, [0, 1], [-46 * k, 46 * k]);
      ty = interpolate(eased, [0, 1], [10 * k, -10 * k]);
      rotateDeg = interpolate(eased, [0, 1], [-0.45 * k, 0.35 * k]);
      break;
    case 'travelling-left':
      scale = baseScale + 0.085 + interpolate(eased, [0, 1], [0.025 * k, 0]);
      tx = interpolate(eased, [0, 1], [48 * k, -48 * k]);
      ty = interpolate(eased, [0, 1], [-8 * k, 10 * k]);
      rotateDeg = interpolate(eased, [0, 1], [0.4 * k, -0.35 * k]);
      break;
    case 'dolly-follow':
      scale = baseScale + interpolate(eased, [0, 1], [0.02, 0.1 * k + 0.02]);
      tx = interpolate(eased, [0, 1], [(0.5 - focusX) * 32, (0.5 - focusX) * 86]);
      ty = interpolate(eased, [0, 1], [14 * k, -18 * k]);
      rotateDeg = interpolate(eased, [0, 1], [-0.3 * k, 0.4 * k]);
      break;
    case 'rack-focus-glide':
      scale = baseScale + interpolate(eased, [0, 1], [0.05, 0.13 * k + 0.05]);
      tx = interpolate(eased, [0, 1], [-22 * k, (0.5 - focusX) * 78 + 20 * k]);
      ty = interpolate(eased, [0, 1], [18 * k, -16 * k]);
      blurPx = interpolate(localFrame, [0, 14], [4.2, 0], { extrapolateRight: 'clamp' });
      break;
    case 'handheld-intimate':
      scale = baseScale + interpolate(eased, [0, 1], [0.03, 0.085 * k + 0.03]);
      tx = interpolate(eased, [0, 1], [-14 * k, 18 * k]);
      ty = interpolate(eased, [0, 1], [12 * k, -14 * k]);
      rotateDeg = interpolate(eased, [0, 1], [-0.5 * k, 0.35 * k]);
      break;
    case 'orbital-crane':
      scale = baseScale + interpolate(eased, [0, 1], [0.13, 0.02]);
      tx = interpolate(eased, [0, 1], [-24 * k, 24 * k]);
      ty = interpolate(eased, [0, 1], [-18 * k, 14 * k]);
      rotateDeg = interpolate(eased, [0, 1], [-1.55 * k, 0.75 * k]);
      break;
    default:
      break;
  }

  // Non-periodic multi-harmonic biological breathing & micro-handheld camera drift
  if (organicHandheld) {
    const t = localFrame / 30;
    tx += (Math.sin(t * 0.83) * 3.4 + Math.cos(t * 1.91) * 1.6) * k;
    ty += (Math.sin(t * 1.17 + 0.7) * 4.2 + Math.sin(t * 2.37) * 1.4) * k;
    rotateDeg += (Math.sin(t * 0.67 + 1.2) * 0.18 + Math.cos(t * 1.53) * 0.08) * k;
  }

  return { tx, ty, scale, rotateDeg, blurPx };
}

/**
 * Subtle warm floating golden atmospheric dust motes for organic cinema depth.
 */
const CinemaAtmosphereMotes: React.FC<{ accentColor: string }> = ({ accentColor }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = frame / Math.max(1, durationInFrames - 1);

  const motes = [
    { x: 130, y: 340, r: 7, vx: 28, vy: -105, op: 0.38 },
    { x: 880, y: 480, r: 10, vx: -30, vy: -135, op: 0.3 },
    { x: 290, y: 920, r: 6, vx: 20, vy: -88, op: 0.4 },
    { x: 780, y: 1180, r: 12, vx: -24, vy: -115, op: 0.24 },
    { x: 540, y: 620, r: 5, vx: 16, vy: -78, op: 0.36 },
  ];

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {motes.map((m, idx) => {
        const dx = m.x + t * m.vx + Math.sin(frame / 19 + idx * 1.9) * 14;
        const dy = m.y + t * m.vy;
        const opacity = m.op * (0.58 + Math.sin(frame / 13 + idx * 2.3) * 0.42);
        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: dx,
              top: dy,
              width: m.r * 2,
              height: m.r * 2,
              borderRadius: '50%',
              background: `radial-gradient(circle, #FEF3C7 0%, ${accentColor}55 58%, transparent 100%)`,
              opacity,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/**
 * Full-bleed 2.5D multi-layer parallax & multi-beat cinema stage (Stage 3 Refined):
 * - Supports 2 acting sub-beats per scene (Beat A -> Beat B) with motivated rack-focus/whip cuts
 * - True travelling, dolly-follow, rack-focus-glide, handheld-intimate, and orbital-crane camera moves
 * - Separate Z-depth foreground parallax layer (window mullions, golden foliage, sunbeams, bokeh) at 2.2x velocity
 * - Official FotoAprendizaje BrandBadge + editorial closing CTA card + motivated optical flash/light-leak
 */
export const LayeredCinemaStage: React.FC<LayeredCinemaStageProps> = ({
  scene,
  shot,
  environment,
  brand,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const progress = frame / Math.max(1, durationInFrames - 1);

  const bgPathA =
    shot.layeredPlate?.backgroundPath ??
    environment?.depthLayers.backgroundPath ??
    shot.referencePlatePath;
  const fgPath = shot.layeredPlate?.foregroundPath ?? environment?.depthLayers.foregroundPath;

  const beatB = shot.secondaryBeat;
  const splitFrame = beatB ? Math.round(durationInFrames * beatB.splitRatio) : durationInFrames + 1;
  const inBeatB = Boolean(beatB && frame >= splitFrame);

  const activePlatePath = inBeatB && beatB ? beatB.platePath : bgPathA;
  const localFrame = inBeatB ? frame - splitFrame : frame;
  const localDuration = inBeatB ? Math.max(1, durationInFrames - splitFrame) : Math.min(durationInFrames, splitFrame);

  const choreographyA: Choreography =
    shot.cinemaMotion?.cameraChoreography ??
    (scene.camera.preset === 'panRight'
      ? 'travelling-right'
      : scene.camera.preset === 'panLeft'
        ? 'travelling-left'
        : scene.camera.preset === 'zoomOut'
          ? 'orbital-crane'
          : scene.camera.preset === 'focusPoint'
            ? 'rack-focus-glide'
            : 'dolly-follow');

  const activeChoreography: Choreography =
    inBeatB && beatB ? beatB.cameraChoreography : choreographyA;

  const activeFocusX = inBeatB && beatB ? beatB.focusX : scene.camera.focusX ?? 0.5;
  const activeFocusY = inBeatB && beatB ? beatB.focusY : scene.camera.focusY ?? 0.45;
  const activeBaseScale = inBeatB && beatB ? beatB.baseScale : 1.03;
  const organicHandheld = shot.cinemaMotion?.organicHandheld ?? true;

  const cam = computeCinemaCameraTransform(
    activeChoreography,
    localFrame,
    localDuration,
    scene.camera.intensity,
    activeBaseScale,
    activeFocusX,
    activeFocusY,
    organicHandheld,
  );

  // Entrance & mid-scene Beat-B cut polish (rack-focus settle or soft cross-whip)
  const entranceBlur =
    shot.cinemaMotion?.depthPullFocus !== false
      ? interpolate(localFrame, [0, 10], [inBeatB ? 3.2 : 3.6, 0], { extrapolateRight: 'clamp' })
      : 0;
  const totalBlur = Math.max(cam.blurPx, entranceBlur);

  const beatCutFlash =
    inBeatB && beatB && beatB.cutStyle === 'soft-dissolve' && localFrame <= 8
      ? interpolate(localFrame, [0, 8], [0.22, 0], { extrapolateRight: 'clamp' })
      : 0;

  // True 2.3x Z-depth foreground parallax transform
  const fgTx = cam.tx * 2.25;
  const fgTy = cam.ty * 1.85;
  const fgScale = 1.08 + (cam.scale - 1) * 1.45;
  const fgOpacity = shot.cinemaMotion?.foregroundOpacity ?? 0.72;

  const lightDir = shot.layeredPlate?.lightDirection ?? environment?.lightDirection ?? 'top-right';

  // Motivated optical exit effects (strictly ascending inputRange)
  const framesLeft = durationInFrames - 1 - frame;
  const shutterFlashOpacity =
    shot.motivatedTransitionOut === 'shutter-flash' && framesLeft <= 12
      ? interpolate(framesLeft, [0, 3, 7, 12], [0.2, 0.62, 0.96, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;

  const lightLeakOpacity =
    shot.motivatedTransitionOut === 'light-leak' && framesLeft <= 16
      ? interpolate(framesLeft, [0, 7, 16], [0.24, 0.65, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;

  const isClosingCta = Boolean(scene.cta) || shot.emotionalBeat === 'call-to-action';
  const ctaSpring = spring({
    frame: Math.max(0, frame - 20),
    fps,
    config: { damping: 18, stiffness: 125, mass: 0.8 },
  });

  const safeBottom = Math.max(365, shot.captionSafeBottomPx);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: shot.colorSwatch.shadow,
        overflow: 'hidden',
      }}
    >
      {/* Layer 1: Active Cinema Plate (Beat A or Beat B) with travelling/dolly/crane & organic motion */}
      {activePlatePath ? (
        <AbsoluteFill
          style={{
            transform: `translate3d(${cam.tx.toFixed(2)}px, ${cam.ty.toFixed(2)}px, 0) scale(${cam.scale.toFixed(4)}) rotate(${cam.rotateDeg.toFixed(3)}deg)`,
            transformOrigin: `${(activeFocusX * 100).toFixed(1)}% ${(activeFocusY * 100).toFixed(1)}%`,
            filter: totalBlur > 0.12 ? `blur(${totalBlur.toFixed(2)}px)` : undefined,
          }}
        >
          <Img
            src={resolveImgSrc(activePlatePath)}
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

      {/* Layer 2: True Z-Depth Foreground Parallax Overlay (2.25x camera velocity) */}
      {fgPath ? (
        <AbsoluteFill
          style={{
            transform: `translate3d(${fgTx.toFixed(1)}px, ${fgTy.toFixed(1)}px, 0) scale(${fgScale.toFixed(4)})`,
            pointerEvents: 'none',
            opacity: fgOpacity,
          }}
        >
          <Img
            src={resolveImgSrc(fgPath)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </AbsoluteFill>
      ) : null}

      {/* Layer 3: Drifting Directional Color Script Lighting */}
      <AbsoluteFill
        style={{
          background: getDirectionalLightGradient(
            shot.colorSwatch.temperature,
            lightDir,
            shot.colorSwatch.key,
            progress,
          ),
          pointerEvents: 'none',
        }}
      />

      {/* Organic warm golden atmospheric dust motes */}
      <CinemaAtmosphereMotes accentColor={shot.colorSwatch.accent} />

      {/* Subtle warm Beat-B cut soften flash */}
      {beatCutFlash > 0.01 ? (
        <AbsoluteFill
          style={{
            backgroundColor: '#FEF3C7',
            opacity: beatCutFlash,
            pointerEvents: 'none',
            zIndex: 18,
          }}
        />
      ) : null}

      {/* Cinematic top & bottom legibility scrims */}
      <AbsoluteFill
        style={{
          background: isClosingCta
            ? 'linear-gradient(180deg, rgba(16,11,8,0.44) 0%, rgba(16,11,8,0.06) 38%, rgba(16,11,8,0.82) 66%, rgba(12,8,6,0.95) 100%)'
            : 'linear-gradient(180deg, rgba(12,9,7,0.4) 0%, rgba(12,9,7,0.02) 25%, rgba(12,9,7,0.06) 58%, rgba(12,9,7,0.86) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Official FotoAprendizaje top editorial lockup */}
      <div
        style={{
          position: 'absolute',
          top: 86,
          left: 68,
          right: 68,
          zIndex: 22,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: isClosingCta ? 1 : 0.88,
        }}
      >
        <BrandBadge brand={brand} />
      </div>

      {/* Minimalist cinema headline + closing brand CTA card safely above DynamicCaptions */}
      <div
        style={{
          position: 'absolute',
          left: 72,
          right: 112,
          bottom: safeBottom,
          zIndex: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: isClosingCta ? 18 : 12,
        }}
      >
        {scene.badge ? (
          <div
            style={{
              alignSelf: 'flex-start',
              padding: '6px 15px',
              borderRadius: 999,
              backgroundColor: 'rgba(15, 11, 8, 0.72)',
              border: `1.5px solid ${shot.colorSwatch.accent}99`,
              color: shot.colorSwatch.accent,
              fontFamily: brand.typography.bodyFamily,
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: '0.09em',
            }}
          >
            {scene.badge}
          </div>
        ) : null}

        <KineticText
          text={scene.headline}
          brand={brand}
          highlightWords={scene.highlightWords}
          fontSize={isClosingCta ? 54 : 50}
          lineHeight={1.12}
        />

        {scene.subheadline ? (
          <div
            style={{
              fontFamily: brand.typography.bodyFamily,
              fontSize: 25,
              color: '#F1F5F9',
              textShadow: '0 2px 14px rgba(0,0,0,0.75)',
              lineHeight: 1.35,
            }}
          >
            {scene.subheadline}
          </div>
        ) : null}

        {isClosingCta && scene.cta ? (
          <div
            style={{
              marginTop: 6,
              padding: '20px 24px',
              borderRadius: 22,
              backgroundColor: 'rgba(15, 11, 8, 0.82)',
              border: `1.5px solid ${shot.colorSwatch.accent}88`,
              boxShadow: '0 18px 40px rgba(0, 0, 0, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              opacity: ctaSpring,
              transform: `translateY(${interpolate(ctaSpring, [0, 1], [18, 0]).toFixed(1)}px)`,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div
                style={{
                  fontFamily: brand.typography.headingFamily,
                  fontSize: 26,
                  fontWeight: 800,
                  color: '#FFFBEB',
                }}
              >
                {scene.cta.buttonText}
              </div>
              <div
                style={{
                  fontFamily: brand.typography.bodyFamily,
                  fontSize: 21,
                  fontWeight: 600,
                  color: shot.colorSwatch.accent,
                }}
              >
                {scene.cta.website} · {scene.cta.handle}
              </div>
            </div>
            <div
              style={{
                padding: '12px 20px',
                borderRadius: 999,
                backgroundColor: shot.colorSwatch.accent,
                color: '#111827',
                fontFamily: brand.typography.headingFamily,
                fontSize: 20,
                fontWeight: 800,
                whiteSpace: 'nowrap',
              }}
            >
              Reservar →
            </div>
          </div>
        ) : null}
      </div>

      {/* Motivated optical shutter-flash overlay */}
      {shutterFlashOpacity > 0.01 ? (
        <AbsoluteFill
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.98) 0%, rgba(254,243,199,0.9) 55%, rgba(245,158,11,0.5) 100%)',
            opacity: shutterFlashOpacity,
            pointerEvents: 'none',
            zIndex: 35,
          }}
        />
      ) : null}

      {/* Motivated warm golden light-leak overlay */}
      {lightLeakOpacity > 0.01 ? (
        <AbsoluteFill
          style={{
            background:
              'linear-gradient(125deg, rgba(245,158,11,0.72) 0%, rgba(251,191,36,0.48) 38%, rgba(254,243,199,0.22) 72%, transparent 100%)',
            opacity: lightLeakOpacity,
            pointerEvents: 'none',
            zIndex: 35,
          }}
        />
      ) : null}

      {/* Synchronized captions */}
      <DynamicCaptions
        wordTimestamps={scene.narration.wordTimestamps}
        brand={brand}
        wordsPerGroup={3}
      />
    </AbsoluteFill>
  );
};

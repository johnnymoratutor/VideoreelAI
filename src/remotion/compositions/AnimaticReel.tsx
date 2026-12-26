import React from 'react';
import {
  AbsoluteFill,
  Img,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TransitionSeries, springTiming } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { type BrandConfig } from '../../core/schema/brand.schema';
import {
  type StoryboardScene,
  type VideoProjectSpec,
} from '../../core/schema/storyboard.schema';
import {
  type PreProductionPackage,
  type ShotDirectionSpec,
} from '../../core/preproduction/preproduction.schema';
import { generatePreProductionPackage } from '../../core/preproduction/builder';
import { resolveStoryboardTimeline } from '../../core/timeline/sync-engine';
import { CameraRig } from '../components/camera/CameraRig';
import { DynamicCaptions } from '../components/captions/DynamicCaptions';
import { brandConfig as defaultBrandConfig } from '../theme/brand';

export type AnimaticReelProps = {
  spec: VideoProjectSpec;
  preprod?: PreProductionPackage;
  brand?: BrandConfig;
  showDirectorGuides?: boolean;
};

function formatTimecode(frame: number, fps: number): string {
  const totalSec = frame / Math.max(1, fps);
  const mins = Math.floor(totalSec / 60);
  const secs = (totalSec % 60).toFixed(1).padStart(4, '0');
  return `${String(mins).padStart(2, '0')}:${secs}`;
}

function resolvePlateSrc(assetPath: string): string {
  if (assetPath.startsWith('http://') || assetPath.startsWith('https://') || assetPath.startsWith('/')) {
    return assetPath;
  }
  return staticFile(assetPath);
}

import { computeCinemaCameraTransform } from '../components/cinema/LayeredCinemaStage';

const AnimaticShotPanel: React.FC<{
  scene: StoryboardScene;
  shot: ShotDirectionSpec;
  brand: BrandConfig;
  showDirectorGuides: boolean;
}> = ({ scene, shot, brand, showDirectorGuides }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const plateA = shot.layeredPlate?.backgroundPath ?? shot.referencePlatePath;
  const fgPath = shot.layeredPlate?.foregroundPath;
  const beatB = shot.secondaryBeat;
  const splitFrame = beatB ? Math.round(durationInFrames * beatB.splitRatio) : durationInFrames + 1;
  const inBeatB = Boolean(beatB && frame >= splitFrame);

  const activePlate = inBeatB && beatB ? beatB.platePath : plateA;
  const localFrame = inBeatB ? frame - splitFrame : frame;
  const localDuration = inBeatB
    ? Math.max(1, durationInFrames - splitFrame)
    : Math.min(durationInFrames, splitFrame);

  const activeChoreography =
    inBeatB && beatB
      ? beatB.cameraChoreography
      : (shot.cinemaMotion?.cameraChoreography ?? 'dolly-follow');
  const focusX = inBeatB && beatB ? beatB.focusX : scene.camera.focusX ?? 0.5;
  const focusY = inBeatB && beatB ? beatB.focusY : scene.camera.focusY ?? 0.45;
  const baseScale = inBeatB && beatB ? beatB.baseScale : 1.03;

  const cam = computeCinemaCameraTransform(
    activeChoreography,
    localFrame,
    localDuration,
    scene.camera.intensity,
    baseScale,
    focusX,
    focusY,
    shot.cinemaMotion?.organicHandheld ?? true,
  );

  // Scale pixel translations to 540x960 draft space (0.5x)
  const tx = cam.tx * 0.5;
  const ty = cam.ty * 0.5;
  const fgTx = tx * 2.25;
  const fgTy = ty * 1.85;
  const fgScale = 1.08 + (cam.scale - 1) * 1.45;

  const framesLeft = durationInFrames - 1 - frame;
  const flashOpacity =
    shot.motivatedTransitionOut === 'shutter-flash' && framesLeft <= 6
      ? Math.max(0, Math.min(0.95, 1 - Math.abs(framesLeft - 3) / 3.5))
      : 0;
  const leakOpacity =
    shot.motivatedTransitionOut === 'light-leak' && framesLeft <= 8
      ? Math.max(0, Math.min(0.62, (1 - Math.abs(framesLeft - 3.5) / 5) * 0.65))
      : 0;

  const activeActionNote =
    inBeatB && beatB && beatB.actionNote ? beatB.actionNote : shot.subjectAction;
  const cx = `${(focusX * 100).toFixed(0)}%`;

  return (
    <AbsoluteFill style={{ backgroundColor: shot.colorSwatch.shadow, overflow: 'hidden' }}>
      {activePlate ? (
        <AbsoluteFill
          style={{
            transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${cam.scale.toFixed(4)}) rotate(${cam.rotateDeg.toFixed(3)}deg)`,
            transformOrigin: `${(focusX * 100).toFixed(1)}% ${(focusY * 100).toFixed(1)}%`,
          }}
        >
          <Img
            src={resolvePlateSrc(activePlate)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'saturate(0.94) contrast(1.04)',
            }}
          />
        </AbsoluteFill>
      ) : (
        <CameraRig
          preset={scene.camera.preset}
          intensity={scene.camera.intensity}
          focusX={focusX}
          focusY={focusY}
        >
          <AbsoluteFill
            style={{
              background: `linear-gradient(155deg, ${shot.colorSwatch.shadow} 0%, #111827 55%, ${shot.colorSwatch.key}40 100%)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="540" height="960" viewBox="0 0 540 960" style={{ width: '100%', height: '100%' }}>
              <circle
                cx={shot.framingRule === 'rule-of-thirds-left' ? 190 : shot.framingRule === 'rule-of-thirds-right' ? 350 : 270}
                cy={shot.shotType === 'wide' ? 430 : 395}
                r={shot.shotType === 'close-up' ? 86 : shot.shotType === 'wide' ? 42 : 62}
                fill={`${shot.colorSwatch.key}33`}
                stroke={shot.colorSwatch.accent}
                strokeWidth="3.5"
              />
              <path
                d="M165 625 C175 502 222 474 270 474 C318 474 365 502 375 625 Z"
                fill={`${shot.colorSwatch.key}24`}
                stroke={shot.colorSwatch.accent}
                strokeWidth="3.5"
              />
            </svg>
          </AbsoluteFill>
        </CameraRig>
      )}

      {/* Foreground Z-parallax depth layer in Animatic */}
      {fgPath ? (
        <AbsoluteFill
          style={{
            transform: `translate3d(${fgTx.toFixed(1)}px, ${fgTy.toFixed(1)}px, 0) scale(${fgScale.toFixed(4)})`,
            opacity: shot.cinemaMotion?.foregroundOpacity ?? 0.72,
            pointerEvents: 'none',
          }}
        >
          <Img
            src={resolvePlateSrc(fgPath)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </AbsoluteFill>
      ) : null}

      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(9,13,22,0.52) 0%, rgba(9,13,22,0.08) 32%, rgba(9,13,22,0.84) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Rule-of-thirds, focus crosshair & live Beat/Camera badge */}
      {showDirectorGuides ? (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'linear-gradient(to right, transparent 33.2%, rgba(148,163,184,0.2) 33.3%, transparent 33.5%, transparent 66.5%, rgba(148,163,184,0.2) 66.6%, transparent 66.8%), linear-gradient(to bottom, transparent 33.2%, rgba(148,163,184,0.2) 33.3%, transparent 33.5%, transparent 66.5%, rgba(148,163,184,0.2) 66.6%, transparent 66.8%)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: cx,
              top: `${(focusY * 100).toFixed(0)}%`,
              width: 30,
              height: 30,
              marginLeft: -15,
              marginTop: -15,
              borderRadius: '50%',
              border: `2px solid ${shot.colorSwatch.accent}99`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: 60,
              left: 18,
              padding: '4px 10px',
              borderRadius: 8,
              backgroundColor: 'rgba(9, 13, 22, 0.8)',
              border: `1px solid ${shot.colorSwatch.accent}77`,
              fontFamily: 'monospace',
              fontSize: 11.5,
              color: '#FDE68A',
            }}
          >
            {inBeatB ? 'BEAT B' : 'BEAT A'} · {activeChoreography.toUpperCase()} {fgPath ? '· PARALLAX FG' : ''}
          </div>
        </AbsoluteFill>
      ) : null}

      {/* On-screen headline & subject action note cleanly separated above captions */}
      <div
        style={{
          position: 'absolute',
          left: 26,
          right: 26,
          bottom: Math.max(205, Math.round(shot.captionSafeBottomPx / 2) + 35),
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          zIndex: 18,
        }}
      >
        <div
          style={{
            fontFamily: brand.typography.headingFamily,
            fontSize: 25,
            fontWeight: 800,
            color: '#FFFFFF',
            lineHeight: 1.15,
            textShadow: '0 2px 12px rgba(0,0,0,0.88)',
          }}
        >
          {scene.headline}
        </div>
        <div
          style={{
            fontFamily: brand.typography.bodyFamily,
            fontSize: 13.5,
            lineHeight: 1.32,
            color: '#E2E8F0',
            backgroundColor: 'rgba(9, 13, 22, 0.78)',
            padding: '6px 10px',
            borderRadius: 10,
            borderLeft: `3px solid ${shot.colorSwatch.accent}`,
          }}
        >
          {activeActionNote.length > 105
            ? `${activeActionNote.slice(0, 104)}…`
            : activeActionNote}
        </div>
      </div>

      {flashOpacity > 0.02 ? (
        <AbsoluteFill
          style={{
            background: 'radial-gradient(circle, rgba(255,255,255,0.96), rgba(254,243,199,0.75))',
            opacity: flashOpacity,
            pointerEvents: 'none',
            zIndex: 34,
          }}
        />
      ) : null}

      {leakOpacity > 0.02 ? (
        <AbsoluteFill
          style={{
            background: 'linear-gradient(125deg, rgba(245,158,11,0.75), rgba(251,191,36,0.4), transparent)',
            opacity: leakOpacity,
            pointerEvents: 'none',
            zIndex: 34,
          }}
        />
      ) : null}

      {/* Synchronized captions scaled cleanly into bottom safe strip (1080px virtual width @ 0.5x = 540px exact) */}
      <div
        style={{
          position: 'absolute',
          left: -270,
          width: 1080,
          bottom: -48,
          height: 360,
          transform: 'scale(0.5)',
          transformOrigin: 'bottom center',
          pointerEvents: 'none',
          zIndex: 30,
        }}
      >
        <DynamicCaptions
          wordTimestamps={scene.narration.wordTimestamps}
          brand={brand}
          wordsPerGroup={3}
        />
      </div>
    </AbsoluteFill>
  );
};

/**
 * Stage 3 Fast Draft Animatic Composition (540x960 @ 15fps):
 * Renders 6x-8x faster on CPU than 1080x1920 @ 30fps so directors can approve
 * pacing, beats, camera direction, and voiceover sync before final HD export.
 */
export const AnimaticReel: React.FC<AnimaticReelProps> = ({
  spec,
  preprod,
  brand = defaultBrandConfig,
  showDirectorGuides = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Re-scale timeline timing & transition frames proportionally into the active animatic FPS (default 15fps)
  const fpsScale = fps / Math.max(1, spec.meta.fps);
  const animaticSpec: VideoProjectSpec = {
    ...spec,
    meta: {
      ...spec.meta,
      fps,
    },
    scenes: spec.scenes.map((sc) => ({
      ...sc,
      transitionOut: {
        ...sc.transitionOut,
        durationFrames: Math.max(
          sc.transitionOut.type === 'none' ? 0 : 4,
          Math.round(sc.transitionOut.durationFrames * fpsScale),
        ),
      },
    })),
  };
  const resolved = resolveStoryboardTimeline(animaticSpec);
  const activePreprod = preprod ?? generatePreProductionPackage(spec);
  const shotByScene = new Map(activePreprod.visualScript.map((s) => [s.sceneId, s]));

  // Find active shot for Director HUD
  const activeTiming =
    resolved.scenes.find((t) => frame >= t.startFrame && frame < t.endFrame) ??
    resolved.scenes[resolved.scenes.length - 1];
  const activeShot = activeTiming ? shotByScene.get(activeTiming.sceneId) : activePreprod.visualScript[0];

  const progressPct = Math.min(100, Math.round((frame / Math.max(1, durationInFrames - 1)) * 100));

  return (
    <AbsoluteFill style={{ backgroundColor: '#090D16' }}>
      <TransitionSeries>
        {resolved.spec.scenes.map((scene, idx) => {
          const isLast = idx === resolved.spec.scenes.length - 1;
          const timing = resolved.scenes[idx]!;
          const shot = shotByScene.get(scene.id) ?? activePreprod.visualScript[idx] ?? activePreprod.visualScript[0]!;
          const transFrames = isLast ? 0 : Math.max(4, Math.min(10, timing.transitionOutFrames));

          return (
            <React.Fragment key={scene.id}>
              <TransitionSeries.Sequence durationInFrames={timing.durationFrames}>
                <AnimaticShotPanel
                  scene={scene}
                  shot={shot}
                  brand={brand}
                  showDirectorGuides={showDirectorGuides}
                />
              </TransitionSeries.Sequence>
              {!isLast && transFrames > 0 ? (
                <TransitionSeries.Transition
                  presentation={
                    shot.motivatedTransitionOut === 'whip-pan'
                      ? slide({ direction: 'from-right' })
                      : fade()
                  }
                  timing={springTiming({ durationInFrames: transFrames, config: { damping: 200 } })}
                />
              ) : null}
            </React.Fragment>
          );
        })}
      </TransitionSeries>

      {/* Top Director Animatic HUD */}
      <div
        style={{
          position: 'absolute',
          top: 18,
          left: 18,
          right: 18,
          zIndex: 40,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '8px 14px',
          borderRadius: 12,
          backgroundColor: 'rgba(9, 13, 22, 0.86)',
          border: '1px solid rgba(245, 158, 11, 0.5)',
          fontFamily: 'monospace',
          fontSize: 13,
          color: '#F8FAFC',
        }}
      >
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <span style={{ color: '#F59E0B', fontWeight: 800 }}>ANIMATIC</span>
          <span>{activeShot?.shotCode ?? 'SH-01'}</span>
          <span style={{ color: '#94A3B8' }}>
            {activeShot?.shotType.toUpperCase()} · {activeShot?.emotionalBeat.toUpperCase()}
          </span>
        </div>
        <div style={{ color: '#38BDF8', fontWeight: 700 }}>
          {formatTimecode(frame, fps)} · F{String(frame).padStart(4, '0')}
        </div>
      </div>

      {/* Bottom timeline scrub progress */}
      <div
        style={{
          position: 'absolute',
          left: 18,
          right: 18,
          bottom: 14,
          height: 5,
          borderRadius: 99,
          backgroundColor: 'rgba(255,255,255,0.16)',
          zIndex: 40,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            backgroundColor: '#F59E0B',
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

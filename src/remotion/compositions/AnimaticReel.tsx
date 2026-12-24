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

const AnimaticShotPanel: React.FC<{
  scene: StoryboardScene;
  shot: ShotDirectionSpec;
  brand: BrandConfig;
  showDirectorGuides: boolean;
}> = ({ scene, shot, brand, showDirectorGuides }) => {
  const platePath = shot.layeredPlate?.backgroundPath ?? shot.referencePlatePath;
  const cx =
    shot.framingRule === 'rule-of-thirds-left'
      ? '35%'
      : shot.framingRule === 'rule-of-thirds-right'
        ? '65%'
        : '50%';

  return (
    <AbsoluteFill style={{ backgroundColor: shot.colorSwatch.shadow, overflow: 'hidden' }}>
      <CameraRig
        preset={scene.camera.preset}
        intensity={scene.camera.intensity}
        focusX={scene.camera.focusX}
        focusY={scene.camera.focusY}
      >
        {platePath ? (
          <AbsoluteFill>
            <Img
              src={resolvePlateSrc(platePath)}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                filter: 'saturate(0.88) contrast(1.04)',
              }}
            />
            <AbsoluteFill
              style={{
                background:
                  'linear-gradient(180deg, rgba(9,13,22,0.55) 0%, rgba(9,13,22,0.12) 32%, rgba(9,13,22,0.82) 100%)',
              }}
            />
          </AbsoluteFill>
        ) : (
          <AbsoluteFill
            style={{
              background: `linear-gradient(155deg, ${shot.colorSwatch.shadow} 0%, #111827 55%, ${shot.colorSwatch.key}40 100%)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Fast vector blocking silhouette for sketch animatic mode */}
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
        )}
      </CameraRig>

      {/* Rule-of-thirds & framing guide overlay */}
      {showDirectorGuides ? (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'linear-gradient(to right, transparent 33.2%, rgba(148,163,184,0.22) 33.3%, transparent 33.5%, transparent 66.5%, rgba(148,163,184,0.22) 66.6%, transparent 66.8%), linear-gradient(to bottom, transparent 33.2%, rgba(148,163,184,0.22) 33.3%, transparent 33.5%, transparent 66.5%, rgba(148,163,184,0.22) 66.6%, transparent 66.8%)',
            }}
          />
          {/* Focus crosshair */}
          <div
            style={{
              position: 'absolute',
              left: cx,
              top: '44%',
              width: 34,
              height: 34,
              marginLeft: -17,
              marginTop: -17,
              borderRadius: '50%',
              border: `2px solid ${shot.colorSwatch.accent}99`,
            }}
          />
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
          {shot.subjectAction.length > 105
            ? `${shot.subjectAction.slice(0, 104)}…`
            : shot.subjectAction}
        </div>
      </div>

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

  // Re-scale timeline timing into the active animatic FPS (default 15fps)
  const animaticSpec: VideoProjectSpec = {
    ...spec,
    meta: {
      ...spec.meta,
      fps,
    },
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

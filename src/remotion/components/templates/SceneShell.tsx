import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import {
  type SafeZonesSpec,
  type StoryboardScene,
} from '../../../core/schema/storyboard.schema';
import { type VisualStyleDefinition } from '../../theme/visual-styles';
import { AnimatedBackdrop } from '../AnimatedBackdrop';
import { BrandBadge } from '../BrandBadge';
import { CameraRig } from '../camera/CameraRig';
import { DynamicCaptions } from '../captions/DynamicCaptions';
import { AnimatedPath } from '../motion/AnimatedPath';
import { MotionSceneEnvelope } from '../motion/MotionSceneEnvelope';
import { ParallaxLayer } from '../motion/ParallaxLayer';

export interface SceneShellProps {
  scene: StoryboardScene;
  brand: BrandConfig;
  styleDef?: VisualStyleDefinition;
  safeZones?: SafeZonesSpec;
  sceneIndex: number;
  totalScenes: number;
  children: React.ReactNode;
}

const StyleMotifOverlay: React.FC<{
  brand: BrandConfig;
  motif: VisualStyleDefinition['backdropMotif'];
}> = ({ brand, motif }) => {
  if (motif === 'cinema-letterbox') {
    return (
      <>
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 76,
            background: 'linear-gradient(180deg, rgba(0,0,0,0.82), transparent)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: 92,
            background: 'linear-gradient(0deg, rgba(0,0,0,0.88), transparent)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 100,
            left: 52,
            right: 52,
            height: 1,
            backgroundColor: `${brand.colors.accent}44`,
          }}
        />
      </>
    );
  }

  if (motif === 'commercial-slash') {
    return (
      <ParallaxLayer depth={-0.45} driftX={50} driftY={24} style={{ position: 'absolute', inset: 0 }}>
        <div
          style={{
            position: 'absolute',
            top: 240,
            left: -180,
            width: 1450,
            height: 110,
            transform: 'rotate(-14deg)',
            background: `linear-gradient(90deg, ${brand.colors.primary}22, ${brand.colors.accent}18, transparent)`,
          }}
        />
        <div style={{ position: 'absolute', bottom: 320, left: 0 }}>
          <AnimatedPath brand={brand} variant="diagonal" width={1080} height={320} opacity={0.42} />
        </div>
      </ParallaxLayer>
    );
  }

  if (motif === 'data-blueprint') {
    return (
      <ParallaxLayer depth={-0.35} driftX={20} driftY={32} style={{ position: 'absolute', inset: 0 }}>
        <div style={{ position: 'absolute', top: 340, left: 40 }}>
          <AnimatedPath brand={brand} variant="circuit" width={980} height={300} opacity={0.38} />
        </div>
      </ParallaxLayer>
    );
  }

  if (motif === 'storybook-orbs') {
    return (
      <ParallaxLayer depth={-0.5} driftX={36} driftY={36} style={{ position: 'absolute', inset: 0 }}>
        <div style={{ position: 'absolute', top: 260, right: -80 }}>
          <AnimatedPath brand={brand} variant="orbit" width={420} height={420} opacity={0.34} />
        </div>
      </ParallaxLayer>
    );
  }

  // Default CodeArt modern motion graphics geometry
  return (
    <ParallaxLayer depth={-0.4} driftX={32} driftY={28} style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', top: 250, right: -100 }}>
        <AnimatedPath brand={brand} variant="orbit" width={440} height={440} opacity={0.32} />
      </div>
      <div style={{ position: 'absolute', bottom: 270, left: 30 }}>
        <AnimatedPath brand={brand} variant="circuit" width={960} height={280} opacity={0.3} />
      </div>
    </ParallaxLayer>
  );
};

/**
 * Shared 9:16 CodeArt motion studio shell:
 * - Animated multi-depth parallax backdrop + style-specific geometric motifs driven by CameraRig
 * - Choreographed entrance & exit animations via MotionSceneEnvelope
 * - Top brand lockup + segmented multi-scene progress indicator
 * - Strict safe zones + synchronized DynamicCaptions
 */
export const SceneShell: React.FC<SceneShellProps> = ({
  scene,
  brand,
  styleDef,
  safeZones,
  sceneIndex,
  totalScenes,
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const sceneProgress = frame / Math.max(1, durationInFrames - 1);

  const zones = safeZones ?? {
    top: brand.safeZones.top,
    bottom: brand.safeZones.bottom,
    left: brand.safeZones.left,
    right: brand.safeZones.right,
    showGuides: brand.safeZones.showGuidesInDev,
  };

  const particleOffset = interpolate(sceneProgress, [0, 1], [0, -76]);

  return (
    <AbsoluteFill style={{ backgroundColor: brand.colors.background, overflow: 'hidden' }}>
      {/* Camera-controlled depth layer */}
      <CameraRig
        preset={scene.camera.preset}
        intensity={scene.camera.intensity}
        focusX={scene.camera.focusX}
        focusY={scene.camera.focusY}
        enabled={brand.animation.cameraMotion.enabled}
      >
        <AnimatedBackdrop
          brand={{
            ...brand,
            safeZones: {
              ...brand.safeZones,
              top: zones.top,
              bottom: zones.bottom,
              left: zones.left,
              right: zones.right,
              showGuidesInDev: zones.showGuides,
            },
          }}
        />
        <StyleMotifOverlay brand={brand} motif={styleDef?.backdropMotif ?? 'codeart-grid'} />

        {/* Floating bokeh particles with depth */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translateY(${particleOffset.toFixed(1)}px)`,
            pointerEvents: 'none',
          }}
        >
          {[
            { x: 140, y: 420, r: 8, c: brand.colors.primary },
            { x: 890, y: 620, r: 10, c: brand.colors.accent },
            { x: 240, y: 1220, r: 7, c: brand.colors.secondary },
            { x: 840, y: 1420, r: 9, c: brand.colors.primary },
          ].map((pt, i) => (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: pt.x,
                top: pt.y,
                width: pt.r * 2,
                height: pt.r * 2,
                borderRadius: '50%',
                backgroundColor: pt.c,
                opacity: 0.25 + Math.sin(frame / 12 + i * 2) * 0.14,
              }}
            />
          ))}
        </div>
      </CameraRig>

      {/* Safe-zone content container with scene entrance/exit choreography */}
      <MotionSceneEnvelope
        brand={brand}
        entrance={scene.animations?.entrance ?? 'maskSweep'}
        exit={scene.animations?.exit ?? 'fadeOut'}
        speed={scene.animations?.speed ?? 1}
      >
        <AbsoluteFill
          style={{
            paddingTop: Math.max(80, zones.top - 30),
            paddingBottom: zones.bottom + 40,
            paddingLeft: zones.left,
            paddingRight: zones.right,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {/* Top chrome: brand badge + style pill + multi-scene progress indicator */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <BrandBadge brand={brand} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {styleDef ? (
                  <div
                    style={{
                      fontFamily: brand.typography.monoFamily,
                      fontSize: 16,
                      fontWeight: 700,
                      color: brand.colors.accent,
                      padding: '7px 14px',
                      borderRadius: 999,
                      backgroundColor: 'rgba(15, 23, 42, 0.72)',
                      border: `1px solid ${brand.colors.accent}55`,
                    }}
                  >
                    {styleDef.code} · {styleDef.name.split(' ')[0]?.toUpperCase()}
                  </div>
                ) : null}
                <div
                  style={{
                    fontFamily: brand.typography.monoFamily,
                    fontSize: 20,
                    fontWeight: 700,
                    color: brand.colors.textSecondary,
                    padding: '8px 16px',
                    borderRadius: 999,
                    backgroundColor: 'rgba(15, 23, 42, 0.72)',
                    border: `1px solid ${brand.colors.surfaceBorder}`,
                  }}
                >
                  {String(sceneIndex + 1).padStart(2, '0')} / {String(totalScenes).padStart(2, '0')}
                </div>
              </div>
            </div>

            {/* Segmented story progress bar */}
            <div style={{ display: 'flex', gap: 8, width: '100%' }}>
              {Array.from({ length: totalScenes }).map((_, idx) => {
                const fillPct =
                  idx < sceneIndex
                    ? 100
                    : idx === sceneIndex
                      ? Math.round(sceneProgress * 100)
                      : 0;
                return (
                  <div
                    key={idx}
                    style={{
                      flex: 1,
                      height: 5,
                      borderRadius: 999,
                      backgroundColor: 'rgba(148, 163, 184, 0.24)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${fillPct}%`,
                        height: '100%',
                        background: `linear-gradient(90deg, ${brand.colors.primary}, ${brand.colors.accent})`,
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Template main body */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              paddingTop: 20,
              paddingBottom: 20,
              textTransform: styleDef?.uppercaseHeadings ? undefined : undefined,
            }}
          >
            {children}
          </div>
        </AbsoluteFill>
      </MotionSceneEnvelope>

      {/* Synchronized word-by-word captions */}
      {scene.subtitlesEnabled !== false ? (
        <DynamicCaptions wordTimestamps={scene.narration.wordTimestamps} brand={brand} />
      ) : null}
    </AbsoluteFill>
  );
};

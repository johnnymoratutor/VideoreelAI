import React from 'react';
import {
  AbsoluteFill,
  Audio,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import type {
  Cinematic3DProjectSpec,
  ExposureFocus,
  LipSyncFrame,
  Shot3D,
} from '../../core/schemas/scene3d.schema';
import { PhotoStudio3D } from '../three/environments/PhotoStudio3D';
import { StylizedCharacter3D } from '../three/characters/StylizedCharacter3D';
import { Camera3D } from '../three/props/Camera3D';
import { HolographicBoard3D } from '../three/props/HolographicBoard3D';
import { CinemaCamera3D } from '../three/rig/CinemaCamera3D';
import { KineticCaptions3D } from '../three/components/KineticCaptions3D';

export type Cinematic3DReelProps = {
  spec: Cinematic3DProjectSpec;
};

function resolveActiveShot(shots: Shot3D[], currentSec: number): Shot3D {
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    if (s && currentSec >= s.startSec) {
      return s;
    }
  }
  return shots[0]!;
}

/**
 * Dynamically cycles the active exposure control (aperture -> shutter -> iso)
 * inside Shot 2 so the 3D aperture blades and holographic board react to each spoken concept.
 */
function resolveDynamicExposureFocus(
  shot: Shot3D,
  currentSec: number,
): ExposureFocus {
  if (shot.exposureFocus !== 'all') {
    return shot.exposureFocus;
  }
  const rel = Math.max(0, currentSec - shot.startSec);
  const ratio = rel / Math.max(0.1, shot.durationSec);
  if (ratio < 0.36) return 'aperture';
  if (ratio < 0.72) return 'shutter';
  return 'iso';
}

export const Cinematic3DReel: React.FC<Cinematic3DReelProps> = ({ spec }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const currentSec = frame / fps;

  const activeShot = resolveActiveShot(spec.shots, currentSec);
  const exposureFocus = resolveDynamicExposureFocus(activeShot, currentSec);

  const lipSync: LipSyncFrame = spec.audio.lipSyncFrames[frame] ?? {
    open: 0,
    wide: 0.15,
    energy: 0,
  };

  // Determine the frame when the hologram first appears
  const firstHoloShot = spec.shots.find((s) => s.showHologram);
  const holoAppearFrame = firstHoloShot
    ? Math.round(firstHoloShot.startSec * fps)
    : 0;

  // Audio resolution: accept either public/-relative path or staticFile path
  const audioSrc = spec.audio.masterAudioPath
    ? spec.audio.masterAudioPath.startsWith('http')
      ? spec.audio.masterAudioPath
      : staticFile(spec.audio.masterAudioPath.replace(/^public\//, ''))
    : null;

  return (
    <AbsoluteFill style={{ backgroundColor: '#091024' }}>
      <ThreeCanvas
        width={width}
        height={height}
        shadows
        dpr={1}
        camera={{ fov: activeShot.fov, near: 0.1, far: 40, position: activeShot.cameraFrom }}
      >
        <color attach="background" args={['#091024']} />

        {/* Deterministic 3D Cinema Camera Rig */}
        <CinemaCamera3D frame={frame} fps={fps} shot={activeShot} />

        {/* Complete 3D Photo Studio Environment & 3-Point Cinema Lighting */}
        <PhotoStudio3D frame={frame} fps={fps} />

        {/* Articulated 3D Photographer Protagonist */}
        <StylizedCharacter3D
          role={spec.protagonist}
          frame={frame}
          fps={fps}
          position={[0, 0, -0.05]}
          rotationY={0}
          emotion={activeShot.emotion}
          gesture={activeShot.gesture}
          lipSync={lipSync}
          headYawOffset={activeShot.headYawOffset}
          headPitchOffset={activeShot.headPitchOffset}
        />

        {/* Hero 3D Mirrorless/DSLR Camera with Animated 8-Blade Iris */}
        <Camera3D
          frame={frame}
          fps={fps}
          position={activeShot.highlightCameraProp ? [-0.04, 0.22, 1.06] : [-0.42, 0.2, 0.85]}
          rotation={activeShot.highlightCameraProp ? [0.06, 0.22, 0] : [0.04, 0.48, 0]}
          scale={activeShot.highlightCameraProp ? 0.98 : 0.92}
          highlight={activeShot.highlightCameraProp}
          exposureFocus={exposureFocus}
        />

        {/* 3D Holographic Exposure Board (Reference Floating Glass UI) */}
        <HolographicBoard3D
          frame={frame}
          fps={fps}
          visible={activeShot.showHologram}
          appearFrame={holoAppearFrame}
          exposureFocus={exposureFocus}
          position={[0.02, 0.88, 0.62]}
          rotation={[0, -0.06, 0]}
        />
      </ThreeCanvas>

      {/* Top Kinetic Subtitles & Bottom Brand Pill */}
      <KineticCaptions3D
        frame={frame}
        fps={fps}
        captions={spec.captions}
        accentColor={spec.branding.accentColor}
        secondaryAccent={spec.branding.secondaryAccent}
        showBrandEndCard={activeShot.showBrandEndCard}
        brandName={spec.branding.name}
        brandHandle={spec.branding.handle}
        brandTagline={spec.branding.tagline}
      />

      {/* Synchronized V2 Cloned Voice + Ducked Studio Music */}
      {audioSrc && <Audio src={audioSrc} />}
    </AbsoluteFill>
  );
};

import React, { useEffect } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { interpolate, Easing } from 'remotion';
import type { Shot3D } from '../../../core/schemas/scene3d.schema';

export interface CinemaCamera3DProps {
  frame: number;
  fps: number;
  shot: Shot3D;
}

/**
 * Deterministic 3D Cinema Camera Rig synced to Remotion's frame clock.
 * Performs smooth dolly, 3D orbit, angle changes, FOV shifts, and subtle handheld breathing.
 */
export const CinemaCamera3D: React.FC<CinemaCamera3DProps> = ({
  frame,
  fps,
  shot,
}) => {
  const { camera } = useThree();

  const shotStartFrame = Math.round(shot.startSec * fps);
  const shotDurationFrames = Math.max(1, Math.round(shot.durationSec * fps));
  const localFrame = Math.max(0, Math.min(shotDurationFrames, frame - shotStartFrame));

  const progress = interpolate(localFrame, [0, shotDurationFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  const t = frame / fps;
  // Subtle organic cinema-camera micro-breathing (never stiff or static)
  const driftX = Math.sin(t * 0.9) * 0.018;
  const driftY = Math.cos(t * 0.75) * 0.012;

  const camX =
    shot.cameraFrom[0] + (shot.cameraTo[0] - shot.cameraFrom[0]) * progress + driftX;
  const camY =
    shot.cameraFrom[1] + (shot.cameraTo[1] - shot.cameraFrom[1]) * progress + driftY;
  const camZ =
    shot.cameraFrom[2] + (shot.cameraTo[2] - shot.cameraFrom[2]) * progress;

  const lookX =
    shot.lookAtFrom[0] + (shot.lookAtTo[0] - shot.lookAtFrom[0]) * progress;
  const lookY =
    shot.lookAtFrom[1] + (shot.lookAtTo[1] - shot.lookAtFrom[1]) * progress;
  const lookZ =
    shot.lookAtFrom[2] + (shot.lookAtTo[2] - shot.lookAtFrom[2]) * progress;

  // Apply synchronously during render so Remotion captures the exact cut on frame 0 of each shot
  camera.position.set(camX, camY, camZ);
  camera.lookAt(lookX, lookY, lookZ);
  if (camera instanceof THREE.PerspectiveCamera) {
    if (camera.fov !== shot.fov) {
      camera.fov = shot.fov;
      camera.updateProjectionMatrix();
    }
  }

  useEffect(() => {
    camera.position.set(camX, camY, camZ);
    camera.lookAt(lookX, lookY, lookZ);
  }, [camera, camX, camY, camZ, lookX, lookY, lookZ]);

  return null;
};

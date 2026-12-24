import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { type CameraPreset } from '../../../core/schema/storyboard.schema';

export interface CameraRigProps {
  preset: CameraPreset;
  intensity?: number;
  focusX?: number;
  focusY?: number;
  enabled?: boolean;
  children: React.ReactNode;
}

/**
 * Virtual cinematic camera controller supporting zoom, horizontal & vertical panning,
 * Ken Burns, focal-point tracking, and controlled micro-shake with smooth cubic easing.
 */
export const CameraRig: React.FC<CameraRigProps> = ({
  preset,
  intensity = 0.55,
  focusX = 0.5,
  focusY = 0.5,
  enabled = true,
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  if (!enabled || preset === 'static' || intensity <= 0) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  const rawProgress = frame / Math.max(1, durationInFrames - 1);
  const eased = Easing.inOut(Easing.cubic)(rawProgress);
  const k = Math.min(1, Math.max(0, intensity));

  let scale = 1;
  let tx = 0;
  let ty = 0;
  let rotateDeg = 0;

  switch (preset) {
    case 'zoomIn':
      scale = interpolate(eased, [0, 1], [1, 1 + 0.085 * k]);
      ty = interpolate(eased, [0, 1], [12 * k, -10 * k]);
      break;
    case 'zoomOut':
      scale = interpolate(eased, [0, 1], [1 + 0.095 * k, 1]);
      ty = interpolate(eased, [0, 1], [-10 * k, 10 * k]);
      break;
    case 'panLeft':
      scale = 1 + 0.055 * k;
      tx = interpolate(eased, [0, 1], [32 * k, -32 * k]);
      break;
    case 'panRight':
      scale = 1 + 0.055 * k;
      tx = interpolate(eased, [0, 1], [-32 * k, 32 * k]);
      break;
    case 'panUp':
      scale = 1 + 0.055 * k;
      ty = interpolate(eased, [0, 1], [36 * k, -36 * k]);
      break;
    case 'panDown':
      scale = 1 + 0.055 * k;
      ty = interpolate(eased, [0, 1], [-36 * k, 36 * k]);
      break;
    case 'kenBurns':
      scale = interpolate(eased, [0, 1], [1.01, 1 + 0.115 * k]);
      tx = interpolate(eased, [0, 1], [-20 * k, 22 * k]);
      ty = interpolate(eased, [0, 1], [16 * k, -20 * k]);
      rotateDeg = interpolate(eased, [0, 1], [-0.45 * k, 0.45 * k]);
      break;
    case 'focusPoint':
      scale = interpolate(eased, [0, 1], [1, 1 + 0.08 * k]);
      tx = interpolate(eased, [0, 1], [0, (0.5 - focusX) * 64 * k]);
      ty = interpolate(eased, [0, 1], [0, (0.5 - focusY) * 64 * k]);
      break;
    case 'microShake': {
      scale = 1.035;
      const damp = interpolate(rawProgress, [0, 0.35, 1], [1, 0.35, 0.14]);
      tx = Math.sin(frame * 1.35) * 9 * k * damp;
      ty = Math.cos(frame * 1.75) * 7 * k * damp;
      rotateDeg = Math.sin(frame * 1.1) * 0.45 * k * damp;
      break;
    }
    default:
      break;
  }

  return (
    <AbsoluteFill
      style={{
        transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${rotateDeg.toFixed(3)}deg)`,
        transformOrigin: `${(focusX * 100).toFixed(1)}% ${(focusY * 100).toFixed(1)}%`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

import React, { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { interpolate, Easing } from 'remotion';
import type { ExposureFocus } from '../../../core/schemas/scene3d.schema';

export interface HolographicBoard3DProps {
  frame: number;
  fps: number;
  visible: boolean;
  appearFrame: number;
  exposureFocus: ExposureFocus;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Glowing 3D Holographic Exposure Board inspired by the floating cyan glass UI
 * in the reference video. Dynamically highlights Apertura / Velocidad / ISO in sync with narration.
 */
export const HolographicBoard3D: React.FC<HolographicBoard3DProps> = ({
  frame,
  fps,
  visible,
  appearFrame,
  exposureFocus,
  position = [0.46, 0.88, 0.42],
  rotation = [0, -0.22, 0],
}) => {
  const localFrame = Math.max(0, frame - appearFrame);
  const t = frame / fps;

  const enterProgress = visible
    ? interpolate(localFrame, [0, 14], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.back(1.3)),
      })
    : 0;

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 840;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return { canvas: c, texture: tex };
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  // Deterministic redraw per frame onto the CanvasTexture
  if (visible) {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Translucent dark navy glass backing
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, 'rgba(10, 22, 46, 0.94)');
      bgGrad.addColorStop(1, 'rgba(6, 14, 30, 0.96)');
      drawRoundedRect(ctx, 14, 14, W - 28, H - 28, 42);
      ctx.fillStyle = bgGrad;
      ctx.fill();

      // Glowing neon cyan outer border
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#38BDF8';
      ctx.stroke();

      // Inner subtle top highlight
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      drawRoundedRect(ctx, 42, 44, W - 84, 54, 27);
      ctx.fill();

      ctx.fillStyle = '#BAE6FD';
      ctx.font = '700 24px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CONTROL DE LUZ · 3D', W / 2, 79);

      // Main Hero Title
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 44px system-ui, -apple-system, sans-serif';
      ctx.fillText('TRIÁNGULO', W / 2, 160);
      ctx.fillStyle = '#FF6B4A';
      ctx.font = 'italic 900 42px system-ui, -apple-system, sans-serif';
      ctx.fillText('DE EXPOSICIÓN', W / 2, 212);

      const cards: Array<{
        key: 'aperture' | 'shutter' | 'iso';
        title: string;
        value: string;
        desc: string;
        color: string;
        progress: number;
      }> = [
        {
          key: 'aperture',
          title: 'APERTURA',
          value: 'f/1.8',
          desc: 'Luz + Desenfoque de fondo',
          color: '#FF6B4A',
          progress: 0.72 + 0.2 * Math.sin(t * 3.4),
        },
        {
          key: 'shutter',
          title: 'VELOCIDAD',
          value: '1/500 s',
          desc: 'Congela el movimiento',
          color: '#38BDF8',
          progress: 0.8 + 0.14 * Math.cos(t * 4.2),
        },
        {
          key: 'iso',
          title: 'ISO',
          value: 'ISO 400',
          desc: 'Sensibilidad del sensor',
          color: '#FBBF24',
          progress: 0.62 + 0.22 * Math.sin(t * 3.8 + 1.0),
        },
      ];

      cards.forEach((card, index) => {
        const y = 262 + index * 176;
        const isActive =
          exposureFocus === card.key || exposureFocus === 'all';
        const alpha = isActive ? 1 : 0.42;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Card Container
        drawRoundedRect(ctx, 42, y, W - 84, 150, 26);
        ctx.fillStyle = isActive
          ? 'rgba(30, 58, 108, 0.78)'
          : 'rgba(15, 29, 58, 0.55)';
        ctx.fill();
        ctx.lineWidth = isActive ? 5 : 2;
        ctx.strokeStyle = isActive ? card.color : 'rgba(148, 163, 184, 0.35)';
        ctx.stroke();

        // Badge number
        ctx.fillStyle = card.color;
        ctx.beginPath();
        ctx.arc(88, y + 52, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0B1120';
        ctx.font = '900 26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(index + 1), 88, y + 61);

        // Title & Value
        ctx.textAlign = 'left';
        ctx.fillStyle = '#E2E8F0';
        ctx.font = '800 28px system-ui, sans-serif';
        ctx.fillText(card.title, 130, y + 52);

        ctx.textAlign = 'right';
        ctx.fillStyle = card.color;
        ctx.font = '900 34px system-ui, sans-serif';
        ctx.fillText(card.value, W - 68, y + 54);

        // Subtitle
        ctx.textAlign = 'left';
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '500 22px system-ui, sans-serif';
        ctx.fillText(card.desc, 130, y + 88);

        // Live animated exposure progress bar
        const barX = 72;
        const barY = y + 110;
        const barW = W - 144;
        drawRoundedRect(ctx, barX, barY, barW, 18, 9);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fill();

        const fillW = Math.max(24, Math.min(barW, barW * card.progress));
        drawRoundedRect(ctx, barX, barY, fillW, 18, 9);
        ctx.fillStyle = card.color;
        ctx.fill();

        ctx.restore();
      });

      texture.needsUpdate = true;
    }
  }

  if (!visible || enterProgress <= 0.01) {
    return null;
  }

  const floatY = Math.sin(t * 2.0) * 0.025;

  const s = enterProgress * 0.74;

  return (
    <group
      position={[position[0], position[1] + floatY, position[2]]}
      rotation={rotation}
      scale={[s, s, s]}
    >
      {/* Glowing Neon Outer Rim */}
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[1.08, 1.42, 0.035]} />
        <meshStandardMaterial
          color="#0C192F"
          emissive="#38BDF8"
          emissiveIntensity={0.45}
          roughness={0.2}
          metalness={0.5}
        />
      </mesh>

      {/* Main Crisp CanvasTexture Front Display */}
      <mesh position={[0, 0, 0.002]}>
        <planeGeometry args={[1.04, 1.37]} />
        <meshBasicMaterial map={texture} transparent />
      </mesh>

      {/* Sleek Table Stand Base */}
      <mesh position={[0, -0.735, -0.01]}>
        <boxGeometry args={[0.48, 0.04, 0.14]} />
        <meshStandardMaterial color="#1E293B" roughness={0.3} metalness={0.7} />
      </mesh>

      {/* Soft Cyan Ambient Light cast onto nearby camera & studio desk */}
      <pointLight position={[0, 0, 0.35]} intensity={1.1} color="#38BDF8" distance={2.8} />
    </group>
  );
};

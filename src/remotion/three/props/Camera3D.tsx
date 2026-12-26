import React from 'react';
import type { ExposureFocus } from '../../../core/schemas/scene3d.schema';

export interface Camera3DProps {
  frame: number;
  fps: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  highlight?: boolean;
  exposureFocus?: ExposureFocus;
}

/**
 * Hero 3D Mirrorless/DSLR Camera object with an animated 8-blade physical aperture iris,
 * metallic rings, optical glass sheen, shutter release button, and exposure-focus glow.
 */
export const Camera3D: React.FC<Camera3DProps> = ({
  frame,
  fps,
  position = [-0.45, 0.2, 0.72],
  rotation = [0, 0.35, 0],
  scale = 1,
  highlight = false,
  exposureFocus = 'none',
}) => {
  const t = frame / fps;

  // Gently lift & rotate slightly during hero camera showcase shot
  const hoverY = highlight ? 0.06 + Math.sin(t * 2.4) * 0.02 : 0;
  const hoverRotY = highlight ? Math.sin(t * 1.1) * 0.14 : 0;

  // Physical 8-blade aperture animation (wide f/1.8 <-> closed f/16 when highlighting aperture)
  const apertureOpen =
    exposureFocus === 'aperture' || exposureFocus === 'all'
      ? 0.5 + 0.45 * Math.sin(t * 3.4)
      : 0.78;

  // Shutter flash pulse when explaining shutter speed
  const shutterPulse =
    exposureFocus === 'shutter'
      ? Math.pow(Math.max(0, Math.sin(t * 9.5)), 8)
      : 0;

  // Sensor ISO glow pulse when explaining ISO
  const isoGlow =
    exposureFocus === 'iso'
      ? 0.65 + 0.35 * Math.sin(t * 5.0)
      : exposureFocus === 'aperture'
        ? 0.35 + apertureOpen * 0.45
        : 0.18;

  const blades = Array.from({ length: 8 }, (_, idx) => idx);

  return (
    <group
      position={[position[0], position[1] + hoverY, position[2]]}
      rotation={[rotation[0], rotation[1] + hoverRotY, rotation[2]]}
      scale={scale}
    >
      {/* Main Camera Body (matte magnesium alloy) */}
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.56, 0.34, 0.24]} />
        <meshStandardMaterial color="#181C24" roughness={0.42} metalness={0.35} />
      </mesh>

      {/* Right Ergonomic Grip */}
      <mesh position={[-0.24, -0.01, 0.045]} castShadow>
        <boxGeometry args={[0.13, 0.33, 0.26]} />
        <meshStandardMaterial color="#12151C" roughness={0.78} metalness={0.1} />
      </mesh>

      {/* Metallic Brushed Silver Top Plate */}
      <mesh position={[0, 0.185, 0]} castShadow>
        <boxGeometry args={[0.55, 0.045, 0.23]} />
        <meshStandardMaterial color="#94A3B8" roughness={0.28} metalness={0.75} />
      </mesh>

      {/* Pentaprism Viewfinder Housing */}
      <mesh position={[0.02, 0.245, -0.01]} castShadow>
        <boxGeometry args={[0.2, 0.11, 0.2]} />
        <meshStandardMaterial color="#1E2430" roughness={0.38} metalness={0.45} />
      </mesh>

      {/* Hot Shoe Mount */}
      <mesh position={[0.02, 0.305, -0.01]}>
        <boxGeometry args={[0.095, 0.018, 0.095]} />
        <meshStandardMaterial color="#CBD5E1" roughness={0.22} metalness={0.85} />
      </mesh>

      {/* Mode Dial (Top Right) */}
      <mesh position={[0.185, 0.225, -0.01]} castShadow>
        <cylinderGeometry args={[0.048, 0.048, 0.04, 16]} />
        <meshStandardMaterial color="#334155" roughness={0.3} metalness={0.7} />
      </mesh>

      {/* Shutter Release Button (FotoAprendizaje Coral Accent) */}
      <mesh position={[-0.22, 0.225, 0.07]}>
        <cylinderGeometry args={[0.026, 0.028, 0.032, 14]} />
        <meshStandardMaterial
          color="#FF6B4A"
          emissive="#FF6B4A"
          emissiveIntensity={0.35 + shutterPulse * 2.0}
          roughness={0.25}
          metalness={0.3}
        />
      </mesh>

      {/* ================= PRIME 50mm f/1.8 LENS ASSEMBLY ================= */}
      <group position={[0.02, -0.01, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
        {/* Lens Mount Flange */}
        <mesh position={[0, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.145, 0.152, 0.05, 24]} />
          <meshStandardMaterial color="#CBD5E1" roughness={0.25} metalness={0.82} />
        </mesh>

        {/* Main Lens Barrel */}
        <mesh position={[0, 0.13, 0]} castShadow>
          <cylinderGeometry args={[0.138, 0.144, 0.2, 24]} />
          <meshStandardMaterial color="#161A22" roughness={0.45} metalness={0.38} />
        </mesh>

        {/* Knurled Focus Ring */}
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.143, 0.143, 0.085, 24]} />
          <meshStandardMaterial color="#272E3B" roughness={0.72} metalness={0.2} />
        </mesh>

        {/* Signature Pro Golden-Coral Accent Ring */}
        <mesh position={[0, 0.215, 0]}>
          <cylinderGeometry args={[0.141, 0.141, 0.016, 24]} />
          <meshStandardMaterial
            color="#FF6B4A"
            emissive="#FF6B4A"
            emissiveIntensity={highlight ? 0.85 : 0.25}
            roughness={0.25}
            metalness={0.5}
          />
        </mesh>

        {/* Front Lens Hood Rim */}
        <mesh position={[0, 0.248, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.13, 0.014, 10, 28]} />
          <meshStandardMaterial color="#0F131A" roughness={0.35} metalness={0.55} />
        </mesh>

        {/* Inner Optical Backing (glows warm/cyan based on exposure parameter) */}
        <mesh position={[0, 0.195, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.118, 24]} />
          <meshStandardMaterial
            color="#0B1324"
            emissive={exposureFocus === 'iso' ? '#FBBF24' : '#38BDF8'}
            emissiveIntensity={isoGlow + shutterPulse * 3.0}
            roughness={0.1}
            metalness={0.8}
          />
        </mesh>

        {/* REAL 8-BLADE ANIMATED 3D APERTURE IRIS */}
        <group position={[0, 0.222, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          {blades.map((idx) => {
            const angle = (idx / 8) * Math.PI * 2;
            const radius = 0.056 + apertureOpen * 0.05;
            return (
              <mesh
                key={idx}
                position={[Math.cos(angle) * radius, Math.sin(angle) * radius, 0]}
                rotation={[0, 0, angle + 0.55 + (1 - apertureOpen) * 0.45]}
              >
                <boxGeometry args={[0.072, 0.032, 0.008]} />
                <meshStandardMaterial color="#334155" roughness={0.32} metalness={0.75} />
              </mesh>
            );
          })}
        </group>

        {/* Curved Anti-Reflective Optical Front Glass */}
        <mesh position={[0, 0.242, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.122, 24]} />
          <meshPhysicalMaterial
            color="#7DD3FC"
            transparent
            opacity={0.28}
            roughness={0.05}
            metalness={0.2}
          />
        </mesh>
      </group>

      {/* Subtle Flash / Light Burst Ring during Shutter Beat */}
      {shutterPulse > 0.08 && (
        <pointLight
          position={[0.02, 0.02, 0.52]}
          intensity={shutterPulse * 5.5}
          color="#FFF7ED"
          distance={4}
        />
      )}
    </group>
  );
};

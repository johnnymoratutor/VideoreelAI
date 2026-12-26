import React from 'react';

export interface PhotoStudio3DProps {
  frame: number;
  fps: number;
}

const CITY_WINDOWS: Array<{ x: number; y: number; w: number; h: number; warm: boolean }> = [
  { x: -2.4, y: 2.3, w: 0.16, h: 0.24, warm: true },
  { x: -2.05, y: 1.9, w: 0.16, h: 0.24, warm: false },
  { x: -1.65, y: 2.55, w: 0.18, h: 0.26, warm: true },
  { x: -1.2, y: 1.65, w: 0.15, h: 0.22, warm: true },
  { x: -0.75, y: 2.2, w: 0.16, h: 0.24, warm: false },
  { x: 0.68, y: 2.45, w: 0.18, h: 0.24, warm: true },
  { x: 1.15, y: 1.85, w: 0.16, h: 0.24, warm: true },
  { x: 1.62, y: 2.35, w: 0.16, h: 0.24, warm: false },
  { x: 2.08, y: 1.75, w: 0.16, h: 0.26, warm: true },
  { x: 2.45, y: 2.25, w: 0.15, h: 0.22, warm: true },
];

const BOKEH_ORBS: Array<{ x: number; y: number; z: number; r: number; speed: number; color: string }> = [
  { x: -1.3, y: 1.9, z: -1.8, r: 0.055, speed: 0.7, color: '#FBBF24' },
  { x: 1.25, y: 2.1, z: -1.6, r: 0.065, speed: 0.9, color: '#38BDF8' },
  { x: -0.65, y: 2.45, z: -2.1, r: 0.045, speed: 0.6, color: '#FF6B4A' },
  { x: 0.82, y: 1.4, z: -1.9, r: 0.05, speed: 0.85, color: '#FDE68A' },
  { x: 1.55, y: 1.2, z: -1.4, r: 0.04, speed: 1.1, color: '#7DD3FC' },
];

/**
 * Complete 3D Photography Studio Environment with 3-point cinema lighting,
 * studio desk, two glowing 3D softboxes on light stands, and cozy night-studio depth.
 */
export const PhotoStudio3D: React.FC<PhotoStudio3DProps> = ({ frame, fps }) => {
  const t = frame / fps;

  return (
    <group>
      {/* Atmospheric Studio Fog for cinematic depth separation */}
      <fog attach="fog" args={['#091024', 5.5, 14]} />

      {/* ================= 3-POINT CINEMA LIGHTING ================= */}
      {/* Soft ambient hemisphere so shadows look filmic, never flat black */}
      <hemisphereLight args={['#93C5FD', '#1E1B2E', 0.62]} />

      {/* Key Light: Warm studio softbox front-left with soft shadows */}
      <directionalLight
        position={[-2.6, 3.6, 3.2]}
        intensity={2.15}
        color="#FFF1DC"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={12}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0005}
      />

      {/* Rim Light Right: Dramatic cool blue studio edge separation */}
      <directionalLight
        position={[3.0, 2.6, -1.8]}
        intensity={2.2}
        color="#38BDF8"
      />

      {/* Rim Light Left: Warm coral-red silhouette highlight (reference signature!) */}
      <pointLight
        position={[-2.2, 1.7, -1.2]}
        intensity={4.2}
        color="#FF5A36"
        distance={7}
      />

      {/* Gentle Front Fill */}
      <pointLight
        position={[1.4, 1.4, 2.6]}
        intensity={1.1}
        color="#E0F2FE"
        distance={6}
      />

      {/* ================= STUDIO FOREGROUND DESK ================= */}
      <group position={[0, -0.02, 0.65]}>
        {/* Matte Slate/Walnut Studio Desk Top */}
        <mesh position={[0, 0, 0]} receiveShadow>
          <boxGeometry args={[4.4, 0.12, 1.6]} />
          <meshStandardMaterial color="#232234" roughness={0.48} metalness={0.18} />
        </mesh>
        {/* Subtle Glowing Desk Edge Trim */}
        <mesh position={[0, 0.058, 0.79]}>
          <boxGeometry args={[4.4, 0.012, 0.02]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#38BDF8"
            emissiveIntensity={0.4}
          />
        </mesh>
      </group>

      {/* Studio Floor */}
      <mesh position={[0, -1.2, -1]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[18, 18]} />
        <meshStandardMaterial color="#0D1326" roughness={0.75} metalness={0.15} />
      </mesh>

      {/* ================= LEFT 3D STUDIO SOFTBOX (WARM KEY) ================= */}
      <group position={[-1.08, 0.92, -1.55]} rotation={[0, 0.42, 0]}>
        {/* Tripod Stand Pole */}
        <mesh position={[0, -1.0, 0]}>
          <cylinderGeometry args={[0.028, 0.038, 2.2, 10]} />
          <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.7} />
        </mesh>
        {/* Softbox Black Outer Housing */}
        <mesh position={[0, 0.45, -0.14]} rotation={[0.12, 0, 0]}>
          <boxGeometry args={[0.72, 0.92, 0.24]} />
          <meshStandardMaterial color="#111622" roughness={0.75} />
        </mesh>
        {/* Glowing Warm White Diffuser Front */}
        <mesh position={[0, 0.45, 0.01]} rotation={[0.12, 0, 0]}>
          <planeGeometry args={[0.64, 0.84]} />
          <meshStandardMaterial
            color="#FFF7ED"
            emissive="#FDBA74"
            emissiveIntensity={1.65}
          />
        </mesh>
      </group>

      {/* ================= RIGHT 3D STUDIO SOFTBOX (COOL CYAN RIM) ================= */}
      <group position={[1.12, 1.0, -1.65]} rotation={[0, -0.4, 0]}>
        {/* Tripod Stand Pole */}
        <mesh position={[0, -1.05, 0]}>
          <cylinderGeometry args={[0.028, 0.038, 2.3, 10]} />
          <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.7} />
        </mesh>
        {/* Softbox Outer Housing */}
        <mesh position={[0, 0.42, -0.14]} rotation={[0.1, 0, 0]}>
          <boxGeometry args={[0.66, 0.88, 0.24]} />
          <meshStandardMaterial color="#111622" roughness={0.75} />
        </mesh>
        {/* Glowing Cool Cyan Diffuser Front */}
        <mesh position={[0, 0.42, 0.01]} rotation={[0.1, 0, 0]}>
          <planeGeometry args={[0.58, 0.8]} />
          <meshStandardMaterial
            color="#E0F2FE"
            emissive="#38BDF8"
            emissiveIntensity={1.6}
          />
        </mesh>
      </group>

      {/* ================= STUDIO CHAIR BACKREST BEHIND PROTAGONIST ================= */}
      <group position={[0, 0.65, -0.36]}>
        <mesh castShadow>
          <boxGeometry args={[0.82, 1.12, 0.14]} />
          <meshStandardMaterial color="#141824" roughness={0.68} metalness={0.12} />
        </mesh>
        <mesh position={[0, 0.56, 0.02]}>
          <boxGeometry args={[0.52, 0.24, 0.16]} />
          <meshStandardMaterial color="#1E2434" roughness={0.62} />
        </mesh>
      </group>

      {/* ================= STUDIO BACKGROUND DEPTH + NIGHT CITY SKYLINE ================= */}
      {/* Deep Studio Wall */}
      <mesh position={[0, 1.6, -4.5]}>
        <planeGeometry args={[14, 9]} />
        <meshStandardMaterial color="#0A1229" roughness={0.9} />
      </mesh>

      {/* Stylized Distant City Silhouettes (gives cozy evening studio depth) */}
      {[
        { x: -2.2, w: 0.95, h: 3.4 },
        { x: -1.15, w: 0.85, h: 2.9 },
        { x: 0.0, w: 1.1, h: 3.8 },
        { x: 1.2, w: 0.92, h: 3.2 },
        { x: 2.25, w: 0.95, h: 3.5 },
      ].map((b, i) => (
        <mesh key={i} position={[b.x, b.h / 2 - 0.5, -3.9]}>
          <boxGeometry args={[b.w, b.h, 0.4]} />
          <meshStandardMaterial color="#0E1A3B" roughness={0.85} />
        </mesh>
      ))}

      {/* Warm & Cool Glowing Distant City Windows */}
      {CITY_WINDOWS.map((win, idx) => (
        <mesh key={idx} position={[win.x, win.y, -3.68]}>
          <planeGeometry args={[win.w, win.h]} />
          <meshBasicMaterial
            color={win.warm ? '#FDE68A' : '#7DD3FC'}
            transparent
            opacity={0.78}
          />
        </mesh>
      ))}

      {/* Floating Subtle Bokeh Light Orbs (enhance 3D parallax during camera movement) */}
      {BOKEH_ORBS.map((orb, idx) => (
        <mesh
          key={idx}
          position={[
            orb.x + Math.sin(t * orb.speed + idx) * 0.08,
            orb.y + Math.cos(t * orb.speed * 0.8 + idx) * 0.07,
            orb.z,
          ]}
        >
          <sphereGeometry args={[orb.r, 12, 12]} />
          <meshBasicMaterial color={orb.color} transparent opacity={0.42} />
        </mesh>
      ))}
    </group>
  );
};

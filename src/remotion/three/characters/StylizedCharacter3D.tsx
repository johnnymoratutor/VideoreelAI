import React from 'react';
import { interpolate, Easing } from 'remotion';
import type {
  Character3DRole,
  Emotion3D,
  Gesture3D,
  LipSyncFrame,
} from '../../../core/schemas/scene3d.schema';
import { CHARACTER_3D_PRESETS } from './character-presets';

export interface StylizedCharacter3DProps {
  role: Character3DRole;
  frame: number;
  fps: number;
  position?: [number, number, number];
  rotationY?: number;
  emotion: Emotion3D;
  gesture: Gesture3D;
  lipSync: LipSyncFrame;
  headYawOffset?: number;
  headPitchOffset?: number;
}

// Non-periodic organic blink frame triggers (avoids robotic fixed-interval blinks)
const BLINK_CENTERS = [34, 118, 189, 271, 348, 412, 488, 560];

function computeBlinkAmount(frame: number): number {
  for (const center of BLINK_CENTERS) {
    const dist = Math.abs(frame - center);
    if (dist <= 3.5) {
      return interpolate(dist, [0, 3.5], [1, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.inOut(Easing.quad),
      });
    }
  }
  return 0;
}

function getEyebrowPose(emotion: Emotion3D): {
  leftLift: number;
  rightLift: number;
  leftTilt: number;
  rightTilt: number;
  smileFactor: number;
} {
  switch (emotion) {
    case 'curious':
      return { leftLift: 0.028, rightLift: 0.008, leftTilt: 0.14, rightTilt: -0.05, smileFactor: 0.15 };
    case 'excited':
      return { leftLift: 0.036, rightLift: 0.036, leftTilt: 0.08, rightTilt: -0.08, smileFactor: 0.8 };
    case 'thinking':
      return { leftLift: -0.012, rightLift: 0.02, leftTilt: -0.14, rightTilt: 0.1, smileFactor: 0.0 };
    case 'warm':
      return { leftLift: 0.022, rightLift: 0.022, leftTilt: 0.06, rightTilt: -0.06, smileFactor: 0.92 };
    case 'explaining':
      return { leftLift: 0.016, rightLift: 0.016, leftTilt: 0.05, rightTilt: -0.05, smileFactor: 0.42 };
    default:
      return { leftLift: 0, rightLift: 0, leftTilt: 0, rightTilt: 0, smileFactor: 0.25 };
  }
}

/**
 * Builds a single Wayfarer-style rectangular thick-rimmed eyeglass frame around one lens.
 */
const WayfarerLensFrame: React.FC<{
  x: number;
  frameColor: string;
  side: -1 | 1;
}> = ({ x, frameColor, side }) => (
  <group position={[x, 0, 0]}>
    {/* Top thick Wayfarer brow bar (slight subtle outward wing) */}
    <mesh position={[side * 0.008, 0.072, 0]} rotation={[0, 0, -side * 0.035]}>
      <boxGeometry args={[0.195, 0.026, 0.024]} />
      <meshStandardMaterial color={frameColor} roughness={0.28} metalness={0.25} />
    </mesh>
    {/* Bottom rim */}
    <mesh position={[0, -0.066, 0]}>
      <boxGeometry args={[0.168, 0.02, 0.022]} />
      <meshStandardMaterial color={frameColor} roughness={0.28} metalness={0.25} />
    </mesh>
    {/* Outer vertical rim */}
    <mesh position={[side * 0.088, 0.004, 0]} rotation={[0, 0, side * 0.06]}>
      <boxGeometry args={[0.024, 0.148, 0.024]} />
      <meshStandardMaterial color={frameColor} roughness={0.28} metalness={0.25} />
    </mesh>
    {/* Inner nasal rim */}
    <mesh position={[-side * 0.08, 0.004, 0]} rotation={[0, 0, -side * 0.05]}>
      <boxGeometry args={[0.02, 0.142, 0.022]} />
      <meshStandardMaterial color={frameColor} roughness={0.28} metalness={0.25} />
    </mesh>
    {/* Signature Ray-Ban Meta tiny silver rivet / camera lens dot on outer upper corner */}
    <mesh position={[side * 0.084, 0.066, 0.013]}>
      <cylinderGeometry args={[0.0085, 0.0085, 0.006, 12]} />
      <meshStandardMaterial color="#CBD5E1" roughness={0.18} metalness={0.85} />
    </mesh>
    {/* Subtle anti-reflective glass lens */}
    <mesh position={[0, 0.003, -0.004]}>
      <planeGeometry args={[0.158, 0.128]} />
      <meshPhysicalMaterial
        color="#E0F2FE"
        transparent
        opacity={0.14}
        roughness={0.05}
        metalness={0.12}
      />
    </mesh>
  </group>
);

export const StylizedCharacter3D: React.FC<StylizedCharacter3DProps> = ({
  role,
  frame,
  fps,
  position = [0, 0, 0],
  rotationY = 0,
  emotion,
  gesture,
  lipSync,
  headYawOffset = 0,
  headPitchOffset = 0,
}) => {
  const preset = CHARACTER_3D_PRESETS[role];
  const t = frame / fps;

  // Natural micro-life: breathing, subtle torso sway, vocal energy emphasis
  const breath = Math.sin(t * 2.1) * 0.014;
  const torsoSwayZ = Math.sin(t * 1.05) * 0.022;
  const torsoTurnY = Math.sin(t * 0.72) * 0.035;

  const speechPulse = lipSync.energy;
  const blink = computeBlinkAmount(frame);
  const brow = getEyebrowPose(emotion);

  // Expressive head movement: subtle nod on vocal emphasis + look target offset
  const headYaw = headYawOffset + Math.sin(t * 1.4) * 0.055;
  const headPitch =
    headPitchOffset + Math.sin(t * 2.3) * 0.028 - speechPulse * 0.052;
  const headRoll = Math.sin(t * 0.95 + 0.8) * 0.032 + speechPulse * 0.022;

  // Eye gaze micro-saccades
  const gazeX = Math.sin(t * 0.8) * 0.013 + headYawOffset * 0.02;
  const gazeY = Math.cos(t * 1.1) * 0.007;

  // Articulated arm poses per gesture
  let leftUpperRot: [number, number, number] = [0.2, 0, 0.22];
  let leftForeRot: [number, number, number] = [-0.55, 0, -0.1];
  let rightUpperRot: [number, number, number] = [0.2, 0, -0.22];
  let rightForeRot: [number, number, number] = [-0.55, 0, 0.1];

  const beatWave = Math.sin(t * 4.2);
  const beatWaveSlow = Math.sin(t * 2.4 + 0.7);

  if (gesture === 'explain-open') {
    leftUpperRot = [-0.35 - speechPulse * 0.18, 0.15, 0.34 + beatWaveSlow * 0.08];
    leftForeRot = [-0.88 - speechPulse * 0.2, 0.25, -0.18];
    rightUpperRot = [-0.45 - speechPulse * 0.22, -0.2, -0.36 - beatWave * 0.09];
    rightForeRot = [-0.95 - speechPulse * 0.18, -0.3, 0.22];
  } else if (gesture === 'point-prop') {
    leftUpperRot = [-0.55, 0.38, 0.22];
    leftForeRot = [-0.62, 0.18, -0.05];
    rightUpperRot = [-0.25, -0.1, -0.28];
    rightForeRot = [-0.72, -0.15, 0.1];
  } else if (gesture === 'hold-camera') {
    leftUpperRot = [-0.62, 0.32, 0.18];
    leftForeRot = [-0.82, 0.15, -0.12];
    rightUpperRot = [-0.65, -0.28, -0.18];
    rightForeRot = [-0.85, -0.15, 0.12];
  } else if (gesture === 'count-three') {
    leftUpperRot = [-0.3, 0.12, 0.28];
    leftForeRot = [-0.8, 0.18, -0.12];
    rightUpperRot = [-0.72 - speechPulse * 0.16, -0.25, -0.32 + beatWave * 0.08];
    rightForeRot = [-1.05 - speechPulse * 0.12, -0.15, 0.18];
  } else if (gesture === 'welcome-cta') {
    leftUpperRot = [-0.42 - beatWaveSlow * 0.08, 0.25, 0.42];
    leftForeRot = [-0.82, 0.35, -0.22];
    rightUpperRot = [-0.55 - speechPulse * 0.15, -0.22, -0.42];
    rightForeRot = [-0.92, -0.35, 0.22];
  }

  // Lip-sync mouth geometry scales
  const mouthOpenY = 0.015 + lipSync.open * 0.075;
  const mouthWidthX = 0.12 + lipSync.wide * 0.062 + brow.smileFactor * 0.036;

  const isLeatherJacket = preset.outfitStyle === 'brown-leather-jacket';
  const jacketColor = preset.jacketColor ?? '#6A3B22';
  const jacketDark = '#4B2816';
  const sleeveColor = isLeatherJacket ? jacketColor : preset.shirtColor;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Torso / Upper Body */}
      <group position={[0, breath, 0]} rotation={[0, torsoTurnY, torsoSwayZ]}>
        {/* ================= WARDROBE: BROWN LEATHER JACKET OR CREWNECK ================= */}
        {isLeatherJacket ? (
          <group>
            {/* Unified Tailored Brown Leather Jacket Torso (seamless silhouette, zero protruding blocks!) */}
            <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.325, 0.285, 0.76, 14]} />
              <meshStandardMaterial
                color={jacketColor}
                roughness={0.36}
                metalness={0.14}
                flatShading
              />
            </mesh>

            {/* Structured Brown Leather Shoulders */}
            <mesh position={[0, 0.73, 0]} scale={[1.22, 0.46, 0.84]} castShadow receiveShadow>
              <sphereGeometry args={[0.325, 16, 12]} />
              <meshStandardMaterial
                color={jacketColor}
                roughness={0.36}
                metalness={0.14}
                flatShading
              />
            </mesh>

            {/* Inner Dark Crewneck Tee Strip Flush down Jacket Center Opening */}
            <mesh position={[0, 0.44, 0.22]} castShadow>
              <cylinderGeometry args={[0.115, 0.095, 0.72, 10, 1, false, -0.8, 1.6]} />
              <meshStandardMaterial color={preset.shirtColor} roughness={0.82} />
            </mesh>
            {/* Inner Tee Collar */}
            <mesh position={[0, 0.82, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.132, 0.024, 8, 16]} />
              <meshStandardMaterial color="#0F131B" roughness={0.72} />
            </mesh>

            {/* Sculpted Stand-Up Moto / Biker Leather Collar */}
            <mesh position={[0, 0.84, -0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.17, 0.044, 10, 20, Math.PI * 1.45]} />
              <meshStandardMaterial color={jacketDark} roughness={0.34} metalness={0.16} />
            </mesh>

            {/* Left & Right Tailored Leather Lapels flush against jacket chest */}
            <mesh position={[-0.145, 0.65, 0.282]} rotation={[0.06, 0.34, 0.22]} castShadow>
              <boxGeometry args={[0.1, 0.22, 0.024]} />
              <meshStandardMaterial color={jacketDark} roughness={0.34} metalness={0.18} flatShading />
            </mesh>
            <mesh position={[0.145, 0.65, 0.282]} rotation={[0.06, -0.34, -0.22]} castShadow>
              <boxGeometry args={[0.1, 0.22, 0.024]} />
              <meshStandardMaterial color={jacketDark} roughness={0.34} metalness={0.18} flatShading />
            </mesh>

            {/* Brushed Brass Jacket Zipper Edges framing the dark inner tee */}
            <mesh position={[-0.082, 0.4, 0.305]} rotation={[0, 0.24, 0.03]}>
              <boxGeometry args={[0.015, 0.62, 0.012]} />
              <meshStandardMaterial color="#D4A373" roughness={0.24} metalness={0.82} />
            </mesh>
            <mesh position={[0.082, 0.4, 0.305]} rotation={[0, -0.24, -0.03]}>
              <boxGeometry args={[0.015, 0.62, 0.012]} />
              <meshStandardMaterial color="#D4A373" roughness={0.24} metalness={0.82} />
            </mesh>
            {/* Metallic Chest Pocket Zipper */}
            <mesh position={[0.185, 0.52, 0.275]} rotation={[0, -0.42, 0.08]}>
              <boxGeometry args={[0.11, 0.015, 0.012]} />
              <meshStandardMaterial color="#D4A373" roughness={0.25} metalness={0.8} />
            </mesh>
            {/* Subtle FotoAprendizaje Pin on Left Lapel */}
            <mesh position={[-0.148, 0.62, 0.298]} rotation={[0.06, 0.34, 0.22]}>
              <cylinderGeometry args={[0.02, 0.02, 0.01, 12]} />
              <meshStandardMaterial
                color={preset.shirtAccentColor}
                emissive={preset.shirtAccentColor}
                emissiveIntensity={0.35}
                roughness={0.28}
              />
            </mesh>
          </group>
        ) : (
          <group>
            {/* Main Shirt Chest */}
            <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.31, 0.27, 0.74, 10]} />
              <meshStandardMaterial
                color={preset.shirtColor}
                roughness={0.74}
                metalness={0.05}
                flatShading
              />
            </mesh>
            {/* Sculpted Rounded Shoulders */}
            <mesh position={[0, 0.73, 0]} scale={[1.18, 0.46, 0.78]} castShadow receiveShadow>
              <sphereGeometry args={[0.32, 12, 8]} />
              <meshStandardMaterial
                color={preset.shirtColor}
                roughness={0.72}
                metalness={0.05}
                flatShading
              />
            </mesh>
            {/* Shirt Collar Trim */}
            <mesh position={[0, 0.83, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.135, 0.026, 8, 16]} />
              <meshStandardMaterial color="#111622" roughness={0.68} />
            </mesh>
          </group>
        )}

        {/* Photographer Camera Neck Strap (matching Johnny's real black/red EOS strap!) */}
        {preset.hasCameraStrap && (
          <group>
            <mesh position={[-0.135, 0.64, 0.25]} rotation={[0.2, 0.12, -0.14]}>
              <boxGeometry args={[0.044, 0.44, 0.018]} />
              <meshStandardMaterial color="#14161D" roughness={0.68} />
            </mesh>
            <mesh position={[0.135, 0.64, 0.25]} rotation={[0.2, -0.12, 0.14]}>
              <boxGeometry args={[0.044, 0.44, 0.018]} />
              <meshStandardMaterial color="#14161D" roughness={0.68} />
            </mesh>
            <mesh position={[-0.135, 0.64, 0.261]} rotation={[0.2, 0.12, -0.14]}>
              <boxGeometry args={[0.012, 0.42, 0.004]} />
              <meshStandardMaterial color={preset.shirtAccentColor} roughness={0.45} />
            </mesh>
            <mesh position={[0.135, 0.64, 0.261]} rotation={[0.2, -0.12, 0.14]}>
              <boxGeometry args={[0.012, 0.42, 0.004]} />
              <meshStandardMaterial color={preset.shirtAccentColor} roughness={0.45} />
            </mesh>
          </group>
        )}

        {/* Neck */}
        <mesh position={[0, 0.91, 0.01]} castShadow>
          <cylinderGeometry args={[0.105, 0.125, 0.22, 10]} />
          <meshStandardMaterial color={preset.skinColor} roughness={0.56} flatShading />
        </mesh>

        {/* ================= HEAD GROUP ================= */}
        <group position={[0, 1.25, 0.02]} rotation={[headPitch, headYaw, headRoll]}>
          {/* Sculpted Stylized Low-Poly Cranium (slightly refined oblong proportions matching Johnny) */}
          <mesh scale={[0.88, 1.07, 0.93]} castShadow receiveShadow>
            <icosahedronGeometry args={[0.35, 2]} />
            <meshStandardMaterial
              color={preset.skinColor}
              roughness={0.54}
              metalness={0.02}
              flatShading
            />
          </mesh>

          {/* Ears */}
          <mesh position={[-0.305, -0.01, -0.02]} scale={[0.42, 0.92, 0.62]} castShadow>
            <dodecahedronGeometry args={[0.084, 0]} />
            <meshStandardMaterial color={preset.skinColor} roughness={0.58} flatShading />
          </mesh>
          <mesh position={[0.305, -0.01, -0.02]} scale={[0.42, 0.92, 0.62]} castShadow>
            <dodecahedronGeometry args={[0.084, 0]} />
            <meshStandardMaterial color={preset.skinColor} roughness={0.58} flatShading />
          </mesh>

          {/* Sculpted Nose (slightly fuller stylized nose bridge matching Johnny) */}
          <mesh position={[0, -0.028, 0.334]} rotation={[0.22, 0, 0]} scale={[1.18, 1.0, 1.0]} castShadow>
            <coneGeometry args={[0.052, 0.118, 6]} />
            <meshStandardMaterial color={preset.noseColor} roughness={0.54} flatShading />
          </mesh>

          {/* ================= EYES + CURVED BLINKING EYELIDS ================= */}
          {([-1, 1] as const).map((side) => {
            const x = side * 0.122;
            const blinkScaleY = Math.max(0.08, 1 - blink * 0.92);
            const lidRotX = -0.78 + blink * 1.15;
            return (
              <group key={side} position={[x, 0.044, 0.285]}>
                {/* Eye white sclera */}
                <mesh scale={[1, blinkScaleY, 0.72]}>
                  <sphereGeometry args={[0.064, 16, 14]} />
                  <meshStandardMaterial color="#FAF8F5" roughness={0.2} metalness={0.05} />
                </mesh>
                {/* Iris */}
                <mesh position={[gazeX, gazeY, 0.039]} scale={[1, blinkScaleY, 0.55]}>
                  <sphereGeometry args={[0.035, 14, 12]} />
                  <meshStandardMaterial color={preset.eyeIrisColor} roughness={0.18} />
                </mesh>
                {/* Pupil */}
                <mesh position={[gazeX, gazeY, 0.052]} scale={[1, blinkScaleY, 0.4]}>
                  <sphereGeometry args={[0.019, 12, 10]} />
                  <meshStandardMaterial color="#0A0A0D" roughness={0.08} />
                </mesh>
                {/* Dual bright catchlights */}
                {blink < 0.6 && (
                  <>
                    <mesh position={[gazeX + 0.013, gazeY + 0.015, 0.061]}>
                      <sphereGeometry args={[0.0095, 8, 8]} />
                      <meshBasicMaterial color="#FFFFFF" />
                    </mesh>
                    <mesh position={[gazeX - 0.011, gazeY - 0.009, 0.059]}>
                      <sphereGeometry args={[0.005, 8, 8]} />
                      <meshBasicMaterial color="#E0F2FE" />
                    </mesh>
                  </>
                )}
                {/* Smooth Curved Upper Eyelid Dome */}
                <mesh rotation={[lidRotX, 0, 0]} scale={[1.05, 1.05, 0.8]}>
                  <sphereGeometry
                    args={[0.067, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48]}
                  />
                  <meshStandardMaterial color={preset.noseColor} roughness={0.58} />
                </mesh>
              </group>
            );
          })}

          {/* ================= EXPRESSIVE EYEBROWS ================= */}
          <mesh
            position={[-0.122, 0.148 + brow.leftLift, 0.305]}
            rotation={[0, 0.12, Math.PI / 2 + brow.leftTilt]}
            castShadow
          >
            <capsuleGeometry args={[0.015, 0.086, 4, 8]} />
            <meshStandardMaterial color={preset.eyebrowColor} roughness={0.74} />
          </mesh>
          <mesh
            position={[0.122, 0.148 + brow.rightLift, 0.305]}
            rotation={[0, -0.12, Math.PI / 2 + brow.rightTilt]}
            castShadow
          >
            <capsuleGeometry args={[0.015, 0.086, 4, 8]} />
            <meshStandardMaterial color={preset.eyebrowColor} roughness={0.74} />
          </mesh>

          {/* ================= GLASSES: MATTE-BLACK WAYFARERS OR ROUND ================= */}
          {preset.hasGlasses && preset.glassesStyle === 'wayfarer' && (
            <group position={[0, 0.044, 0.348]}>
              <WayfarerLensFrame x={-0.124} frameColor={preset.glassesColor} side={-1} />
              <WayfarerLensFrame x={0.124} frameColor={preset.glassesColor} side={1} />
              {/* Bold Sculpted Keyhole Bridge */}
              <mesh position={[0, 0.048, 0.004]}>
                <boxGeometry args={[0.095, 0.026, 0.024]} />
                <meshStandardMaterial color={preset.glassesColor} roughness={0.28} metalness={0.25} />
              </mesh>
              {/* Thick Wayfarer Side Temples */}
              <mesh position={[-0.222, 0.044, -0.16]} rotation={[0, 0.2, 0]}>
                <boxGeometry args={[0.022, 0.032, 0.33]} />
                <meshStandardMaterial color={preset.glassesColor} roughness={0.28} metalness={0.25} />
              </mesh>
              <mesh position={[0.222, 0.044, -0.16]} rotation={[0, -0.2, 0]}>
                <boxGeometry args={[0.022, 0.032, 0.33]} />
                <meshStandardMaterial color={preset.glassesColor} roughness={0.28} metalness={0.25} />
              </mesh>
            </group>
          )}

          {preset.hasGlasses && preset.glassesStyle === 'round' && (
            <group position={[0, 0.042, 0.348]}>
              <mesh position={[-0.125, 0, 0]}>
                <torusGeometry args={[0.094, 0.012, 12, 28]} />
                <meshStandardMaterial color={preset.glassesColor} roughness={0.26} metalness={0.68} />
              </mesh>
              <mesh position={[0.125, 0, 0]}>
                <torusGeometry args={[0.094, 0.012, 12, 28]} />
                <meshStandardMaterial color={preset.glassesColor} roughness={0.26} metalness={0.68} />
              </mesh>
              <mesh position={[0, 0.012, 0.002]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.0085, 0.0085, 0.068, 8]} />
                <meshStandardMaterial color={preset.glassesColor} roughness={0.26} metalness={0.68} />
              </mesh>
            </group>
          )}

          {/* ================= HAIR: CRISP SHORT FADE (JOHNNY) OR SWEPT ================= */}
          {preset.hairStyle === 'short-fade' ? (
            <group>
              {/* Clean Close-Cropped Top Hair Cap (smooth contoured barber fade, zero protruding corners) */}
              <mesh position={[0, 0.215, -0.025]} scale={[0.91, 0.57, 0.96]} castShadow>
                <icosahedronGeometry args={[0.355, 2]} />
                <meshStandardMaterial color={preset.hairColor} roughness={0.9} flatShading />
              </mesh>
              {/* Subtle Tapered Temple Fade */}
              <mesh position={[-0.275, 0.12, -0.02]} scale={[0.22, 0.72, 0.75]}>
                <sphereGeometry args={[0.2, 10, 8]} />
                <meshStandardMaterial color="#232026" roughness={0.92} flatShading />
              </mesh>
              <mesh position={[0.275, 0.12, -0.02]} scale={[0.22, 0.72, 0.75]}>
                <sphereGeometry args={[0.2, 10, 8]} />
                <meshStandardMaterial color="#232026" roughness={0.92} flatShading />
              </mesh>
            </group>
          ) : (
            <group>
              <mesh position={[0, 0.22, -0.04]} scale={[1.03, 0.62, 1.04]} castShadow>
                <icosahedronGeometry args={[0.35, 2]} />
                <meshStandardMaterial color={preset.hairColor} roughness={0.78} flatShading />
              </mesh>
              <mesh position={[-0.06, 0.36, 0.14]} rotation={[-0.18, 0.12, -0.2]} scale={[1.25, 0.52, 0.88]} castShadow>
                <dodecahedronGeometry args={[0.17, 1]} />
                <meshStandardMaterial color={preset.hairColor} roughness={0.76} flatShading />
              </mesh>
            </group>
          )}

          {/* ================= BEARD: JOHNNY'S SIGNATURE SALT-AND-PEPPER CHIN BEARD ================= */}
          {preset.hasBeard && preset.beardStyle === 'salt-pepper-chin' && (
            <group position={[0, -0.185 - lipSync.open * 0.014, 0.11]}>
              {/* Neat Dark Lower Jaw Beard Contour */}
              <mesh position={[0, -0.01, -0.01]} scale={[0.96, 0.72, 0.9]} castShadow>
                <dodecahedronGeometry args={[0.248, 2]} />
                <meshStandardMaterial
                  color={preset.beardColor ?? preset.hairColor}
                  roughness={0.88}
                  flatShading
                />
              </mesh>
              {/* Sculpted Tapered Chin Beard Tip (sleek faceted salt-and-pepper charcoal tone) */}
              <mesh position={[0, -0.11, 0.072]} scale={[0.76, 0.58, 0.72]} castShadow>
                <dodecahedronGeometry args={[0.166, 2]} />
                <meshStandardMaterial
                  color="#4C5462"
                  roughness={0.9}
                  flatShading
                />
              </mesh>
              {/* Soft Inner Silver-Grey Salt-and-Pepper Chin Accent flush inside tip */}
              <mesh position={[0, -0.135, 0.115]} scale={[0.52, 0.36, 0.45]}>
                <icosahedronGeometry args={[0.13, 1]} />
                <meshStandardMaterial
                  color="#6B7485"
                  roughness={0.92}
                  flatShading
                />
              </mesh>
              {/* Clean Jawline Side Strips (connecting fade to beard) */}
              <mesh position={[-0.215, 0.085, 0.015]} rotation={[0, 0.18, 0.15]}>
                <boxGeometry args={[0.068, 0.18, 0.17]} />
                <meshStandardMaterial color={preset.beardColor ?? preset.hairColor} roughness={0.9} flatShading />
              </mesh>
              <mesh position={[0.215, 0.085, 0.015]} rotation={[0, -0.18, -0.15]}>
                <boxGeometry args={[0.068, 0.18, 0.17]} />
                <meshStandardMaterial color={preset.beardColor ?? preset.hairColor} roughness={0.9} flatShading />
              </mesh>
              {/* Neat Horizontal Curved Mustache Arch cleanly above Upper Lip */}
              <mesh position={[-0.048, 0.088, 0.224]} rotation={[0, 0.16, Math.PI / 2 + 0.16]}>
                <capsuleGeometry args={[0.014, 0.065, 4, 8]} />
                <meshStandardMaterial color={preset.beardColor ?? preset.hairColor} roughness={0.88} />
              </mesh>
              <mesh position={[0.048, 0.088, 0.224]} rotation={[0, -0.16, Math.PI / 2 - 0.16]}>
                <capsuleGeometry args={[0.014, 0.065, 4, 8]} />
                <meshStandardMaterial color={preset.beardColor ?? preset.hairColor} roughness={0.88} />
              </mesh>
            </group>
          )}

          {/* Smooth Rounded Organic Lip-Sync Mouth */}
          <group position={[0, -0.148, 0.342]}>
            {/* Rounded Oval Mouth Cavity (recessed cleanly behind teeth) */}
            <mesh
              position={[0, 0, -0.006]}
              scale={[
                (mouthWidthX / 0.13) * 0.92,
                Math.max(0.18, (mouthOpenY / 0.065) * 0.76),
                0.28,
              ]}
            >
              <sphereGeometry args={[0.062, 16, 12]} />
              <meshStandardMaterial color="#381014" roughness={0.9} />
            </mesh>
            {/* Clean Bright Smile Upper Teeth sitting cleanly in front of dark cavity */}
            {(lipSync.open > 0.16 || brow.smileFactor > 0.65) && (
              <mesh
                position={[0, mouthOpenY * 0.16, 0.015]}
                rotation={[0, 0, Math.PI / 2]}
                scale={[0.72, mouthWidthX / 0.138, 0.42]}
              >
                <capsuleGeometry args={[0.013, 0.068, 4, 8]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.18} />
              </mesh>
            )}
            {/* Full Rounded Sculpted Upper Lip */}
            <mesh
              position={[0, mouthOpenY * 0.36 + 0.01, 0.018]}
              rotation={[0, 0, Math.PI / 2]}
              scale={[1.05, mouthWidthX / 0.128, 0.8]}
            >
              <capsuleGeometry args={[0.014, 0.076, 6, 10]} />
              <meshStandardMaterial color={preset.lipColor} roughness={0.46} />
            </mesh>
            {/* Full Rounded Sculpted Lower Lip */}
            <mesh
              position={[0, -mouthOpenY * 0.38 - 0.01, 0.018]}
              rotation={[0, 0, Math.PI / 2]}
              scale={[1.15, (mouthWidthX / 0.128) * 0.94, 0.85]}
            >
              <capsuleGeometry args={[0.016, 0.07, 6, 10]} />
              <meshStandardMaterial color={preset.lipColor} roughness={0.44} />
            </mesh>
          </group>
        </group>

        {/* ================= LEFT ARTICULATED ARM (BROWN LEATHER SLEEVE) ================= */}
        <group position={[-0.37, 0.69, 0.02]} rotation={leftUpperRot}>
          <mesh position={[0, -0.15, 0]} castShadow>
            <cylinderGeometry args={[0.102, 0.088, 0.33, 10]} />
            <meshStandardMaterial
              color={sleeveColor}
              roughness={isLeatherJacket ? 0.38 : 0.74}
              metalness={isLeatherJacket ? 0.14 : 0.05}
              flatShading
            />
          </mesh>
          <group position={[0, -0.31, 0]} rotation={leftForeRot}>
            {/* Leather Jacket Forearm Sleeve down to wrist cuff */}
            {isLeatherJacket ? (
              <>
                <mesh position={[0, -0.12, 0]} castShadow>
                  <cylinderGeometry args={[0.082, 0.068, 0.25, 10]} />
                  <meshStandardMaterial color={jacketColor} roughness={0.38} metalness={0.14} flatShading />
                </mesh>
                {/* Stitched Leather Wrist Cuff */}
                <mesh position={[0, -0.245, 0]}>
                  <cylinderGeometry args={[0.072, 0.072, 0.036, 10]} />
                  <meshStandardMaterial color={jacketDark} roughness={0.34} metalness={0.18} />
                </mesh>
              </>
            ) : (
              <mesh position={[0, -0.14, 0]} castShadow>
                <cylinderGeometry args={[0.07, 0.056, 0.28, 8]} />
                <meshStandardMaterial color={preset.skinColor} roughness={0.58} flatShading />
              </mesh>
            )}
            {/* Sculpted Hand + Thumb */}
            <group position={[0, -0.31, 0.02]}>
              <mesh castShadow>
                <boxGeometry args={[0.105, 0.115, 0.055]} />
                <meshStandardMaterial color={preset.skinColor} roughness={0.55} flatShading />
              </mesh>
              <mesh position={[0.065, -0.01, 0.02]} rotation={[0, 0, -0.5]}>
                <boxGeometry args={[0.036, 0.068, 0.036]} />
                <meshStandardMaterial color={preset.skinColor} roughness={0.55} flatShading />
              </mesh>
            </group>
          </group>
        </group>

        {/* ================= RIGHT ARTICULATED ARM (BROWN LEATHER SLEEVE) ================= */}
        <group position={[0.37, 0.69, 0.02]} rotation={rightUpperRot}>
          <mesh position={[0, -0.15, 0]} castShadow>
            <cylinderGeometry args={[0.102, 0.088, 0.33, 10]} />
            <meshStandardMaterial
              color={sleeveColor}
              roughness={isLeatherJacket ? 0.38 : 0.74}
              metalness={isLeatherJacket ? 0.14 : 0.05}
              flatShading
            />
          </mesh>
          <group position={[0, -0.31, 0]} rotation={rightForeRot}>
            {isLeatherJacket ? (
              <>
                <mesh position={[0, -0.12, 0]} castShadow>
                  <cylinderGeometry args={[0.082, 0.068, 0.25, 10]} />
                  <meshStandardMaterial color={jacketColor} roughness={0.38} metalness={0.14} flatShading />
                </mesh>
                <mesh position={[0, -0.245, 0]}>
                  <cylinderGeometry args={[0.072, 0.072, 0.036, 10]} />
                  <meshStandardMaterial color={jacketDark} roughness={0.34} metalness={0.18} />
                </mesh>
              </>
            ) : (
              <mesh position={[0, -0.14, 0]} castShadow>
                <cylinderGeometry args={[0.07, 0.056, 0.28, 8]} />
                <meshStandardMaterial color={preset.skinColor} roughness={0.58} flatShading />
              </mesh>
            )}
            <group position={[0, -0.31, 0.02]}>
              <mesh castShadow>
                <boxGeometry args={[0.105, 0.115, 0.055]} />
                <meshStandardMaterial color={preset.skinColor} roughness={0.55} flatShading />
              </mesh>
              <mesh position={[-0.065, -0.01, 0.02]} rotation={[0, 0, 0.5]}>
                <boxGeometry args={[0.036, 0.068, 0.036]} />
                <meshStandardMaterial color={preset.skinColor} roughness={0.55} flatShading />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};

import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { type StoryboardScene } from '../../../core/schema/storyboard.schema';
import { BrandBadge } from '../BrandBadge';
import { DynamicCaptions } from '../captions/DynamicCaptions';
import { KineticText } from '../motion/KineticText';
import { MotionObject } from '../motion/MotionObject';

export type School3DPreset =
  | 'school3d-boy'
  | 'school3d-friends'
  | 'school3d-shutter'
  | 'school3d-family'
  | 'school3d-collage';

export interface School3DCinemaSceneProps {
  scene: StoryboardScene;
  preset: School3DPreset;
  brand: BrandConfig;
  sceneIndex: number;
  totalScenes: number;
}

/**
 * Foreground volumetric golden dust motes & warm lens flare simulating After Effects 3D particles.
 */
const VolumetricGoldenDust: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = frame / Math.max(1, durationInFrames - 1);

  const motes = [
    { x: 140, y: 360, r: 9, speedY: -120, speedX: 28, op: 0.45 },
    { x: 860, y: 520, r: 14, speedY: -165, speedX: -32, op: 0.34 },
    { x: 310, y: 980, r: 7, speedY: -95, speedX: 22, op: 0.5 },
    { x: 760, y: 1280, r: 18, speedY: -140, speedX: -24, op: 0.25 },
    { x: 210, y: 1460, r: 11, speedY: -110, speedX: 35, op: 0.38 },
    { x: 930, y: 960, r: 8, speedY: -135, speedX: -18, op: 0.44 },
    { x: 520, y: 660, r: 6, speedY: -85, speedX: 16, op: 0.48 },
  ];

  const flareDrift = interpolate(t, [0, 1], [-45, 55]);

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {/* Soft warm anamorphic sunlight bloom */}
      <div
        style={{
          position: 'absolute',
          top: -120,
          right: -120,
          width: 760,
          height: 760,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(253, 224, 71, 0.28) 0%, rgba(245, 158, 11, 0.1) 42%, transparent 72%)',
          transform: `translate(${flareDrift.toFixed(1)}px, ${(flareDrift * 0.4).toFixed(1)}px)`,
        }}
      />

      {/* Multi-depth drifting golden dust particles */}
      {motes.map((m, idx) => {
        const dx = m.x + t * m.speedX + Math.sin(frame / 18 + idx * 1.7) * 14;
        const dy = m.y + t * m.speedY;
        const pulse = m.op * (0.65 + Math.sin(frame / 11 + idx * 2.1) * 0.35);
        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: dx,
              top: dy,
              width: m.r * 2,
              height: m.r * 2,
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(254, 243, 199, 0.95) 0%, rgba(251, 191, 36, 0.35) 55%, transparent 100%)',
              opacity: pulse,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/**
 * Full-bleed 9:16 3D Pixar-style Cinema & After Effects Motion Compositor.
 */
export const School3DCinemaScene: React.FC<School3DCinemaSceneProps> = ({
  scene,
  preset,
  brand,
  sceneIndex,
  totalScenes,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const progress = frame / Math.max(1, durationInFrames - 1);
  const eased = Easing.inOut(Easing.cubic)(progress);

  // Subtle entrance rack-focus settling over first 14 frames
  const rackBlur = interpolate(frame, [0, 14], [4.5, 0], { extrapolateRight: 'clamp' });

  const renderTopChrome = () => (
    <div
      style={{
        position: 'absolute',
        top: 64,
        left: 56,
        right: 56,
        zIndex: 25,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <BrandBadge brand={brand} />
        <div
          style={{
            padding: '7px 16px',
            borderRadius: 999,
            backgroundColor: 'rgba(12, 10, 9, 0.56)',
            border: '1px solid rgba(251, 191, 36, 0.45)',
            color: '#FDE68A',
            fontFamily: brand.typography.monoFamily,
            fontSize: 17,
            fontWeight: 700,
          }}
        >
          {String(sceneIndex + 1).padStart(2, '0')} / {String(totalScenes).padStart(2, '0')}
        </div>
      </div>

      {/* Slim cinema progress bar */}
      <div style={{ display: 'flex', gap: 8 }}>
        {Array.from({ length: totalScenes }).map((_, idx) => {
          const pct = idx < sceneIndex ? 100 : idx === sceneIndex ? Math.round(progress * 100) : 0;
          return (
            <div
              key={idx}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 999,
                backgroundColor: 'rgba(255, 255, 255, 0.22)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #F59E0B, #FEF08A)',
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );

  // SCENE 5: 3D Floating Gallery Collage + Logo + Emotional CTA
  if (preset === 'school3d-collage') {
    const leftIn = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 16, stiffness: 105 } });
    const centerIn = spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 16, stiffness: 105 } });
    const rightIn = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 16, stiffness: 105 } });
    const floatA = Math.sin(frame / 16) * 7;
    const floatB = Math.cos(frame / 18) * 7;
    const cta = scene.cta ?? {
      buttonText: 'FotoAprendizaje. Tu historia también merece ser fotografiada.',
      summaryPoints: ['Retratos naturales', 'Impresión profesional', 'Colegios y graduaciones'],
      website: 'fotoaprendizaje.com',
      handle: '@fotoaprendizaje',
    };

    return (
      <AbsoluteFill
        style={{
          background: 'radial-gradient(circle at 50% 26%, #452915 0%, #1C130E 55%, #0D0907 100%)',
          overflow: 'hidden',
        }}
      >
        {/* Subtle blurred ambient backdrop from courtyard */}
        <AbsoluteFill style={{ opacity: 0.16, filter: 'blur(18px)', transform: 'scale(1.12)' }}>
          <Img
            src={staticFile('school3d/scene2-friends.jpg')}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </AbsoluteFill>

        <VolumetricGoldenDust />
        {renderTopChrome()}

        {/* Main vertical composition inside safe zones */}
        <AbsoluteFill
          style={{
            paddingTop: 185,
            paddingBottom: 355,
            paddingLeft: 64,
            paddingRight: 64,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            textAlign: 'center',
            zIndex: 15,
          }}
        >
          {/* 3D Perspective Floating School Photo Gallery */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: 520,
              perspective: 1200,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Left 3D framed portrait: Lucas */}
            <div
              style={{
                position: 'absolute',
                left: 8,
                width: 315,
                padding: '14px 14px 42px',
                borderRadius: 16,
                backgroundColor: '#FFFDF8',
                boxShadow: '0 26px 56px rgba(0, 0, 0, 0.58)',
                opacity: leftIn,
                transform: `translateY(${(interpolate(leftIn, [0, 1], [80, 18]) + floatA).toFixed(1)}px) rotateY(14deg) rotateZ(-8deg)`,
              }}
            >
              <Img
                src={staticFile('school3d/scene1-boy.jpg')}
                style={{ width: '100%', height: 320, objectFit: 'cover', objectPosition: '50% 25%', borderRadius: 8 }}
              />
            </div>

            {/* Right 3D framed portrait: Lucas Graduation */}
            <div
              style={{
                position: 'absolute',
                right: 8,
                width: 315,
                padding: '14px 14px 42px',
                borderRadius: 16,
                backgroundColor: '#FFFDF8',
                boxShadow: '0 26px 56px rgba(0, 0, 0, 0.58)',
                opacity: rightIn,
                transform: `translateY(${(interpolate(rightIn, [0, 1], [80, 18]) + floatB).toFixed(1)}px) rotateY(-14deg) rotateZ(8deg)`,
              }}
            >
              <Img
                src={staticFile('school3d/lucas-grad-print.jpg')}
                style={{ width: '100%', height: 320, objectFit: 'cover', objectPosition: '50% 20%', borderRadius: 8 }}
              />
            </div>

            {/* Center hero 3D portrait: Sofia */}
            <div
              style={{
                position: 'relative',
                zIndex: 6,
                width: 350,
                padding: '16px 16px 52px',
                borderRadius: 18,
                backgroundColor: '#FFFDF8',
                boxShadow: '0 34px 72px rgba(0, 0, 0, 0.68)',
                opacity: centerIn,
                transform: `translateY(${(interpolate(centerIn, [0, 1], [60, -10]) - floatA * 0.6).toFixed(1)}px) scale(${interpolate(centerIn, [0, 1], [0.88, 1]).toFixed(3)})`,
              }}
            >
              <Img
                src={staticFile('school3d/scene3b-sofia-portrait.jpg')}
                style={{ width: '100%', height: 365, objectFit: 'cover', objectPosition: '50% 20%', borderRadius: 10 }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: 12,
                  left: 18,
                  right: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 19, color: '#451A03' }}>
                  Recuerdos Escolares
                </span>
                <Img src={staticFile(brand.logo.assetPath)} style={{ width: 28, height: 28, borderRadius: 6 }} />
              </div>
            </div>
          </div>

          {/* Headline & Emotional CTA */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22, width: '100%' }}>
            <KineticText
              text={scene.headline}
              brand={brand}
              highlightWords={scene.highlightWords}
              delayFrames={10}
              fontSize={58}
              align="center"
            />

            <MotionObject brand={brand} animationIn="popScale" idleMotion="pulse" delayFrames={24} style={{ width: '100%' }}>
              <div
                style={{
                  padding: '26px 32px',
                  borderRadius: 24,
                  background: 'linear-gradient(90deg, #F59E0B, #FDE68A)',
                  color: '#1C1410',
                  fontFamily: brand.typography.headingFamily,
                  fontWeight: 800,
                  fontSize: 31,
                  lineHeight: 1.24,
                  boxShadow: '0 22px 48px rgba(245, 158, 11, 0.38)',
                }}
              >
                {cta.buttonText}
              </div>
            </MotionObject>

            <MotionObject brand={brand} animationIn="fadeUp" delayFrames={30} style={{ width: '100%' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 26px',
                  borderRadius: 18,
                  backgroundColor: 'rgba(18, 14, 11, 0.78)',
                  border: '1px solid rgba(251, 191, 36, 0.35)',
                }}
              >
                <span style={{ fontFamily: brand.typography.headingFamily, fontWeight: 700, fontSize: 25, color: '#FAF7F2' }}>
                  {cta.website}
                </span>
                <span style={{ fontFamily: brand.typography.monoFamily, fontWeight: 700, fontSize: 23, color: '#FBBF24' }}>
                  {cta.handle}
                </span>
              </div>
            </MotionObject>
          </div>
        </AbsoluteFill>

        {scene.subtitlesEnabled !== false ? (
          <DynamicCaptions wordTimestamps={scene.narration.wordTimestamps} brand={brand} />
        ) : null}
      </AbsoluteFill>
    );
  }

  // SCENE 3: 2-Act Shutter Transition (Live 3D Photographer -> Flash -> 3D Framed Portrait of Sofia)
  if (preset === 'school3d-shutter') {
    const captureFrame = Math.round(durationInFrames * 0.46);
    const isPhotoReady = frame >= captureFrame;
    const flashOpacity = Math.max(0, 1 - Math.abs(frame - captureFrame) / 8) * 0.95;
    const reticleLock = spring({ frame: Math.max(0, frame - 16), fps, config: { damping: 14, stiffness: 160 } });
    const printReveal = spring({
      frame: Math.max(0, frame - captureFrame),
      fps,
      config: { damping: 14, stiffness: 115 },
    });
    const sheenX = interpolate(Math.max(0, frame - captureFrame), [0, 85], [-380, 920]);
    const act1Scale = interpolate(eased, [0, 0.5], [1.03, 1.12], { extrapolateRight: 'clamp' });

    return (
      <AbsoluteFill style={{ backgroundColor: '#120D0A', overflow: 'hidden', perspective: 1400 }}>
        {!isPhotoReady ? (
          /* ACT 1: Full-bleed 3D photographer capturing Sofia */
          <AbsoluteFill
            style={{
              transform: `scale(${act1Scale.toFixed(4)}) translateX(${interpolate(eased, [0, 0.5], [-10, 12], { extrapolateRight: 'clamp' }).toFixed(1)}px)`,
              filter: rackBlur > 0.1 ? `blur(${rackBlur.toFixed(2)}px)` : undefined,
            }}
          >
            <Img
              src={staticFile('school3d/scene3-photographer.jpg')}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />

            {/* Cinema camera viewfinder corners + autofocus lock on Sofia's face */}
            <svg width="1080" height="1920" viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
              <g stroke="#FEF3C7" strokeOpacity="0.7" strokeWidth="4" strokeLinecap="round">
                <path d="M72 340 V280 H132" />
                <path d="M948 280 H1008 V340" />
                <path d="M72 1500 V1560 H132" />
                <path d="M948 1560 H1008 V1500" />
              </g>
              <g
                transform={`translate(760, 880) scale(${interpolate(reticleLock, [0, 1], [1.35, 1]).toFixed(3)})`}
                opacity={reticleLock}
              >
                <path d="M-110 -70 V-110 H-70" stroke="#FBBF24" strokeWidth="6" fill="none" />
                <path d="M70 -110 H110 V-70" stroke="#FBBF24" strokeWidth="6" fill="none" />
                <path d="M-110 70 V110 H-70" stroke="#FBBF24" strokeWidth="6" fill="none" />
                <path d="M70 110 H110 V70" stroke="#FBBF24" strokeWidth="6" fill="none" />
                <rect x="-126" y="-160" width="252" height="36" rx="10" fill="rgba(18, 13, 10, 0.84)" stroke="#FBBF24" strokeWidth="2" />
                <text x="0" y="-136" textAnchor="middle" fill="#FDE68A" fontSize="18" fontWeight="700" fontFamily="monospace">
                  AF-C · 85mm f/1.8
                </text>
              </g>
            </svg>
          </AbsoluteFill>
        ) : (
          /* ACT 2: Elegant 3D-tilted printed portrait reveal over soft bokeh background */
          <AbsoluteFill>
            <AbsoluteFill style={{ filter: 'blur(22px) brightness(0.45)', transform: 'scale(1.15)' }}>
              <Img
                src={staticFile('school3d/scene3-photographer.jpg')}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </AbsoluteFill>

            <AbsoluteFill
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                perspective: 1400,
                paddingTop: 120,
              }}
            >
              <div
                style={{
                  position: 'relative',
                  width: 720,
                  padding: '28px 28px 92px',
                  borderRadius: 22,
                  backgroundColor: '#FFFDF8',
                  boxShadow: '0 40px 85px rgba(0, 0, 0, 0.72)',
                  transform: `scale(${interpolate(printReveal, [0, 1], [0.78, 1.01]).toFixed(4)}) rotateY(${interpolate(printReveal, [0, 1], [22, -4]).toFixed(2)}deg) rotateZ(${interpolate(printReveal, [0, 1], [5, -2.2]).toFixed(2)}deg)`,
                  overflow: 'hidden',
                }}
              >
                <Img
                  src={staticFile('school3d/scene3b-sofia-portrait.jpg')}
                  style={{ width: '100%', height: 830, objectFit: 'cover', borderRadius: 12 }}
                />

                {/* Glossy moving light reflection across print */}
                <div
                  style={{
                    position: 'absolute',
                    top: -60,
                    bottom: -60,
                    left: sheenX,
                    width: 150,
                    transform: 'rotate(20deg)',
                    background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.48), transparent)',
                    pointerEvents: 'none',
                  }}
                />

                <div
                  style={{
                    marginTop: 26,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    color: '#292524',
                  }}
                >
                  <span style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 30 }}>
                    Retrato Escolar · Sofía
                  </span>
                  <span style={{ fontFamily: 'monospace', fontSize: 18, fontWeight: 700, color: '#B45309' }}>
                    FOTOAPRENDIZAJE
                  </span>
                </div>
              </div>
            </AbsoluteFill>
          </AbsoluteFill>
        )}

        {/* Cinematic top/bottom vignette for crisp text readability */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 520,
            background: 'linear-gradient(180deg, rgba(12,9,7,0.88) 0%, rgba(12,9,7,0.45) 62%, transparent 100%)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: 460,
            background: 'linear-gradient(0deg, rgba(12,9,7,0.88) 0%, rgba(12,9,7,0.35) 65%, transparent 100%)',
            pointerEvents: 'none',
          }}
        />

        <VolumetricGoldenDust />
        {renderTopChrome()}

        {/* Editorial Headline in top safe zone */}
        <div
          style={{
            position: 'absolute',
            top: 195,
            left: 64,
            right: 64,
            zIndex: 20,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <KineticText
            text={scene.headline}
            brand={brand}
            highlightWords={scene.highlightWords}
            delayFrames={6}
            fontSize={56}
          />
        </div>

        {/* Optical shutter flash */}
        <AbsoluteFill
          style={{
            backgroundColor: '#FFFBEB',
            opacity: flashOpacity,
            pointerEvents: 'none',
            zIndex: 35,
          }}
        />

        {scene.subtitlesEnabled !== false ? (
          <DynamicCaptions wordTimestamps={scene.narration.wordTimestamps} brand={brand} />
        ) : null}
      </AbsoluteFill>
    );
  }

  // SCENES 1, 2, AND 4: Full-bleed 9:16 3D Pixar plates with 3D perspective camera rig & volumetric lighting
  const plateFile =
    preset === 'school3d-boy'
      ? 'school3d/scene1-boy.jpg'
      : preset === 'school3d-friends'
        ? 'school3d/scene2-friends.jpg'
        : 'school3d/scene4-family-grad.jpg';

  let camScale = 1.03;
  let camX = 0;
  let camY = 0;
  let camRotY = 0;
  let origin = '50% 45%';

  if (preset === 'school3d-boy') {
    // Slow emotional cinema dolly push-in on Lucas
    camScale = interpolate(eased, [0, 1], [1.02, 1.16]);
    camY = interpolate(eased, [0, 1], [18, -16]);
    camRotY = interpolate(eased, [0, 1], [-1.4, 1.4]);
    origin = '50% 44%';
  } else if (preset === 'school3d-friends') {
    // Smooth joyful gimbal glide across the three friends
    camScale = interpolate(eased, [0, 1], [1.08, 1.14]);
    camX = interpolate(eased, [0, 1], [-24, 24]);
    camY = interpolate(eased, [0, 1], [12, -10]);
    camRotY = interpolate(eased, [0, 1], [1.6, -1.6]);
    origin = '50% 52%';
  } else {
    // Tender Ken Burns slow push-in toward mother & graduation photo frame
    camScale = interpolate(eased, [0, 1], [1.02, 1.15]);
    camX = interpolate(eased, [0, 1], [14, -18]);
    camY = interpolate(eased, [0, 1], [16, -20]);
    camRotY = interpolate(eased, [0, 1], [-1.2, 1.2]);
    origin = '58% 60%';
  }

  // Subtle photo session flashes in Scene 2
  const sessionFlash =
    preset === 'school3d-friends'
      ? Math.max(
          Math.max(0, 1 - Math.abs(frame - 68) / 6) * 0.36,
          Math.max(0, 1 - Math.abs(frame - 152) / 6) * 0.32,
        )
      : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: '#120D0A', overflow: 'hidden', perspective: 1400 }}>
      <AbsoluteFill
        style={{
          transform: `translate3d(${camX.toFixed(1)}px, ${camY.toFixed(1)}px, 0) scale(${camScale.toFixed(4)}) rotateY(${camRotY.toFixed(2)}deg)`,
          transformOrigin: origin,
          filter: rackBlur > 0.1 ? `blur(${rackBlur.toFixed(2)}px)` : undefined,
        }}
      >
        <Img
          src={staticFile(plateFile)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </AbsoluteFill>

      {/* Warm cinema gradient top & bottom for effortless editorial legibility */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 540,
          background: 'linear-gradient(180deg, rgba(12,9,7,0.88) 0%, rgba(12,9,7,0.44) 64%, transparent 100%)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 460,
          background: 'linear-gradient(0deg, rgba(12,9,7,0.86) 0%, rgba(12,9,7,0.34) 64%, transparent 100%)',
          pointerEvents: 'none',
        }}
      />

      <VolumetricGoldenDust />

      {sessionFlash > 0 ? (
        <AbsoluteFill style={{ backgroundColor: '#FFFBEB', opacity: sessionFlash, pointerEvents: 'none' }} />
      ) : null}

      {renderTopChrome()}

      {/* Poetic editorial headline safely positioned in top headroom above character faces */}
      <div
        style={{
          position: 'absolute',
          top: 192,
          left: 64,
          right: 64,
          zIndex: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {scene.badge ? (
          <MotionObject brand={brand} animationIn="fadeUp" delayFrames={2}>
            <span
              style={{
                display: 'inline-block',
                padding: '7px 18px',
                borderRadius: 999,
                backgroundColor: 'rgba(18, 13, 10, 0.65)',
                border: '1.5px solid rgba(251, 191, 36, 0.55)',
                color: '#FDE68A',
                fontFamily: brand.typography.monoFamily,
                fontSize: 17,
                fontWeight: 700,
                letterSpacing: 1.8,
              }}
            >
              {scene.badge}
            </span>
          </MotionObject>
        ) : null}

        <KineticText
          text={scene.headline}
          brand={brand}
          highlightWords={scene.highlightWords}
          delayFrames={8}
          fontSize={54}
        />
      </div>

      {scene.subtitlesEnabled !== false ? (
        <DynamicCaptions wordTimestamps={scene.narration.wordTimestamps} brand={brand} />
      ) : null}
    </AbsoluteFill>
  );
};

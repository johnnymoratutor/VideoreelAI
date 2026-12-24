import React from 'react';
import { Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { type CharacterSheet } from '../../../core/schema/storyboard.schema';
import { CharacterRig } from '../characters/CharacterRig';
import { ParallaxLayer } from '../motion/ParallaxLayer';

export type SchoolScenePreset =
  | 'school-portrait-boy'
  | 'school-friends-session'
  | 'school-shutter-transform'
  | 'school-family-treasure'
  | 'school-collage-outro';

export interface SchoolStorySceneProps {
  preset: SchoolScenePreset;
  brand: BrandConfig;
  characters: CharacterSheet[];
}

function getChar(characters: CharacterSheet[], id: string, fallbackIdx = 0): CharacterSheet {
  return (
    characters.find((c) => c.id === id) ??
    characters[fallbackIdx] ?? {
      id,
      name: 'Estudiante',
      role: 'Estudiante escolar',
      appearancePrompt: 'Child in school uniform',
      svgTraits: {
        skinTone: '#EAC09F',
        hairColor: '#2B1E17',
        shirtColor: '#1E3A5F',
        accentColor: '#F59E0B',
        hasGlasses: false,
        hasCameraStrap: false,
        ageGroup: 'child',
        hairStyle: 'short',
        outfit: 'school-uniform',
        tieColor: '#B45309',
        cheekBlush: true,
      },
    }
  );
}

const WarmSunlightOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  const shimmer = 0.22 + Math.sin(frame / 18) * 0.08;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background:
          'radial-gradient(circle at 78% 18%, rgba(253, 224, 71, 0.34) 0%, rgba(245, 158, 11, 0.14) 36%, transparent 72%)',
        opacity: shimmer + 0.55,
        pointerEvents: 'none',
      }}
    />
  );
};

/**
 * Rich, warm, fluidly animated editorial storytelling scenes for FotoAprendizaje School Photography.
 * Reuses the exact CharacterSheet definitions across every scene to guarantee visual consistency.
 */
export const SchoolStoryScene: React.FC<SchoolStorySceneProps> = ({
  preset,
  brand,
  characters,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const lucas = getChar(characters, 'lucas-student', 0);
  const sofia = getChar(characters, 'sofia-student', 1);
  const leo = getChar(characters, 'leo-student', 2);
  const mateo = getChar(characters, 'mateo-photographer', 3);
  const elena = getChar(characters, 'elena-mother', 4);

  // SCENE 1: El recuerdo — Niño en uniforme escolar sonriendo mientras la cámara se acerca suavemente
  if (preset === 'school-portrait-boy') {
    const progress = Easing.inOut(Easing.cubic)(frame / Math.max(1, durationInFrames - 1));
    const slowZoom = interpolate(progress, [0, 1], [1.0, 1.18]);
    const glowY = interpolate(progress, [0, 1], [20, -24]);

    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: 760,
          borderRadius: 34,
          overflow: 'hidden',
          background: 'linear-gradient(160deg, #2D1E14 0%, #4A2F1D 48%, #7C4D2B 100%)',
          border: '2px solid rgba(251, 191, 36, 0.42)',
          boxShadow: '0 28px 60px rgba(0, 0, 0, 0.46)',
        }}
      >
        {/* Warm sunlit school hallway window background */}
        <ParallaxLayer depth={-0.35} driftX={16} driftY={18} style={{ position: 'absolute', inset: 0 }}>
          <svg width="888" height="760" viewBox="0 0 888 760" fill="none">
            <rect x="520" y="54" width="290" height="420" rx="18" fill="#FEF3C7" fillOpacity="0.16" stroke="#FDE68A" strokeOpacity="0.3" strokeWidth="3" />
            <line x1="665" y1="54" x2="665" y2="474" stroke="#FDE68A" strokeOpacity="0.25" strokeWidth="3" />
            <line x1="520" y1="264" x2="810" y2="264" stroke="#FDE68A" strokeOpacity="0.25" strokeWidth="3" />
            {/* Sunbeams */}
            <polygon points="520,54 810,54 440,760 80,760" fill="#FDE68A" fillOpacity="0.09" />
            {/* Soft warm golden bokeh circles */}
            <circle cx="160" cy={190 + glowY} r="72" fill="#FBBF24" fillOpacity="0.16" />
            <circle cx="720" cy={560 - glowY} r="96" fill="#FB923C" fillOpacity="0.18" />
            <circle cx="240" cy={520 + glowY * 0.5} r="44" fill="#FEF08A" fillOpacity="0.14" />
          </svg>
        </ParallaxLayer>

        {/* Lucas slowly zoomed in */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            paddingBottom: 24,
            transform: `scale(${slowZoom.toFixed(4)})`,
            transformOrigin: '50% 42%',
          }}
        >
          <CharacterRig
            character={lucas}
            brand={brand}
            expression="happy"
            lipSyncEnabled={false}
            showBadge={false}
            scale={1.58}
            phaseOffset={4}
          />
        </div>

        <WarmSunlightOverlay />

        {/* Subtle warm cinematic frame corners */}
        <div
          style={{
            position: 'absolute',
            top: 24,
            left: 26,
            padding: '8px 16px',
            borderRadius: 999,
            backgroundColor: 'rgba(28, 20, 16, 0.65)',
            border: '1px solid rgba(251, 191, 36, 0.45)',
            color: '#FDE68A',
            fontFamily: brand.typography.monoFamily,
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          ● RETRATO ESCOLAR · LUZ NATURAL
        </div>
      </div>
    );
  }

  // SCENE 2: La experiencia — Niños compartiendo en el colegio disfrutando una sesión fotográfica
  if (preset === 'school-friends-session') {
    const enterLeft = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 16, stiffness: 120 } });
    const enterCenter = spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 16, stiffness: 120 } });
    const enterRight = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 16, stiffness: 120 } });
    // Gentle joyful studio flash pulse at frame 70 & 145
    const flash1 = Math.max(0, 1 - Math.abs(frame - 74) / 7) * 0.45;
    const flash2 = Math.max(0, 1 - Math.abs(frame - 148) / 7) * 0.4;
    const flashOpacity = Math.max(flash1, flash2);

    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: 760,
          borderRadius: 34,
          overflow: 'hidden',
          background: 'linear-gradient(165deg, #273449 0%, #3E4C5E 35%, #8A5A32 82%, #D97706 100%)',
          border: '2px solid rgba(251, 191, 36, 0.42)',
          boxShadow: '0 28px 60px rgba(0, 0, 0, 0.45)',
        }}
      >
        {/* Warm sunlit school courtyard arches & trees */}
        <ParallaxLayer depth={-0.3} driftX={26} driftY={12} style={{ position: 'absolute', inset: 0 }}>
          <svg width="888" height="760" viewBox="0 0 888 760" fill="none">
            {/* School courtyard warm colonnade */}
            <rect x="0" y="470" width="888" height="290" fill="#1F2937" fillOpacity="0.65" />
            {[80, 320, 560].map((x) => (
              <path
                key={x}
                d={`M${x} 480 V240 A100 100 0 0 1 ${x + 200} 240 V480 Z`}
                fill="#FEF3C7"
                fillOpacity="0.12"
                stroke="#FDE68A"
                strokeOpacity="0.28"
                strokeWidth="3"
              />
            ))}
            {/* Warm sunlit foliage bokeh */}
            <circle cx="120" cy="140" r="95" fill="#10B981" fillOpacity="0.22" />
            <circle cx="770" cy="130" r="110" fill="#FBBF24" fillOpacity="0.24" />
          </svg>
        </ParallaxLayer>

        {/* Three joyful students in school uniform sharing the session */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            paddingBottom: 20,
          }}
        >
          <div
            style={{
              marginRight: -82,
              opacity: enterLeft,
              transform: `translateY(${interpolate(enterLeft, [0, 1], [45, 0])}px)`,
            }}
          >
            <CharacterRig
              character={lucas}
              brand={brand}
              expression="happy"
              lipSyncEnabled={false}
              showBadge={false}
              scale={1.08}
              phaseOffset={12}
            />
          </div>

          <div
            style={{
              zIndex: 4,
              opacity: enterCenter,
              transform: `translateY(${interpolate(enterCenter, [0, 1], [55, 0])}px)`,
            }}
          >
            <CharacterRig
              character={sofia}
              brand={brand}
              expression="excited"
              lipSyncEnabled={false}
              showBadge={false}
              scale={1.2}
              phaseOffset={28}
            />
          </div>

          <div
            style={{
              marginLeft: -82,
              opacity: enterRight,
              transform: `translateY(${interpolate(enterRight, [0, 1], [45, 0])}px)`,
            }}
          >
            <CharacterRig
              character={leo}
              brand={brand}
              expression="happy"
              lipSyncEnabled={false}
              showBadge={false}
              scale={1.06}
              phaseOffset={46}
            />
          </div>
        </div>

        <WarmSunlightOverlay />

        {/* Soft photo session strobe sparkle */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: '#FFFBEB',
            opacity: flashOpacity,
            pointerEvents: 'none',
          }}
        />

        <div
          style={{
            position: 'absolute',
            top: 24,
            right: 26,
            padding: '8px 16px',
            borderRadius: 999,
            backgroundColor: 'rgba(28, 20, 16, 0.72)',
            border: '1px solid rgba(251, 191, 36, 0.45)',
            color: '#FDE68A',
            fontFamily: brand.typography.monoFamily,
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          SESIÓN ESCOLAR EN VIVO
        </div>
      </div>
    );
  }

  // SCENE 3: La fotografía — Fotógrafo preparando cámara -> flash elegante -> retrato terminado enmarcado de Sofía
  if (preset === 'school-shutter-transform') {
    const captureFrame = Math.round(durationInFrames * 0.46);
    const isPhotoReady = frame >= captureFrame;
    const flashOpacity = Math.max(0, 1 - Math.abs(frame - captureFrame) / 8) * 0.92;
    const printReveal = spring({
      frame: Math.max(0, frame - captureFrame),
      fps,
      config: { damping: 14, stiffness: 120 },
    });
    const reticleLock = spring({
      frame: Math.max(0, frame - 18),
      fps,
      config: { damping: 14, stiffness: 170 },
    });
    const sheenX = interpolate(Math.max(0, frame - captureFrame), [0, 75], [-320, 780]);

    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: 760,
          borderRadius: 34,
          overflow: 'hidden',
          background: 'linear-gradient(155deg, #1F1814 0%, #3A261A 55%, #6B4226 100%)',
          border: '2px solid rgba(251, 191, 36, 0.46)',
          boxShadow: '0 28px 60px rgba(0, 0, 0, 0.48)',
        }}
      >
        {!isPhotoReady ? (
          /* ACT 1: Photographer framing Sofia live through viewfinder */
          <div style={{ position: 'absolute', inset: 0 }}>
            <div
              style={{
                position: 'absolute',
                left: -22,
                bottom: 0,
                transform: 'scale(0.95)',
                opacity: 0.95,
              }}
            >
              <CharacterRig
                character={mateo}
                brand={brand}
                expression="happy"
                lipSyncEnabled={false}
                showBadge={false}
                scale={1.08}
                phaseOffset={8}
              />
            </div>

            <div
              style={{
                position: 'absolute',
                right: 34,
                bottom: 16,
              }}
            >
              <CharacterRig
                character={sofia}
                brand={brand}
                expression="happy"
                lipSyncEnabled={false}
                showBadge={false}
                scale={1.25}
                phaseOffset={22}
              />
            </div>

            {/* Live camera viewfinder overlay & autofocus lock on Sofia */}
            <svg width="888" height="760" viewBox="0 0 888 760" style={{ position: 'absolute', inset: 0 }}>
              <g stroke="#FEF3C7" strokeOpacity="0.65" strokeWidth="4" strokeLinecap="round">
                <path d="M36 86 V36 H86" />
                <path d="M802 36 H852 V86" />
                <path d="M36 674 V724 H86" />
                <path d="M802 724 H852 V674" />
              </g>
              <g
                transform={`translate(624, 340) scale(${interpolate(reticleLock, [0, 1], [1.4, 1]).toFixed(3)})`}
                opacity={reticleLock}
              >
                <path d="M-74 -48 V-74 H-48" stroke="#FBBF24" strokeWidth="5" fill="none" />
                <path d="M48 -74 H74 V-48" stroke="#FBBF24" strokeWidth="5" fill="none" />
                <path d="M-74 48 V74 H-48" stroke="#FBBF24" strokeWidth="5" fill="none" />
                <path d="M48 74 H74 V48" stroke="#FBBF24" strokeWidth="5" fill="none" />
                <rect x="-92" y="-114" width="184" height="30" rx="8" fill="#1C1410" fillOpacity="0.88" stroke="#FBBF24" strokeWidth="1.5" />
                <text x="0" y="-94" textAnchor="middle" fill="#FDE68A" fontSize="14" fontWeight="700" fontFamily="monospace">
                  AF-C · RETRATO LISTO
                </text>
              </g>
            </svg>
          </div>
        ) : (
          /* ACT 2: Finished printed school portrait frame revealed smoothly */
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'radial-gradient(circle at 50% 42%, #5A3A24 0%, #1F1713 78%)',
            }}
          >
            <div
              style={{
                position: 'relative',
                width: 530,
                padding: '26px 26px 76px',
                borderRadius: 18,
                backgroundColor: '#FFFDF8',
                boxShadow: '0 34px 70px rgba(0, 0, 0, 0.56)',
                transform: `scale(${interpolate(printReveal, [0, 1], [0.84, 1]).toFixed(4)}) rotate(${interpolate(printReveal, [0, 1], [4, -2.2]).toFixed(2)}deg)`,
                overflow: 'hidden',
              }}
            >
              {/* Inner portrait photograph of Sofia */}
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  height: 500,
                  borderRadius: 10,
                  overflow: 'hidden',
                  background: 'linear-gradient(155deg, #F59E0B 0%, #B45309 45%, #3B2820 100%)',
                  display: 'flex',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                }}
              >
                <WarmSunlightOverlay />
                <CharacterRig
                  character={sofia}
                  brand={brand}
                  expression="happy"
                  lipSyncEnabled={false}
                  showBadge={false}
                  scale={1.34}
                  phaseOffset={22}
                />
              </div>

              {/* Glossy warm light sheen sweeping across finished print */}
              <div
                style={{
                  position: 'absolute',
                  top: -40,
                  bottom: -40,
                  left: sheenX,
                  width: 110,
                  transform: 'rotate(20deg)',
                  background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)',
                  pointerEvents: 'none',
                }}
              />

              {/* Handwritten-style photo footer caption */}
              <div
                style={{
                  marginTop: 22,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  color: '#292524',
                }}
              >
                <span style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 26 }}>
                  Retrato Escolar · Sofía
                </span>
                <span style={{ fontFamily: 'monospace', fontSize: 16, fontWeight: 700, color: '#B45309' }}>
                  FOTOAPRENDIZAJE
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Shutter flash overlay */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: '#FFFBEB',
            opacity: flashOpacity,
            pointerEvents: 'none',
          }}
        />
      </div>
    );
  }

  // SCENE 4: El recuerdo familiar — Madre observando emocionada una foto impresa de su hijo graduándose
  if (preset === 'school-family-treasure') {
    const cardFloat = Math.sin(frame / 16) * 6;
    const printPop = spring({ frame: Math.max(0, frame - 10), fps, config: { damping: 16, stiffness: 110 } });
    const sheenX = interpolate(frame, [0, durationInFrames], [-220, 620]);

    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: 760,
          borderRadius: 34,
          overflow: 'hidden',
          background: 'linear-gradient(160deg, #241914 0%, #442C1F 52%, #78482A 100%)',
          border: '2px solid rgba(251, 191, 36, 0.42)',
          boxShadow: '0 28px 60px rgba(0, 0, 0, 0.48)',
        }}
      >
        <WarmSunlightOverlay />

        {/* Mother (Elena) admiring the print */}
        <div
          style={{
            position: 'absolute',
            left: 14,
            bottom: 12,
          }}
        >
          <CharacterRig
            character={elena}
            brand={brand}
            expression="happy"
            lipSyncEnabled={false}
            showBadge={false}
            scale={1.24}
            phaseOffset={16}
          />
        </div>

        {/* Framed printed graduation photo of Lucas */}
        <div
          style={{
            position: 'absolute',
            right: 40,
            top: 90,
            width: 390,
            padding: '18px 18px 54px',
            borderRadius: 16,
            backgroundColor: '#FFFDF8',
            border: '6px solid #92400E',
            boxShadow: '0 28px 58px rgba(0, 0, 0, 0.52)',
            transform: `translateY(${(interpolate(printPop, [0, 1], [48, 0]) + cardFloat).toFixed(1)}px) rotate(3deg)`,
            opacity: printPop,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: '100%',
              height: 360,
              borderRadius: 8,
              overflow: 'hidden',
              background: 'linear-gradient(155deg, #1E293B 0%, #452B17 65%, #D97706 100%)',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
            }}
          >
            <CharacterRig
              character={lucas}
              brand={brand}
              expression="happy"
              outfitOverride="graduation"
              lipSyncEnabled={false}
              showBadge={false}
              scale={1.0}
              phaseOffset={4}
            />
          </div>

          <div
            style={{
              position: 'absolute',
              top: -30,
              bottom: -30,
              left: sheenX,
              width: 80,
              transform: 'rotate(20deg)',
              background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.45), transparent)',
              pointerEvents: 'none',
            }}
          />

          <div
            style={{
              marginTop: 14,
              textAlign: 'center',
              fontFamily: 'Georgia, serif',
              fontWeight: 700,
              fontSize: 22,
              color: '#451A03',
            }}
          >
            Graduación · Lucas
          </div>
        </div>
      </div>
    );
  }

  // SCENE 5: El cierre — Composición elegante de varias fotografías escolares + logo FotoAprendizaje
  const leftCard = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 16, stiffness: 115 } });
  const centerCard = spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 16, stiffness: 115 } });
  const rightCard = spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 16, stiffness: 115 } });
  const floatA = Math.sin(frame / 16) * 5;
  const floatB = Math.cos(frame / 18) * 5;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: 440,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* Left photo: Lucas portrait */}
      <div
        style={{
          position: 'absolute',
          left: 24,
          width: 260,
          padding: '12px 12px 34px',
          borderRadius: 14,
          backgroundColor: '#FFFDF8',
          boxShadow: '0 22px 44px rgba(0, 0, 0, 0.45)',
          opacity: leftCard,
          transform: `translateY(${(interpolate(leftCard, [0, 1], [60, 12]) + floatA).toFixed(1)}px) rotate(-8deg)`,
        }}
      >
        <div
          style={{
            height: 235,
            borderRadius: 8,
            overflow: 'hidden',
            background: 'linear-gradient(155deg, #3B281B, #9A5B25)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <CharacterRig character={lucas} brand={brand} expression="happy" lipSyncEnabled={false} showBadge={false} scale={0.7} />
        </div>
      </div>

      {/* Right photo: Lucas graduation */}
      <div
        style={{
          position: 'absolute',
          right: 24,
          width: 260,
          padding: '12px 12px 34px',
          borderRadius: 14,
          backgroundColor: '#FFFDF8',
          boxShadow: '0 22px 44px rgba(0, 0, 0, 0.45)',
          opacity: rightCard,
          transform: `translateY(${(interpolate(rightCard, [0, 1], [60, 12]) + floatB).toFixed(1)}px) rotate(8deg)`,
        }}
      >
        <div
          style={{
            height: 235,
            borderRadius: 8,
            overflow: 'hidden',
            background: 'linear-gradient(155deg, #1E293B, #B45309)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <CharacterRig
            character={lucas}
            brand={brand}
            expression="happy"
            outfitOverride="graduation"
            lipSyncEnabled={false}
            showBadge={false}
            scale={0.68}
          />
        </div>
      </div>

      {/* Center hero photo: Sofia finished portrait + FotoAprendizaje logo seal */}
      <div
        style={{
          position: 'relative',
          zIndex: 5,
          width: 295,
          padding: '14px 14px 42px',
          borderRadius: 16,
          backgroundColor: '#FFFDF8',
          boxShadow: '0 30px 60px rgba(0, 0, 0, 0.56)',
          opacity: centerCard,
          transform: `translateY(${(interpolate(centerCard, [0, 1], [50, -6]) - floatA * 0.6).toFixed(1)}px) scale(${interpolate(centerCard, [0, 1], [0.9, 1]).toFixed(3)})`,
        }}
      >
        <div
          style={{
            height: 270,
            borderRadius: 10,
            overflow: 'hidden',
            background: 'linear-gradient(155deg, #D97706, #451A03)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
          }}
        >
          <CharacterRig character={sofia} brand={brand} expression="happy" lipSyncEnabled={false} showBadge={false} scale={0.78} />
        </div>
        <div
          style={{
            position: 'absolute',
            bottom: 8,
            left: 16,
            right: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 16, color: '#451A03' }}>
            Recuerdos Escolares
          </span>
          <Img src={staticFile(brand.logo.assetPath)} style={{ width: 26, height: 26, borderRadius: 6 }} />
        </div>
      </div>
    </div>
  );
};

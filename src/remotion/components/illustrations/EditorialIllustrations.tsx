import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';

export type EditorialIllustrationPreset =
  | 'aperture'
  | 'exposure-triangle'
  | 'golden-hour'
  | 'rule-of-thirds'
  | 'ai-spark'
  | 'ai-workflow'
  | 'school-session'
  | 'retouch-layers';

interface IllustrationProps {
  preset: EditorialIllustrationPreset;
  brand: BrandConfig;
  showRuleOfThirds?: boolean;
  focusLabel?: string;
  compact?: boolean;
}

/**
 * Animated procedural editorial photography illustrations (zero external cost, 60fps smooth).
 * Covers camera optics, exposure triangle, school photography studio workflow,
 * Photoshop frequency-separation retouching, and rule-of-thirds viewfinder.
 */
export const EditorialIllustration: React.FC<IllustrationProps> = ({
  preset,
  brand,
  showRuleOfThirds = true,
  focusLabel = 'AF-C LOCK',
  compact = false,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  if (preset === 'aperture') {
    const rot = interpolate(frame, [0, durationInFrames], [0, 72]);
    const irisBreath = Math.sin(frame / 18);
    const irisScale = interpolate(irisBreath, [-1, 1], [0.84, 1.12]);
    const centerRadius = interpolate(irisBreath, [-1, 1], [19, 34]);
    const fStopLabel = irisBreath > 0.35 ? 'f/1.8' : irisBreath < -0.35 ? 'f/8.0' : 'f/2.8';

    return (
      <svg width={compact ? 320 : 280} height={compact ? 290 : 280} viewBox="0 0 280 280" fill="none">
        <defs>
          <linearGradient id="apGrad" x1="20" y1="20" x2="260" y2="260" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={brand.colors.primary} />
            <stop offset="55%" stopColor={brand.colors.secondary} />
            <stop offset="100%" stopColor={brand.colors.accent} />
          </linearGradient>
          <radialGradient id="apGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={brand.colors.primary} stopOpacity="0.35" />
            <stop offset="100%" stopColor={brand.colors.primary} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="140" cy="140" r="130" fill="url(#apGlow)" />
        <circle
          cx="140"
          cy="140"
          r="118"
          stroke="url(#apGrad)"
          strokeWidth="4.5"
          strokeDasharray="18 10"
          transform={`rotate(${rot.toFixed(2)} 140 140)`}
        />
        <circle
          cx="140"
          cy="140"
          r="94"
          stroke={brand.colors.accent}
          strokeOpacity="0.55"
          strokeWidth="2"
          strokeDasharray="6 8"
          transform={`rotate(${(-rot * 1.2).toFixed(2)} 140 140)`}
        />
        <g transform={`translate(140, 140) scale(${irisScale.toFixed(3)}) rotate(${(-rot * 0.85).toFixed(2)})`}>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <path
              key={deg}
              d="M0 -76 L38 -24 L-12 -16 Z"
              fill={deg % 90 === 0 ? brand.colors.primary : brand.colors.accent}
              fillOpacity="0.38"
              stroke={brand.colors.textPrimary}
              strokeOpacity="0.34"
              strokeWidth="1.5"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle
            cx="0"
            cy="0"
            r={centerRadius.toFixed(1)}
            fill="#090D16"
            stroke={brand.colors.accent}
            strokeWidth="4"
          />
          <polygon points="-7,-11 14,0 -7,11" fill={brand.colors.textPrimary} />
        </g>
        <rect
          x="98"
          y="238"
          width="84"
          height="28"
          rx="9"
          fill="#090D16"
          fillOpacity="0.92"
          stroke={brand.colors.primary}
          strokeWidth="1.5"
        />
        <text
          x="140"
          y="257"
          textAnchor="middle"
          fill={brand.colors.accent}
          fontSize="15"
          fontWeight="800"
          fontFamily="monospace"
        >
          {fStopLabel}
        </text>
      </svg>
    );
  }

  if (preset === 'exposure-triangle') {
    const draw = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 14, stiffness: 110 } });
    const orbit = (frame / 34) % 1;
    const dotX = interpolate(orbit, [0, 0.33, 0.66, 1], [190, 318, 62, 190]);
    const dotY = interpolate(orbit, [0, 0.33, 0.66, 1], [44, 244, 244, 44]);
    const activeVertex = orbit < 0.33 ? 0 : orbit < 0.66 ? 1 : 2;
    const evNeedleX = 190 + Math.sin(frame / 14) * 52;

    return (
      <svg width="380" height="320" viewBox="0 0 380 320" fill="none">
        <defs>
          <linearGradient id="triStroke" x1="60" y1="40" x2="320" y2="250" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={brand.colors.primary} />
            <stop offset="50%" stopColor={brand.colors.secondary} />
            <stop offset="100%" stopColor={brand.colors.accent} />
          </linearGradient>
        </defs>
        <polygon
          points="190,44 318,244 62,244"
          fill={brand.colors.primary}
          fillOpacity="0.12"
          stroke="url(#triStroke)"
          strokeWidth="5"
          strokeDasharray="820"
          strokeDashoffset={interpolate(draw, [0, 1], [820, 0])}
        />
        {/* Orbiting metering pulse with outer halo */}
        <circle cx={dotX} cy={dotY} r="16" fill={brand.colors.accent} fillOpacity="0.24" />
        <circle cx={dotX} cy={dotY} r="9" fill={brand.colors.accent} />

        {/* Vertex 0: Apertura */}
        <g>
          {activeVertex === 0 ? (
            <circle cx="190" cy="44" r={34 + Math.sin(frame / 5) * 4} stroke={brand.colors.primary} strokeOpacity="0.55" strokeWidth="2.5" />
          ) : null}
          <circle cx="190" cy="44" r="26" fill="#0B1220" stroke={brand.colors.primary} strokeWidth="3.5" />
          <text x="190" y="50" textAnchor="middle" fill={brand.colors.textPrimary} fontSize="16" fontWeight="800" fontFamily="monospace">
            f/1.8
          </text>
          <text x="190" y="14" textAnchor="middle" fill={brand.colors.primary} fontSize="13" fontWeight="700" fontFamily="monospace">
            APERTURA
          </text>
        </g>

        {/* Vertex 1: Velocidad */}
        <g>
          {activeVertex === 2 ? (
            <circle cx="62" cy="244" r={34 + Math.sin(frame / 5) * 4} stroke={brand.colors.secondary} strokeOpacity="0.55" strokeWidth="2.5" />
          ) : null}
          <circle cx="62" cy="244" r="26" fill="#0B1220" stroke={brand.colors.secondary} strokeWidth="3.5" />
          <text x="62" y="250" textAnchor="middle" fill={brand.colors.textPrimary} fontSize="14" fontWeight="800" fontFamily="monospace">
            1/250
          </text>
          <text x="62" y="282" textAnchor="middle" fill={brand.colors.textSecondary} fontSize="12" fontWeight="700" fontFamily="monospace">
            VELOCIDAD
          </text>
        </g>

        {/* Vertex 2: ISO */}
        <g>
          {activeVertex === 1 ? (
            <circle cx="318" cy="244" r={34 + Math.sin(frame / 5) * 4} stroke={brand.colors.accent} strokeOpacity="0.55" strokeWidth="2.5" />
          ) : null}
          <circle cx="318" cy="244" r="26" fill="#0B1220" stroke={brand.colors.accent} strokeWidth="3.5" />
          <text x="318" y="250" textAnchor="middle" fill={brand.colors.textPrimary} fontSize="16" fontWeight="800" fontFamily="monospace">
            ISO
          </text>
          <text x="318" y="282" textAnchor="middle" fill={brand.colors.accent} fontSize="12" fontWeight="700" fontFamily="monospace">
            SENSIBILIDAD
          </text>
        </g>

        {/* Live oscillating EV exposure meter bar */}
        <g transform="translate(0, 294)">
          <rect x="82" y="0" width="216" height="22" rx="11" fill="#090D16" stroke={brand.colors.surfaceBorder} strokeWidth="1.5" />
          <text x="98" y="15" fill="#94A3B8" fontSize="11" fontFamily="monospace">-2</text>
          <text x="186" y="15" fill="#34D399" fontSize="11" fontWeight="800" fontFamily="monospace">0 EV</text>
          <text x="274" y="15" fill="#94A3B8" fontSize="11" fontFamily="monospace">+2</text>
          <circle cx={evNeedleX} cy="11" r="6" fill={brand.colors.accent} />
        </g>
      </svg>
    );
  }

  if (preset === 'school-session') {
    const cardPop = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 14, stiffness: 120 } });
    const flashCycle = frame % 75;
    const flashAlpha = flashCycle >= 28 && flashCycle <= 36 ? interpolate(flashCycle, [28, 31, 36], [0, 0.85, 0]) : 0;
    const floatY = Math.sin(frame / 14) * 5;
    const activeTurn = Math.floor((frame / 45) % 3);

    return (
      <svg width="380" height="320" viewBox="0 0 380 320" fill="none">
        <defs>
          <linearGradient id="schoolCardGrad" x1="150" y1="30" x2="355" y2="230" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="100%" stopColor="#FDE68A" />
          </linearGradient>
          <radialGradient id="softboxFlash" cx="24%" cy="35%" r="55%">
            <stop offset="0%" stopColor="#FEF08A" stopOpacity={0.35 + flashAlpha * 0.6} />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Studio softbox light cone */}
        <circle cx="95" cy="115" r="145" fill="url(#softboxFlash)" />

        {/* Studio Softbox + Stand on left */}
        <g transform="translate(22, 42)">
          <line x1="48" y1="110" x2="48" y2="225" stroke="#64748B" strokeWidth="5" strokeLinecap="round" />
          <line x1="48" y1="196" x2="18" y2="232" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
          <line x1="48" y1="196" x2="78" y2="232" stroke="#64748B" strokeWidth="4" strokeLinecap="round" />
          <polygon points="20,26 88,8 88,118 20,98" fill="#1E293B" stroke={brand.colors.accent} strokeWidth="3" />
          <rect x="78" y="14" width="12" height="98" rx="4" fill="#FEF3C7" fillOpacity={0.75 + flashAlpha * 0.25} />
          {/* Camera on mini tripod */}
          <rect x="66" y="154" width="54" height="36" rx="8" fill="#0F172A" stroke={brand.colors.primary} strokeWidth="2.5" />
          <circle cx="96" cy="172" r="11" fill="#1E293B" stroke={brand.colors.accent} strokeWidth="3" />
          <circle cx="96" cy="172" r="4" fill={brand.colors.primary} />
        </g>

        {/* Floating framed school portrait print */}
        <g
          transform={`translate(168, ${(32 + floatY).toFixed(1)}) scale(${interpolate(cardPop, [0, 1], [0.82, 1]).toFixed(3)}) rotate(${(Math.sin(frame / 22) * 2.2).toFixed(2)})`}
        >
          <rect x="0" y="0" width="184" height="214" rx="16" fill="url(#schoolCardGrad)" stroke={brand.colors.accent} strokeWidth="3.5" />
          <rect x="14" y="14" width="156" height="148" rx="10" fill="#1E3A5F" />
          {/* Warm portrait silhouette inside print */}
          <circle cx="92" cy="68" r="26" fill="#E8BC96" />
          <path d="M64 62 C68 34 116 34 120 62 C108 50 76 50 64 62 Z" fill="#1E293B" />
          <path d="M52 162 C56 116 128 116 132 162 Z" fill="#1D4ED8" />
          <path d="M84 120 L92 146 L100 120 Z" fill="#FFFFFF" />
          <rect x="89" y="124" width="6" height="20" fill="#D97706" />
          {/* Shutter glint */}
          <rect x="14" y="14" width="156" height="148" rx="10" fill="#FFFFFF" fillOpacity={flashAlpha * 0.6} />
          <text x="92" y="186" textAnchor="middle" fill="#1E293B" fontSize="13" fontWeight="800" fontFamily="monospace">
            RETRATO ESCOLAR
          </text>
          <text x="92" y="203" textAnchor="middle" fill="#92400E" fontSize="11" fontWeight="700" fontFamily="monospace">
            FINE-ART · LISTO ✓
          </text>
        </g>

        {/* Live animated schedule turns bar at bottom */}
        <g transform="translate(18, 276)">
          {['8:00 · 1.ºA', '8:20 · 1.ºB', '8:40 · 2.ºA'].map((label, idx) => {
            const isActive = idx === activeTurn;
            return (
              <g key={label} transform={`translate(${idx * 116}, 0)`}>
                <rect
                  x="0"
                  y="0"
                  width="108"
                  height="30"
                  rx="9"
                  fill={isActive ? brand.colors.accent : '#0F172A'}
                  stroke={isActive ? '#FEF3C7' : brand.colors.surfaceBorder}
                  strokeWidth="1.5"
                />
                <text
                  x="54"
                  y="19"
                  textAnchor="middle"
                  fill={isActive ? '#090D16' : '#CBD5E1'}
                  fontSize="12"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    );
  }

  if (preset === 'retouch-layers') {
    const scanProgress = (Math.sin(frame / 20) + 1) / 2; // smooth 0..1..0 sweep
    const splitX = Math.round(interpolate(scanProgress, [0, 1], [62, 318]));
    const opacityPct = Math.round(interpolate(Math.sin(frame / 18), [-1, 1], [60, 75]));

    return (
      <svg width="380" height="320" viewBox="0 0 380 320" fill="none">
        <defs>
          <clipPath id="retouchRightClip">
            <rect x={splitX} y="24" width={360 - splitX} height="202" rx="14" />
          </clipPath>
          <linearGradient id="skinBefore" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#D99B78" />
            <stop offset="100%" stopColor="#B87354" />
          </linearGradient>
          <linearGradient id="skinAfter" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F0C2A4" />
            <stop offset="100%" stopColor="#D89E7C" />
          </linearGradient>
        </defs>

        {/* Canvas frame */}
        <rect x="20" y="24" width="340" height="202" rx="16" fill="#0F172A" stroke={brand.colors.primary} strokeWidth="2.5" />

        {/* Left side: Raw / Before */}
        <rect x="26" y="30" width="328" height="190" rx="12" fill="#1E293B" />
        <ellipse cx="190" cy="128" rx="68" ry="78" fill="url(#skinBefore)" />
        {/* Redness blotches on Before side */}
        <circle cx="158" cy="134" r="16" fill="#EF4444" fillOpacity="0.28" />
        <circle cx="220" cy="126" r="14" fill="#EF4444" fillOpacity="0.22" />
        <circle cx="174" cy="108" r="3.5" fill="#7F1D1D" fillOpacity="0.6" />
        <circle cx="204" cy="148" r="3" fill="#7F1D1D" fillOpacity="0.55" />

        {/* Right side (clipped): Natural Frequency Separation Retouch */}
        <g clipPath="url(#retouchRightClip)">
          <rect x="26" y="30" width="328" height="190" rx="12" fill="#0F2937" />
          <ellipse cx="190" cy="128" rx="68" ry="78" fill="url(#skinAfter)" />
          {/* Subtle micro-texture grid symbolizing preserved natural pores */}
          <g opacity="0.22" stroke="#FFFBEB" strokeWidth="1">
            <circle cx="164" cy="126" r="1.5" />
            <circle cx="178" cy="138" r="1.5" />
            <circle cx="206" cy="122" r="1.5" />
            <circle cx="216" cy="140" r="1.5" />
            <circle cx="192" cy="152" r="1.5" />
          </g>
        </g>

        {/* Portrait eyes & smile (always consistent across split) */}
        <circle cx="166" cy="112" r="6" fill="#0F172A" />
        <circle cx="214" cy="112" r="6" fill="#0F172A" />
        <path d="M172 152 Q190 166 208 152" stroke="#5C2D16" strokeWidth="3.5" strokeLinecap="round" />

        {/* Glowing Scanner Beam */}
        <line x1={splitX} y1="22" x2={splitX} y2="228" stroke={brand.colors.accent} strokeWidth="4" />
        <circle cx={splitX} cy="125" r="14" fill="#090D16" stroke={brand.colors.accent} strokeWidth="3" />
        <text x={splitX} y="130" textAnchor="middle" fill={brand.colors.accent} fontSize="12" fontWeight="800" fontFamily="monospace">
          ⇄
        </text>

        {/* Layer badges */}
        <rect x="34" y="38" width="98" height="24" rx="7" fill="#090D16" fillOpacity="0.88" stroke="#F87171" strokeWidth="1.2" />
        <text x="83" y="54" textAnchor="middle" fill="#FCA5A5" fontSize="11" fontWeight="800" fontFamily="monospace">
          ANTES
        </text>
        <rect x="242" y="38" width="104" height="24" rx="7" fill="#090D16" fillOpacity="0.88" stroke="#34D399" strokeWidth="1.2" />
        <text x="294" y="54" textAnchor="middle" fill="#6EE7B7" fontSize="11" fontWeight="800" fontFamily="monospace">
          TEXTURA OK
        </text>

        {/* Bottom Photoshop Frequency Layers Panel */}
        <g transform="translate(20, 240)">
          <rect x="0" y="0" width="164" height="32" rx="9" fill="#0F172A" stroke={brand.colors.primary} strokeWidth="1.5" />
          <text x="82" y="20" textAnchor="middle" fill={brand.colors.primary} fontSize="11.5" fontWeight="800" fontFamily="monospace">
            ALTA · POROS
          </text>
          <rect x="176" y="0" width="164" height="32" rx="9" fill="#0F172A" stroke={brand.colors.accent} strokeWidth="1.5" />
          <text x="258" y="20" textAnchor="middle" fill={brand.colors.accent} fontSize="11.5" fontWeight="800" fontFamily="monospace">
            BAJA · COLOR {opacityPct}%
          </text>
          {/* Live tone curve strip */}
          <rect x="0" y="42" width="340" height="28" rx="9" fill="#090D16" stroke={brand.colors.surfaceBorder} strokeWidth="1.2" />
          <path
            d={`M16 64 Q120 ${(54 + Math.sin(frame / 12) * 7).toFixed(1)} 210 52 T324 46`}
            stroke="#38BDF8"
            strokeWidth="2.8"
            fill="none"
          />
        </g>
      </svg>
    );
  }

  // Default rich golden-hour photographic viewfinder illustration (also used for rule-of-thirds & ai-workflow)
  const gridReveal = spring({ frame: Math.max(0, frame - 10), fps, config: { damping: 18, stiffness: 120 } });
  const reticleLock = spring({ frame: Math.max(0, frame - 22), fps, config: { damping: 14, stiffness: 180 } });
  const sunDrift = interpolate(frame, [0, durationInFrames], [0, -24]);
  const flarePulse = 0.72 + Math.sin(frame / 10) * 0.22;

  return (
    <svg
      width={compact ? 380 : 860}
      height={compact ? 320 : 720}
      viewBox="0 0 860 720"
      fill="none"
    >
      <defs>
        <linearGradient id="skyGold" x1="0" y1="0" x2="860" y2="720" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="48%" stopColor="#1E293B" />
          <stop offset="82%" stopColor="#92400E" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <radialGradient id="sunGlow" cx="68%" cy="36%" r="42%">
          <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#F59E0B" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="0" y="0" width="860" height="720" rx="28" fill="url(#skyGold)" />
      <circle cx="574" cy={240 + sunDrift} r="220" fill="url(#sunGlow)" opacity={flarePulse} />
      <circle cx="574" cy={240 + sunDrift} r="58" fill="#FEF3C7" />

      <path d="M0 490 L190 360 L375 455 L580 325 L860 445 L860 720 L0 720 Z" fill="#1E293B" fillOpacity="0.72" />
      <path d="M0 545 L240 435 L465 520 L690 420 L860 500 L860 720 L0 720 Z" fill="#0F172A" fillOpacity="0.92" />

      <g transform="translate(552, 232)">
        <circle cx="22" cy="36" r="30" fill="#090D16" stroke="#FDE68A" strokeWidth="3.5" />
        <path d="M-24 180 C-20 96 64 96 68 180 Z" fill="#090D16" stroke="#F59E0B" strokeWidth="3" />
        <rect x="34" y="42" width="32" height="22" rx="5" fill="#1E293B" stroke="#38BDF8" strokeWidth="2.5" />
        <circle cx="64" cy="53" r="6" fill="#38BDF8" />
      </g>

      {showRuleOfThirds ? (
        <g opacity={gridReveal * 0.72} stroke="#F8FAFC" strokeWidth="2" strokeDasharray="10 8">
          <line x1="286" y1="0" x2="286" y2="720" />
          <line x1="573" y1="0" x2="573" y2="720" />
          <line x1="0" y1="240" x2="860" y2="240" />
          <line x1="0" y1="480" x2="860" y2="480" />
        </g>
      ) : null}

      <g
        transform={`translate(573, 266) scale(${interpolate(reticleLock, [0, 1], [1.45, 1]).toFixed(3)})`}
        opacity={reticleLock}
      >
        <path d="M-46 -26 V-46 H-26" stroke="#38BDF8" strokeWidth="5" strokeLinecap="round" />
        <path d="M26 -46 H46 V-26" stroke="#38BDF8" strokeWidth="5" strokeLinecap="round" />
        <path d="M-46 26 V46 H-26" stroke="#38BDF8" strokeWidth="5" strokeLinecap="round" />
        <path d="M26 46 H46 V26" stroke="#38BDF8" strokeWidth="5" strokeLinecap="round" />
        <circle cx="0" cy="0" r="6" fill="#F59E0B" />
        <rect x="-78" y="-82" width="156" height="28" rx="8" fill="#090D16" fillOpacity="0.88" stroke="#38BDF8" strokeWidth="1.5" />
        <text x="0" y="-63" textAnchor="middle" fill="#7DD3FC" fontSize="14" fontWeight="700" fontFamily="monospace">
          {focusLabel}
        </text>
      </g>

      <g stroke="#F8FAFC" strokeOpacity="0.65" strokeWidth="4" strokeLinecap="round">
        <path d="M28 66 V28 H66" />
        <path d="M794 28 H832 V66" />
        <path d="M28 654 V692 H66" />
        <path d="M794 692 H832 V654" />
      </g>
    </svg>
  );
};

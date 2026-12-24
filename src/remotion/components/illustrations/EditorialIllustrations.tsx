import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';

interface IllustrationProps {
  preset: 'aperture' | 'exposure-triangle' | 'golden-hour' | 'rule-of-thirds' | 'ai-spark' | 'ai-workflow';
  brand: BrandConfig;
  showRuleOfThirds?: boolean;
  focusLabel?: string;
}

/**
 * Animated procedural editorial photography illustrations (zero external cost, 60fps smooth).
 */
export const EditorialIllustration: React.FC<IllustrationProps> = ({
  preset,
  brand,
  showRuleOfThirds = true,
  focusLabel = 'AF-C LOCK',
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  if (preset === 'aperture') {
    const rot = interpolate(frame, [0, durationInFrames], [0, 48]);
    const pulse = 1 + Math.sin(frame / 12) * 0.04;
    return (
      <svg width="260" height="260" viewBox="0 0 260 260" fill="none">
        <defs>
          <linearGradient id="apGrad" x1="20" y1="20" x2="240" y2="240" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={brand.colors.primary} />
            <stop offset="60%" stopColor={brand.colors.secondary} />
            <stop offset="100%" stopColor={brand.colors.accent} />
          </linearGradient>
        </defs>
        <circle cx="130" cy="130" r="114" stroke="url(#apGrad)" strokeWidth="4" strokeDasharray="16 10" transform={`rotate(${rot} 130 130)`} />
        <circle cx="130" cy="130" r="88" stroke={brand.colors.primary} strokeOpacity="0.45" strokeWidth="2" />
        <g transform={`translate(130, 130) scale(${pulse.toFixed(3)}) rotate(${(-rot * 0.7).toFixed(2)})`}>
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <path
              key={deg}
              d="M0 -68 L36 -20 L-12 -14 Z"
              fill={deg % 120 === 0 ? brand.colors.primary : brand.colors.accent}
              fillOpacity="0.32"
              stroke={brand.colors.textPrimary}
              strokeOpacity="0.28"
              strokeWidth="1.5"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="24" fill="#090D16" stroke={brand.colors.accent} strokeWidth="4" />
          <polygon points="-7,-11 13,0 -7,11" fill={brand.colors.textPrimary} />
        </g>
      </svg>
    );
  }

  if (preset === 'exposure-triangle') {
    const draw = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 16, stiffness: 100 } });
    const orbit = (frame / 36) % 1;
    const dotX = interpolate(orbit, [0, 0.33, 0.66, 1], [190, 318, 62, 190]);
    const dotY = interpolate(orbit, [0, 0.33, 0.66, 1], [44, 260, 260, 44]);

    return (
      <svg width="380" height="320" viewBox="0 0 380 320" fill="none">
        <defs>
          <linearGradient id="triStroke" x1="60" y1="40" x2="320" y2="270" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={brand.colors.primary} />
            <stop offset="50%" stopColor={brand.colors.secondary} />
            <stop offset="100%" stopColor={brand.colors.accent} />
          </linearGradient>
        </defs>
        <polygon
          points="190,44 318,260 62,260"
          fill={brand.colors.primary}
          fillOpacity="0.1"
          stroke="url(#triStroke)"
          strokeWidth="5"
          strokeDasharray="820"
          strokeDashoffset={interpolate(draw, [0, 1], [820, 0])}
        />
        {/* Orbiting metering pulse */}
        <circle cx={dotX} cy={dotY} r="10" fill={brand.colors.accent} />
        {/* Vertex badges */}
        <g>
          <circle cx="190" cy="44" r="26" fill="#0B1220" stroke={brand.colors.primary} strokeWidth="3.5" />
          <text x="190" y="50" textAnchor="middle" fill={brand.colors.textPrimary} fontSize="16" fontWeight="800" fontFamily="monospace">
            f/1.8
          </text>
          <text x="190" y="14" textAnchor="middle" fill={brand.colors.primary} fontSize="14" fontWeight="700" fontFamily="monospace">
            APERTURA
          </text>
        </g>
        <g>
          <circle cx="62" cy="260" r="26" fill="#0B1220" stroke={brand.colors.secondary} strokeWidth="3.5" />
          <text x="62" y="266" textAnchor="middle" fill={brand.colors.textPrimary} fontSize="15" fontWeight="800" fontFamily="monospace">
            1/500
          </text>
          <text x="62" y="304" textAnchor="middle" fill={brand.colors.textSecondary} fontSize="13" fontWeight="700" fontFamily="monospace">
            VELOCIDAD
          </text>
        </g>
        <g>
          <circle cx="318" cy="260" r="26" fill="#0B1220" stroke={brand.colors.accent} strokeWidth="3.5" />
          <text x="318" y="266" textAnchor="middle" fill={brand.colors.textPrimary} fontSize="16" fontWeight="800" fontFamily="monospace">
            ISO
          </text>
          <text x="318" y="304" textAnchor="middle" fill={brand.colors.accent} fontSize="13" fontWeight="700" fontFamily="monospace">
            SENSIBILIDAD
          </text>
        </g>
      </svg>
    );
  }

  // Default rich golden-hour photographic viewfinder illustration (also used for rule-of-thirds & ai-workflow)
  const gridReveal = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 18, stiffness: 120 } });
  const reticleLock = spring({ frame: Math.max(0, frame - 28), fps, config: { damping: 14, stiffness: 180 } });
  const sunDrift = interpolate(frame, [0, durationInFrames], [0, -18]);
  const flarePulse = 0.72 + Math.sin(frame / 10) * 0.22;

  return (
    <svg width="860" height="720" viewBox="0 0 860 720" fill="none">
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

      {/* Photographic sky & golden-hour atmosphere */}
      <rect x="0" y="0" width="860" height="720" rx="28" fill="url(#skyGold)" />
      <circle cx="574" cy={240 + sunDrift} r="220" fill="url(#sunGlow)" opacity={flarePulse} />
      <circle cx="574" cy={240 + sunDrift} r="58" fill="#FEF3C7" />

      {/* Layered mountain depth */}
      <path d="M0 490 L190 360 L375 455 L580 325 L860 445 L860 720 L0 720 Z" fill="#1E293B" fillOpacity="0.72" />
      <path d="M0 545 L240 435 L465 520 L690 420 L860 500 L860 720 L0 720 Z" fill="#0F172A" fillOpacity="0.92" />

      {/* Foreground subject silhouette anchored at right rule-of-thirds intersection (x=573, y=240..520) */}
      <g transform="translate(552, 232)">
        <circle cx="22" cy="36" r="30" fill="#090D16" stroke="#FDE68A" strokeWidth="3.5" />
        <path d="M-24 180 C-20 96 64 96 68 180 Z" fill="#090D16" stroke="#F59E0B" strokeWidth="3" />
        {/* Photographer holding camera */}
        <rect x="34" y="42" width="32" height="22" rx="5" fill="#1E293B" stroke="#38BDF8" strokeWidth="2.5" />
        <circle cx="64" cy="53" r="6" fill="#38BDF8" />
      </g>

      {/* Animated Rule of Thirds overlay */}
      {showRuleOfThirds ? (
        <g opacity={gridReveal * 0.7} stroke="#F8FAFC" strokeWidth="2" strokeDasharray="10 8">
          <line x1="286" y1="0" x2="286" y2="720" />
          <line x1="573" y1="0" x2="573" y2="720" />
          <line x1="0" y1="240" x2="860" y2="240" />
          <line x1="0" y1="480" x2="860" y2="480" />
        </g>
      ) : null}

      {/* Animated Autofocus Lock Reticle on upper-right rule-of-thirds point */}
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

      {/* Camera viewfinder corner brackets */}
      <g stroke="#F8FAFC" strokeOpacity="0.65" strokeWidth="4" strokeLinecap="round">
        <path d="M28 66 V28 H66" />
        <path d="M794 28 H832 V66" />
        <path d="M28 654 V692 H66" />
        <path d="M794 692 H832 V654" />
      </g>
    </svg>
  );
};

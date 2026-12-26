import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import {
  type CharacterExpression,
  type CharacterSheet,
  type WordTimestamp,
} from '../../../core/schema/storyboard.schema';

export interface CharacterRigProps {
  character: CharacterSheet;
  brand: BrandConfig;
  expression?: CharacterExpression;
  lipSyncEnabled?: boolean;
  wordTimestamps?: WordTimestamp[];
  scale?: number;
  showBadge?: boolean;
  /** Optional outfit override (e.g. showing the same child character later in graduation attire). */
  outfitOverride?: CharacterSheet['svgTraits']['outfit'];
  /** Optional deterministic phase offset so multiple characters on screen blink & breathe naturally out of sync. */
  phaseOffset?: number;
}

/**
 * Modular, consistent SVG CharacterRig driven by CharacterSheet:
 * - Supports adult and child proportions, multiple hairstyles, school uniforms, graduation attire, and studio jackets
 * - Natural breathing cycle and deterministic eye blinking
 * - 5 warm facial expressions (neutral, happy, excited, thinking, explaining)
 * - Speech-synchronized lip-sync driven by wordTimestamps
 */
export const CharacterRig: React.FC<CharacterRigProps> = ({
  character,
  brand,
  expression = 'explaining',
  lipSyncEnabled = true,
  wordTimestamps = [],
  scale = 1,
  showBadge = true,
  outfitOverride,
  phaseOffset = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;
  const traits = character.svgTraits;
  const outfit = outfitOverride ?? traits.outfit ?? 'jacket';
  const isChild = traits.ageGroup === 'child';
  const hairStyle = traits.hairStyle ?? 'short';
  const tieColor = traits.tieColor ?? '#B45309';

  const t = frame + phaseOffset;
  const breathY = Math.sin(t / 15) * (isChild ? 2.8 : 3.4);
  const headTilt = Math.sin(t / 24) * 2.1;

  // Deterministic eye blink every ~96 frames (4 frames closed)
  const blinkCycle = t % 96;
  const isBlinking = blinkCycle >= 88 && blinkCycle <= 91;
  const eyeScaleY = isBlinking ? 0.12 : 1;

  // Speech activity check from wordTimestamps
  const isSpeaking =
    lipSyncEnabled &&
    wordTimestamps.some((w) => currentSec >= w.startSec && currentSec <= w.endSec);

  const mouthOpen = isSpeaking
    ? interpolate(Math.abs(Math.sin(t * 0.78)), [0, 1], [4, 14])
    : expression === 'excited'
      ? 9
      : 0;

  const handWave =
    expression === 'explaining' || expression === 'excited' || expression === 'happy'
      ? Math.sin(t / 9) * (isSpeaking ? 13 : 6.5)
      : Math.sin(t / 22) * 2;

  const speechBrowBounce = isSpeaking ? -Math.abs(Math.sin(t / 11)) * 2.6 : 0;
  const eyeGazeX = Math.sin(t / 38) * 1.8;
  const leftBrowY = (expression === 'thinking' ? -4 : expression === 'excited' ? -5 : 0) + speechBrowBounce;
  const rightBrowY = (expression === 'thinking' ? 2 : expression === 'excited' ? -5 : 0) + speechBrowBounce;
  const gradId = `shirtGrad-${character.id}-${phaseOffset}`;
  const haloId = `charHalo-${character.id}-${phaseOffset}`;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        transform: `scale(${scale})`,
        transformOrigin: 'center bottom',
      }}
    >
      <svg width="340" height="390" viewBox="0 0 340 390" fill="none">
        <defs>
          <radialGradient id={haloId} cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor={traits.accentColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor={traits.accentColor} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={gradId} x1="80" y1="215" x2="260" y2="375" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={traits.shirtColor} />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
        </defs>

        {/* Warm studio rim-light aura behind character */}
        <circle cx="170" cy="185" r="150" fill={`url(#${haloId})`} />

        {/* Torso & shoulders (breathing group) */}
        <g transform={`translate(0, ${breathY.toFixed(2)})`}>
          {/* Long hair behind shoulders for ponytail / wavy */}
          {hairStyle === 'wavy' ? (
            <path
              d="M94 146 C84 218 96 266 116 286 H224 C244 266 256 218 246 146 Z"
              fill={traits.hairColor}
            />
          ) : null}

          {hairStyle === 'ponytail' ? (
            <g>
              {/* Cute symmetrical school pigtails with warm ribbons */}
              <ellipse cx="96" cy="166" rx="22" ry="38" fill={traits.hairColor} transform="rotate(14 96 166)" />
              <ellipse cx="244" cy="166" rx="22" ry="38" fill={traits.hairColor} transform="rotate(-14 244 166)" />
              <circle cx="106" cy="136" r="9" fill={traits.accentColor} />
              <circle cx="234" cy="136" r="9" fill={traits.accentColor} />
            </g>
          ) : null}

          {/* Outfit body */}
          {outfit === 'school-uniform' ? (
            <g>
              {/* Tailored school vest / blazer */}
              <path
                d={
                  isChild
                    ? 'M82 365 C84 276 118 242 170 242 C222 242 256 276 258 365 Z'
                    : 'M68 365 C70 272 110 236 170 236 C230 236 270 272 272 365 Z'
                }
                fill={`url(#${gradId})`}
                stroke={traits.accentColor}
                strokeOpacity="0.45"
                strokeWidth="3"
              />
              {/* Crisp white collared school shirt V-neck */}
              <path d="M138 242 L170 302 L202 242 Z" fill="#FFFDF9" />
              <path d="M142 242 L164 264 L170 250 L176 264 L198 242" stroke="#E2E8F0" strokeWidth="3" fill="#FFFFFF" />
              {/* School tie */}
              <path d="M164 256 H176 L181 312 L170 326 L159 312 Z" fill={tieColor} />
              <polygon points="163,254 177,254 174,264 166,264" fill={brand.colors.accent} />
              {/* Small school crest emblem */}
              <circle cx="212" cy="292" r="11" fill={brand.colors.accent} fillOpacity="0.9" stroke="#FFFBEB" strokeWidth="2" />
            </g>
          ) : outfit === 'graduation' ? (
            <g>
              {/* Academic graduation gown */}
              <path
                d="M78 365 C82 272 114 238 170 238 C226 238 258 272 262 365 Z"
                fill="#111827"
                stroke="#F59E0B"
                strokeOpacity="0.55"
                strokeWidth="3"
              />
              {/* Golden honor stole */}
              <path d="M138 240 L152 365 H132 L120 250 Z" fill="#F59E0B" />
              <path d="M202 240 L188 365 H208 L220 250 Z" fill="#F59E0B" />
              <path d="M150 242 L170 278 L190 242 Z" fill="#FFFDF9" />
            </g>
          ) : outfit === 'casual-warm' ? (
            <g>
              {/* Soft warm cardigan for parent */}
              <path
                d="M68 365 C70 270 108 234 170 234 C232 234 270 270 272 365 Z"
                fill={`url(#${gradId})`}
                stroke="#FDE68A"
                strokeOpacity="0.4"
                strokeWidth="3"
              />
              <path d="M142 236 Q170 284 198 236 L190 226 H150 Z" fill="#FFFBEB" />
            </g>
          ) : (
            <g>
              {/* Default mentor studio jacket */}
              <path
                d="M66 365 C66 268 106 232 170 232 C234 232 274 268 274 365 Z"
                fill={`url(#${gradId})`}
                stroke={traits.accentColor}
                strokeOpacity="0.45"
                strokeWidth="3"
              />
              <path d="M138 236 Q170 274 202 236 L192 224 H148 Z" fill="#F8FAFC" fillOpacity="0.9" />
            </g>
          )}

          {/* Photographer camera strap & compact camera */}
          {traits.hasCameraStrap ? (
            <g>
              <path d="M114 244 L145 344" stroke="#090D16" strokeWidth="11" strokeLinecap="round" />
              <path d="M226 244 L195 344" stroke="#090D16" strokeWidth="11" strokeLinecap="round" />
              <rect
                x="136"
                y="318"
                width="68"
                height="44"
                rx="10"
                fill="#111827"
                stroke={brand.colors.accent}
                strokeWidth="3"
              />
              <circle cx="170" cy="340" r="13" fill="#090D16" stroke={traits.accentColor} strokeWidth="3.5" />
              <circle cx="170" cy="340" r="5" fill={traits.accentColor} />
              <circle cx="192" cy="328" r="3" fill={brand.colors.accent} />
            </g>
          ) : null}

          {/* Expressive gesturing hand for explaining/excited/happy adults */}
          {!isChild && (expression === 'explaining' || expression === 'excited' || expression === 'happy') ? (
            <g transform={`translate(256, 286) rotate(${handWave.toFixed(2)})`}>
              <path
                d="M0 44 C10 18 22 -4 34 -12"
                stroke={traits.shirtColor}
                strokeWidth="22"
                strokeLinecap="round"
              />
              <circle cx="38" cy="-16" r="16" fill={traits.skinTone} />
              <circle cx="48" cy="-30" r="5" fill={brand.colors.accent} fillOpacity="0.85" />
            </g>
          ) : null}

          {/* Neck */}
          <rect
            x={isChild ? 154 : 150}
            y={isChild ? 204 : 198}
            width={isChild ? 32 : 40}
            height={42}
            rx="15"
            fill={traits.skinTone}
          />

          {/* Head group with gentle natural tilt */}
          <g transform={`translate(170, ${isChild ? 152 : 146}) rotate(${headTilt.toFixed(2)})`}>
            {/* Ears */}
            <circle cx={isChild ? -58 : -62} cy="6" r={isChild ? 13 : 14} fill={traits.skinTone} />
            <circle cx={isChild ? 58 : 62} cy="6" r={isChild ? 13 : 14} fill={traits.skinTone} />

            {/* Face contour (rounder & softer for child characters) */}
            <rect
              x={isChild ? -58 : -60}
              y={isChild ? -62 : -66}
              width={isChild ? 116 : 120}
              height={isChild ? 124 : 136}
              rx={isChild ? 56 : 54}
              fill={traits.skinTone}
            />

            {/* Soft rosy cheeks for natural warmth */}
            {traits.cheekBlush || isChild ? (
              <g opacity="0.28">
                <ellipse cx="-34" cy="18" rx="13" ry="8" fill="#FB7185" />
                <ellipse cx="34" cy="18" rx="13" ry="8" fill="#FB7185" />
              </g>
            ) : null}

            {/* Hairstyles */}
            {hairStyle === 'curls' ? (
              <g fill={traits.hairColor}>
                <circle cx="-44" cy="-42" r="22" />
                <circle cx="-18" cy="-58" r="24" />
                <circle cx="14" cy="-58" r="24" />
                <circle cx="42" cy="-42" r="22" />
                <circle cx="-54" cy="-18" r="14" />
                <circle cx="54" cy="-18" r="14" />
              </g>
            ) : hairStyle === 'wavy' ? (
              <path
                d="M-64 -10 C-66 -74 -30 -88 0 -86 C36 -88 66 -70 64 -10 C44 -34 26 -42 0 -40 C-26 -42 -44 -34 -64 -10 Z"
                fill={traits.hairColor}
              />
            ) : (
              <path
                d="M-62 -16 C-64 -72 -28 -88 8 -86 C44 -84 66 -62 62 -14 C52 -32 32 -40 4 -38 C-24 -36 -46 -30 -62 -16 Z"
                fill={traits.hairColor}
              />
            )}

            {/* Graduation mortarboard cap */}
            {outfit === 'graduation' ? (
              <g transform="translate(0, -64)">
                <polygon points="0,-32 74,-8 0,16 -74,-8" fill="#0F172A" stroke="#F59E0B" strokeWidth="3" />
                <rect x="-34" y="2" width="68" height="20" rx="6" fill="#0F172A" />
                <path
                  d={`M56 -6 Q68 20 ${(60 + Math.sin(t / 12) * 5).toFixed(1)} 44`}
                  stroke="#FBBF24"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <circle cx={(60 + Math.sin(t / 12) * 5)} cy="46" r="6" fill="#F59E0B" />
              </g>
            ) : null}

            {/* Eyebrows */}
            <path
              d={`M-34 ${-20 + leftBrowY} Q-22 ${-26 + leftBrowY} -9 ${-20 + leftBrowY}`}
              stroke={traits.hairColor}
              strokeWidth={isChild ? 4.2 : 5}
              strokeLinecap="round"
            />
            <path
              d={`M9 ${-20 + rightBrowY} Q22 ${-26 + rightBrowY} 34 ${-20 + rightBrowY}`}
              stroke={traits.hairColor}
              strokeWidth={isChild ? 4.2 : 5}
              strokeLinecap="round"
            />

            {/* Expressive sparkling eyes with blinking & subtle gaze tracking */}
            <g transform={`translate(${(-22 + eyeGazeX).toFixed(2)}, -3) scale(1, ${eyeScaleY})`}>
              <ellipse cx="0" cy="0" rx={isChild ? 8.2 : 7.5} ry={isChild ? 9.5 : 8.5} fill="#0F172A" />
              <circle cx="2.8" cy="-3" r="2.8" fill="#FFFFFF" />
              <circle cx="-2.2" cy="3" r="1.2" fill="#FFFFFF" fillOpacity="0.6" />
            </g>
            <g transform={`translate(${(22 + eyeGazeX).toFixed(2)}, -3) scale(1, ${eyeScaleY})`}>
              <ellipse cx="0" cy="0" rx={isChild ? 8.2 : 7.5} ry={isChild ? 9.5 : 8.5} fill="#0F172A" />
              <circle cx="2.8" cy="-3" r="2.8" fill="#FFFFFF" />
              <circle cx="-2.2" cy="3" r="1.2" fill="#FFFFFF" fillOpacity="0.6" />
            </g>

            {/* Optional studio glasses */}
            {traits.hasGlasses ? (
              <g stroke="#0F172A" strokeWidth="3.5" fill={traits.accentColor} fillOpacity="0.12">
                <rect x="-44" y="-18" width="38" height="28" rx="9" />
                <rect x="6" y="-18" width="38" height="28" rx="9" />
                <line x1="-6" y1="-4" x2="6" y2="-4" />
              </g>
            ) : null}

            {/* Soft nose */}
            <path
              d={isChild ? 'M0 4 Q-3 12 4 13' : 'M0 2 L-4 18 L5 18'}
              stroke="#C68B67"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Mouth (lip-sync or warm natural smile) */}
            {mouthOpen > 1 ? (
              <g>
                <ellipse
                  cx="0"
                  cy="34"
                  rx={14 + mouthOpen * 0.35}
                  ry={mouthOpen * 0.7}
                  fill="#7F1D1D"
                  stroke="#450A0A"
                  strokeWidth="2.4"
                />
                <rect x="-10" y={34 - mouthOpen * 0.56} width="20" height="4" rx="2" fill="#FFFFFF" />
              </g>
            ) : expression === 'happy' || expression === 'excited' ? (
              <g>
                <path
                  d="M-20 28 Q0 49 20 28"
                  stroke="#5C2D16"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  fill={isChild ? '#FFFFFF' : 'none'}
                  fillOpacity={isChild ? 0.92 : 0}
                />
              </g>
            ) : (
              <path
                d={expression === 'thinking' ? 'M-12 36 Q0 32 12 36' : 'M-15 33 Q0 42 15 33'}
                stroke="#5C2D16"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            )}
          </g>
        </g>
      </svg>

      {showBadge ? (
        <div
          style={{
            marginTop: -18,
            padding: '8px 20px',
            borderRadius: 999,
            backgroundColor: brand.colors.surface,
            border: `1.5px solid ${traits.accentColor}88`,
            fontFamily: brand.typography.monoFamily,
            fontSize: 18,
            fontWeight: 700,
            color: brand.colors.textPrimary,
            letterSpacing: 1.1,
            boxShadow: '0 8px 20px rgba(0,0,0,0.35)',
          }}
        >
          {character.name.toUpperCase()} · {isSpeaking ? '● HABLANDO' : 'MENTOR'}
        </div>
      ) : null}
    </div>
  );
};

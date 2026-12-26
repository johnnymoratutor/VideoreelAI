import React from 'react';
import { AbsoluteFill, interpolate, spring, useVideoConfig } from 'remotion';
import type { CaptionChunk3D } from '../../../core/schemas/scene3d.schema';

export interface KineticCaptions3DProps {
  frame: number;
  fps: number;
  captions: CaptionChunk3D[];
  accentColor: string;
  secondaryAccent: string;
  showBrandEndCard: boolean;
  brandName: string;
  brandHandle: string;
  brandTagline: string;
}

function normalizeToken(word: string): string {
  return word
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Top-centered kinetic subtitles inspired directly by the reference video:
 * punchy white bold text with coral/amber italic highlighted keywords + subtle spring entrance.
 */
export const KineticCaptions3D: React.FC<KineticCaptions3DProps> = ({
  frame,
  fps,
  captions,
  accentColor,
  secondaryAccent,
  showBrandEndCard,
  brandName,
  brandHandle,
  brandTagline,
}) => {
  const { width } = useVideoConfig();
  const currentSec = frame / fps;

  const activeCaption = captions.find(
    (c) => currentSec >= c.startSec && currentSec <= c.endSec,
  );

  const highlightSet = new Set(
    (activeCaption?.highlightWords ?? []).map(normalizeToken),
  );

  const chunkLocalFrame = activeCaption
    ? Math.max(0, frame - Math.round(activeCaption.startSec * fps))
    : 0;

  const popScale = spring({
    frame: chunkLocalFrame,
    fps,
    config: { damping: 14, stiffness: 220, mass: 0.6 },
  });

  const endCardOpacity = showBrandEndCard
    ? interpolate(frame % 450, [0, 8], [1, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 0;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Subtle Top & Bottom Cinema Vignette for crisp subtitle legibility */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(6,11,26,0.72) 0%, rgba(6,11,26,0.0) 24%, rgba(6,11,26,0.0) 76%, rgba(6,11,26,0.78) 100%)',
        }}
      />

      {/* Top Safe-Zone Kinetic Subtitles (Reference Signature Style) */}
      {activeCaption && (
        <div
          style={{
            position: 'absolute',
            top: 110,
            left: 56,
            right: 56,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            transform: `scale(${0.92 + popScale * 0.08}) translateY(${(1 - popScale) * 14}px)`,
            opacity: Math.min(1, popScale * 1.4),
          }}
        >
          <div
            style={{
              maxWidth: width - 112,
              textAlign: 'center',
              fontFamily: "'Inter', 'Montserrat', system-ui, -apple-system, sans-serif",
              fontSize: 58,
              fontWeight: 900,
              lineHeight: 1.18,
              letterSpacing: '-0.01em',
              color: '#FFFFFF',
              textShadow:
                '0 6px 24px rgba(0,0,0,0.88), 0 2px 6px rgba(0,0,0,0.95)',
            }}
          >
            {activeCaption.text.split(/\s+/).map((word, idx) => {
              const isHighlighted = highlightSet.has(normalizeToken(word));
              return (
                <span
                  key={`${idx}-${word}`}
                  style={{
                    display: 'inline-block',
                    marginLeft: isHighlighted ? 4 : 0,
                    marginRight: isHighlighted ? 22 : 16,
                    color: isHighlighted ? accentColor : '#FFFFFF',
                    fontStyle: isHighlighted ? 'italic' : 'normal',
                    textShadow: isHighlighted
                      ? `0 0 28px ${accentColor}99, 0 6px 22px rgba(0,0,0,0.9)`
                      : '0 6px 24px rgba(0,0,0,0.85)',
                  }}
                >
                  {word}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Subtle Bottom Speaker / Brand Pill (Safe above IG Reel UI) */}
      <div
        style={{
          position: 'absolute',
          bottom: showBrandEndCard ? 250 : 210,
          left: 0,
          right: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 14,
          opacity: showBrandEndCard ? endCardOpacity : 0.92,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            padding: showBrandEndCard ? '18px 38px' : '12px 28px',
            borderRadius: 999,
            background: 'rgba(10, 18, 38, 0.86)',
            border: `2px solid ${showBrandEndCard ? accentColor : `${secondaryAccent}88`}`,
            boxShadow: `0 12px 36px rgba(0,0,0,0.55), 0 0 24px ${showBrandEndCard ? `${accentColor}44` : `${secondaryAccent}22`}`,
          }}
        >
          <span
            style={{
              width: 14,
              height: 14,
              borderRadius: '50%',
              background: accentColor,
              boxShadow: `0 0 12px ${accentColor}`,
            }}
          />
          <span
            style={{
              fontFamily: "'Inter', system-ui, sans-serif",
              fontSize: showBrandEndCard ? 36 : 26,
              fontWeight: 800,
              letterSpacing: '0.04em',
              color: '#FFFFFF',
              textTransform: showBrandEndCard ? 'none' : 'uppercase',
            }}
          >
            {showBrandEndCard ? `${brandName} · ${brandHandle}` : `${brandName} · 3D STUDIO`}
          </span>
        </div>

        {showBrandEndCard && (
          <div
            style={{
              fontFamily: "'Inter', system-ui, sans-serif",
              fontSize: 28,
              fontWeight: 600,
              color: '#E2E8F0',
              textShadow: '0 4px 16px rgba(0,0,0,0.9)',
            }}
          >
            {brandTagline}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { resolveBrandSpring } from '../../theme/brand';

export interface KineticTextProps {
  text: string;
  brand: BrandConfig;
  highlightWords?: string[];
  delayFrames?: number;
  staggerFrames?: number;
  fontSize?: number;
  lineHeight?: number;
  align?: 'left' | 'center';
  maxWidth?: number;
}

function normalizeToken(word: string): string {
  return word
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/**
 * Word-by-word kinetic typography with spring mask reveal and automatic accent highlighting.
 */
export const KineticText: React.FC<KineticTextProps> = ({
  text,
  brand,
  highlightWords = [],
  delayFrames = 6,
  staggerFrames = 3,
  fontSize,
  lineHeight = 1.08,
  align = 'left',
  maxWidth = 880,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const springCfg = resolveBrandSpring(brand);

  const highlightSet = new Set(highlightWords.map(normalizeToken).filter(Boolean));
  const words = text.trim().split(/\s+/).filter(Boolean);

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: align === 'center' ? 'center' : 'flex-start',
        columnGap: 18,
        rowGap: 10,
        maxWidth,
        fontFamily: brand.typography.headingFamily,
        fontWeight: brand.typography.headingWeight,
        fontSize: fontSize ?? brand.typography.titleSize,
        letterSpacing: brand.typography.letterSpacingHeading,
        lineHeight,
      }}
    >
      {words.map((word, idx) => {
        const localFrame = Math.max(0, frame - (delayFrames + idx * staggerFrames));
        const p = spring({
          frame: localFrame,
          fps,
          config: springCfg,
        });
        const y = interpolate(p, [0, 1], [54, 0]);
        const scale = interpolate(p, [0, 1], [0.92, 1]);
        const isHighlighted = highlightSet.has(normalizeToken(word));

        return (
          <span
            key={`${word}-${idx}`}
            style={{
              display: 'inline-block',
              overflow: 'hidden',
              paddingBottom: 6,
            }}
          >
            <span
              style={{
                display: 'inline-block',
                opacity: p,
                transform: `translateY(${y.toFixed(2)}px) scale(${scale.toFixed(3)})`,
                color: isHighlighted ? brand.colors.accent : brand.colors.textPrimary,
                textShadow: isHighlighted
                  ? `0 6px 28px ${brand.colors.accent}55`
                  : '0 6px 24px rgba(0, 0, 0, 0.35)',
                borderBottom: isHighlighted ? `4px solid ${brand.colors.primary}` : 'none',
              }}
            >
              {word}
            </span>
          </span>
        );
      })}
    </div>
  );
};

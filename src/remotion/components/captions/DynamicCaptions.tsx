import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { type BrandConfig } from '../../../core/schema/brand.schema';
import { type WordTimestamp } from '../../../core/schema/storyboard.schema';

export interface DynamicCaptionsProps {
  wordTimestamps: WordTimestamp[];
  brand: BrandConfig;
  wordsPerGroup?: number;
}

interface CaptionGroup {
  words: WordTimestamp[];
  startSec: number;
  endSec: number;
}

function groupWords(words: WordTimestamp[], groupSize: number): CaptionGroup[] {
  const groups: CaptionGroup[] = [];
  for (let i = 0; i < words.length; i += groupSize) {
    const slice = words.slice(i, i + groupSize);
    if (slice.length > 0) {
      groups.push({
        words: slice,
        startSec: slice[0]!.startSec,
        endSec: slice[slice.length - 1]!.endSec,
      });
    }
  }
  return groups;
}

/**
 * Reels/TikTok-style synchronized word-by-word captions rendered strictly inside 9:16 safe zones.
 */
export const DynamicCaptions: React.FC<DynamicCaptionsProps> = ({
  wordTimestamps,
  brand,
  wordsPerGroup = 3,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (wordTimestamps.length === 0) {
    return null;
  }

  const currentSec = frame / fps;
  const groups = groupWords(wordTimestamps, wordsPerGroup);
  const activeGroup =
    groups.find((g) => currentSec >= g.startSec && currentSec <= g.endSec + 0.14) ??
    groups.find((g) => currentSec < g.startSec && g.startSec - currentSec < 0.25);

  if (!activeGroup) {
    return null;
  }

  const groupEnterFrame = Math.max(0, Math.round((currentSec - activeGroup.startSec) * fps));
  const groupPop = spring({
    frame: groupEnterFrame,
    fps,
    config: { damping: 16, stiffness: 210, mass: 0.7 },
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: brand.safeZones.left,
        right: brand.safeZones.right,
        bottom: Math.max(195, brand.safeZones.bottom - 75),
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 30,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 12,
          padding: '16px 26px',
          borderRadius: 24,
          backgroundColor: 'rgba(9, 13, 22, 0.86)',
          border: `1.5px solid ${brand.colors.primary}55`,
          boxShadow: '0 16px 38px rgba(0, 0, 0, 0.48)',
          transform: `translateY(${interpolate(groupPop, [0, 1], [16, 0])}px) scale(${interpolate(groupPop, [0, 1], [0.94, 1])})`,
          opacity: groupPop,
        }}
      >
        {activeGroup.words.map((item, idx) => {
          const isActive = currentSec >= item.startSec && currentSec <= item.endSec;
          const isSpoken = currentSec > item.endSec;

          return (
            <span
              key={`${item.word}-${idx}`}
              style={{
                fontFamily: brand.typography.headingFamily,
                fontWeight: 800,
                fontSize: brand.typography.captionSize - 6,
                lineHeight: 1.15,
                padding: isActive ? '4px 14px' : '4px 6px',
                borderRadius: 12,
                backgroundColor: isActive ? brand.colors.accent : 'transparent',
                color: isActive
                  ? '#090D16'
                  : isSpoken
                    ? brand.colors.textPrimary
                    : brand.colors.textSecondary,
                transform: isActive ? 'scale(1.06)' : 'scale(1)',
                transition: 'none',
              }}
            >
              {item.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};

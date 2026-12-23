import React from 'react';
import { Img, staticFile } from 'remotion';
import { type BrandConfig } from '../../core/schema/brand.schema';

interface BrandBadgeProps {
  brand: BrandConfig;
  opacity?: number;
}

export const BrandBadge: React.FC<BrandBadgeProps> = ({ brand, opacity = 1 }) => {
  const justifyContent =
    brand.logo.position === 'top-center' || brand.logo.position === 'bottom-center'
      ? 'center'
      : 'flex-start';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent,
        gap: 18,
        opacity: opacity * brand.logo.watermarkOpacity,
        transform: `scale(${brand.logo.scale})`,
        transformOrigin: justifyContent === 'center' ? 'center center' : 'left center',
      }}
    >
      {brand.logo.mode !== 'wordmark' && brand.logo.showApertureIcon ? (
        <Img
          src={staticFile(brand.logo.assetPath)}
          style={{
            width: 68,
            height: 68,
            borderRadius: 18,
            boxShadow: `0 10px 30px rgba(0, 0, 0, 0.35)`,
          }}
        />
      ) : null}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span
          style={{
            fontFamily: brand.typography.headingFamily,
            fontWeight: brand.typography.headingWeight,
            fontSize: 34,
            letterSpacing: -0.6,
            color: brand.colors.textPrimary,
            lineHeight: 1.05,
          }}
        >
          {brand.logo.markText}
        </span>
        {brand.logo.subLabel ? (
          <span
            style={{
              fontFamily: brand.typography.monoFamily,
              fontWeight: 700,
              fontSize: 18,
              letterSpacing: 3.2,
              color: brand.colors.primary,
            }}
          >
            {brand.logo.subLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
};

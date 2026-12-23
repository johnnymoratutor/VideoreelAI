import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';
import { type BrandConfig } from '../../core/schema/brand.schema';
import { brandConfig as defaultBrandConfig, resolveBrandSpring } from '../theme/brand';
import { AnimatedBackdrop } from '../components/AnimatedBackdrop';
import { BrandBadge } from '../components/BrandBadge';

export interface FotoAprendizajeDemoProps {
  brand?: BrandConfig;
  headline?: string;
  subtitle?: string;
  stageLabel?: string;
}

const CameraWrapper: React.FC<{
  brand: BrandConfig;
  direction?: 'in' | 'out';
  children: React.ReactNode;
}> = ({ brand, direction = 'in', children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  if (!brand.animation.cameraMotion.enabled) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  const progress = frame / Math.max(1, durationInFrames - 1);
  const zoomRange = brand.animation.cameraMotion.zoomRange;
  const pan = brand.animation.cameraMotion.panPixels;

  const scale =
    direction === 'in'
      ? interpolate(progress, [0, 1], [1, 1 + zoomRange])
      : interpolate(progress, [0, 1], [1 + zoomRange, 1]);
  const translateY = interpolate(progress, [0, 1], [pan * 0.4, -pan * 0.4]);

  return (
    <AbsoluteFill
      style={{
        transform: `scale(${scale}) translateY(${translateY}px)`,
        transformOrigin: 'center center',
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

const HookScene: React.FC<{
  brand: BrandConfig;
  headline: string;
  subtitle: string;
  stageLabel: string;
}> = ({ brand, headline, subtitle, stageLabel }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const springConfig = resolveBrandSpring(brand);

  const badgeIn = spring({ frame, fps, config: springConfig });
  const pillIn = spring({ frame: Math.max(0, frame - 8), fps, config: springConfig });
  const titleIn = spring({ frame: Math.max(0, frame - 14), fps, config: springConfig });
  const subIn = spring({ frame: Math.max(0, frame - 24), fps, config: springConfig });
  const barWidth = interpolate(
    spring({ frame: Math.max(0, frame - 20), fps, config: springConfig }),
    [0, 1],
    [0, 220],
  );

  return (
    <AbsoluteFill>
      <CameraWrapper brand={brand} direction="in">
        <AnimatedBackdrop brand={brand} />
      </CameraWrapper>

      <AbsoluteFill
        style={{
          paddingTop: brand.safeZones.top,
          paddingBottom: brand.safeZones.bottom,
          paddingLeft: brand.safeZones.left,
          paddingRight: brand.safeZones.right,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        {/* Top brand lockup */}
        <div
          style={{
            transform: `translateY(${interpolate(badgeIn, [0, 1], [-28, 0])}px)`,
          }}
        >
          <BrandBadge brand={brand} opacity={badgeIn} />
        </div>

        {/* Hero center copy */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
          <div
            style={{
              alignSelf: 'flex-start',
              padding: '12px 24px',
              borderRadius: 999,
              backgroundColor: brand.colors.badgeBg,
              border: `1px solid ${brand.colors.primary}66`,
              color: brand.colors.badgeText,
              fontFamily: brand.typography.monoFamily,
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 1.8,
              opacity: pillIn,
              transform: `translateY(${interpolate(pillIn, [0, 1], [24, 0])}px)`,
            }}
          >
            {stageLabel}
          </div>

          <h1
            style={{
              margin: 0,
              fontFamily: brand.typography.headingFamily,
              fontWeight: brand.typography.headingWeight,
              fontSize: brand.typography.titleSize,
              letterSpacing: brand.typography.letterSpacingHeading,
              lineHeight: 1.06,
              color: brand.colors.textPrimary,
              opacity: titleIn,
              transform: `translateY(${interpolate(titleIn, [0, 1], [44, 0])}px)`,
            }}
          >
            {headline}
          </h1>

          <div
            style={{
              width: barWidth,
              height: 8,
              borderRadius: 999,
              background: `linear-gradient(90deg, ${brand.colors.primary}, ${brand.colors.accent})`,
            }}
          />

          <p
            style={{
              margin: 0,
              fontFamily: brand.typography.bodyFamily,
              fontWeight: brand.typography.bodyWeight,
              fontSize: brand.typography.subtitleSize,
              lineHeight: brand.typography.lineHeightBody,
              color: brand.colors.textSecondary,
              maxWidth: 820,
              opacity: subIn,
              transform: `translateY(${interpolate(subIn, [0, 1], [30, 0])}px)`,
            }}
          >
            {subtitle}
          </p>
        </div>

        {/* Viewfinder HUD footer */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontFamily: brand.typography.monoFamily,
            fontSize: 22,
            color: brand.colors.textSecondary,
            borderTop: `1px solid ${brand.colors.surfaceBorder}`,
            paddingTop: 22,
            opacity: subIn,
          }}
        >
          <span>● REC · 9:16 VERTICAL</span>
          <span>
            {brand.video.width}×{brand.video.height} · {brand.video.fps} FPS
          </span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const FEATURES = [
  {
    tag: '01',
    title: 'React + Remotion 9:16',
    detail: 'Escenas, cámara y animaciones en 1080×1920.',
  },
  {
    tag: '02',
    title: 'Masterizado con FFmpeg',
    detail: 'MP4 H.264 +faststart listo para Reels y Shorts.',
  },
  {
    tag: '03',
    title: 'Ecosistema Google AI',
    detail: 'Gemini, Imagen, Veo y TTS opcionales ($0 base).',
  },
];

const ShowcaseScene: React.FC<{ brand: BrandConfig }> = ({ brand }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const springConfig = resolveBrandSpring(brand);

  const headerIn = spring({ frame, fps, config: springConfig });
  const ctaIn = spring({ frame: Math.max(0, frame - 42), fps, config: springConfig });

  return (
    <AbsoluteFill>
      <CameraWrapper brand={brand} direction="out">
        <AnimatedBackdrop brand={brand} />
      </CameraWrapper>

      <AbsoluteFill
        style={{
          paddingTop: brand.safeZones.top,
          paddingBottom: brand.safeZones.bottom,
          paddingLeft: brand.safeZones.left,
          paddingRight: brand.safeZones.right,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            opacity: headerIn,
            transform: `translateY(${interpolate(headerIn, [0, 1], [-24, 0])}px)`,
          }}
        >
          <BrandBadge brand={brand} opacity={headerIn} />
          <h2
            style={{
              margin: '16px 0 0 0',
              fontFamily: brand.typography.headingFamily,
              fontWeight: brand.typography.headingWeight,
              fontSize: 60,
              letterSpacing: -1,
              lineHeight: 1.1,
              color: brand.colors.textPrimary,
            }}
          >
            Motor Audiovisual Listo
          </h2>
        </div>

        {/* Staggered feature cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {FEATURES.map((item, idx) => {
            const cardIn = spring({
              frame: Math.max(0, frame - (10 + idx * 10)),
              fps,
              config: springConfig,
            });
            return (
              <div
                key={item.tag}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 26,
                  padding: '30px 32px',
                  borderRadius: 28,
                  backgroundColor: brand.colors.surface,
                  border: `1.5px solid ${brand.colors.surfaceBorder}`,
                  boxShadow: '0 20px 45px rgba(0, 0, 0, 0.32)',
                  opacity: cardIn,
                  transform: `translateX(${interpolate(cardIn, [0, 1], [70, 0])}px)`,
                }}
              >
                <div
                  style={{
                    minWidth: 74,
                    height: 74,
                    borderRadius: 20,
                    background: `linear-gradient(135deg, ${brand.colors.primary}, ${brand.colors.secondary})`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: brand.typography.monoFamily,
                    fontWeight: 800,
                    fontSize: 28,
                    color: '#090D16',
                  }}
                >
                  {item.tag}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      fontFamily: brand.typography.headingFamily,
                      fontWeight: 700,
                      fontSize: 36,
                      color: brand.colors.textPrimary,
                    }}
                  >
                    {item.title}
                  </div>
                  <div
                    style={{
                      fontFamily: brand.typography.bodyFamily,
                      fontWeight: brand.typography.bodyWeight,
                      fontSize: 28,
                      lineHeight: 1.28,
                      color: brand.colors.textSecondary,
                    }}
                  >
                    {item.detail}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer CTA */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '22px 30px',
            borderRadius: 22,
            background: `linear-gradient(90deg, ${brand.colors.primary}22, ${brand.colors.accent}22)`,
            border: `1px solid ${brand.colors.accent}66`,
            opacity: ctaIn,
            transform: `scale(${interpolate(ctaIn, [0, 1], [0.94, 1])})`,
          }}
        >
          <span
            style={{
              fontFamily: brand.typography.headingFamily,
              fontWeight: 700,
              fontSize: 28,
              color: brand.colors.textPrimary,
            }}
          >
            {brand.brand.website}
          </span>
          <span
            style={{
              fontFamily: brand.typography.monoFamily,
              fontWeight: 700,
              fontSize: 24,
              color: brand.colors.accent,
            }}
          >
            {brand.brand.handle}
          </span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const FotoAprendizajeDemo: React.FC<FotoAprendizajeDemoProps> = ({
  brand = defaultBrandConfig,
  headline = 'FotoAprendizaje Motion AI',
  subtitle = brand.brand.tagline,
  stageLabel = 'ETAPA 1 · DEMO 9:16',
}) => {
  const transitionFrames = brand.animation.transitionDurationFrames;
  const timing = linearTiming({ durationInFrames: transitionFrames });

  const renderTransition = () => {
    switch (brand.animation.transitionStyle) {
      case 'fade':
        return (
          <TransitionSeries.Transition presentation={fade()} timing={timing} />
        );
      case 'wipe':
        return (
          <TransitionSeries.Transition
            presentation={wipe({ direction: 'from-bottom' })}
            timing={timing}
          />
        );
      case 'slide':
      case 'zoom':
      default:
        return (
          <TransitionSeries.Transition
            presentation={slide({ direction: 'from-right' })}
            timing={timing}
          />
        );
    }
  };

  return (
    <AbsoluteFill style={{ backgroundColor: brand.colors.background }}>
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={90}>
          <HookScene
            brand={brand}
            headline={headline}
            subtitle={subtitle}
            stageLabel={stageLabel}
          />
        </TransitionSeries.Sequence>
        {renderTransition()}
        <TransitionSeries.Sequence durationInFrames={105}>
          <ShowcaseScene brand={brand} />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};

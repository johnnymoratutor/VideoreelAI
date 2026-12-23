import React from 'react';
import { Composition } from 'remotion';
import {
  FotoAprendizajeDemo,
  type FotoAprendizajeDemoProps,
} from './compositions/FotoAprendizajeDemo';
import { brandConfig } from './theme/brand';

export const DEMO_COMPOSITION_ID = 'FotoAprendizajeDemo';

// Total frames = 90 (Scene 1) + 105 (Scene 2) - transition overlap (15 by default) = 180 frames (6.0s at 30 fps)
export const DEMO_DURATION_IN_FRAMES =
  90 + 105 - brandConfig.animation.transitionDurationFrames;

export const RemotionRoot: React.FC = () => {
  const defaultProps: FotoAprendizajeDemoProps = {
    brand: brandConfig,
    headline: 'FotoAprendizaje Motion AI',
    subtitle: brandConfig.brand.tagline,
    stageLabel: 'ETAPA 1 · DEMO 9:16',
  };

  return (
    <>
      <Composition
        id={DEMO_COMPOSITION_ID}
        component={FotoAprendizajeDemo}
        durationInFrames={DEMO_DURATION_IN_FRAMES}
        fps={brandConfig.video.fps}
        width={brandConfig.video.width}
        height={brandConfig.video.height}
        defaultProps={defaultProps}
      />
    </>
  );
};

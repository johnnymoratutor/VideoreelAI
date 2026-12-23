import rawBrandConfig from '../../../config/brand-fotoaprendizaje.json';
import { type BrandConfig, parseBrandConfig } from '../../core/schema/brand.schema';

export const brandConfig: BrandConfig = parseBrandConfig(rawBrandConfig);

export interface ResolvedSpringConfig {
  damping: number;
  stiffness: number;
  mass: number;
}

/**
 * Resolves spring physics using the Brand Kit preset and speedMultiplier.
 */
export function resolveBrandSpring(config: BrandConfig = brandConfig): ResolvedSpringConfig {
  const base = config.animation.spring;
  const speed = config.animation.speedMultiplier;

  switch (config.animation.preset) {
    case 'snappy':
      return {
        damping: base.damping * 0.85,
        stiffness: base.stiffness * 1.35 * speed,
        mass: Math.max(0.4, base.mass * 0.85),
      };
    case 'gentle':
      return {
        damping: base.damping * 1.2,
        stiffness: base.stiffness * 0.75 * speed,
        mass: base.mass * 1.15,
      };
    case 'editorial':
      return {
        damping: base.damping * 1.1,
        stiffness: base.stiffness * 1.05 * speed,
        mass: base.mass,
      };
    case 'cinematic':
    default:
      return {
        damping: base.damping,
        stiffness: base.stiffness * speed,
        mass: base.mass,
      };
  }
}

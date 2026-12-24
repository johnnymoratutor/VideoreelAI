import { type BrandConfig } from '../../core/schema/brand.schema';
import { type VisualStyleId } from '../../core/schema/storyboard.schema';

export interface VisualStyleDefinition {
  id: VisualStyleId;
  code: 'A' | 'B' | 'C' | 'D' | 'E';
  name: string;
  tagline: string;
  description: string;
  backdropMotif: 'codeart-grid' | 'cinema-letterbox' | 'data-blueprint' | 'storybook-orbs' | 'commercial-slash';
  uppercaseHeadings: boolean;
  cardRadius: number;
  swatches: [string, string, string];
  colors: Partial<BrandConfig['colors']>;
  typography: Partial<BrandConfig['typography']>;
  animation: {
    preset: BrandConfig['animation']['preset'];
    transitionStyle: BrandConfig['animation']['transitionStyle'];
    speedMultiplier: number;
  };
}

export const VISUAL_STYLES: Record<VisualStyleId, VisualStyleDefinition> = {
  'modern-motion': {
    id: 'modern-motion',
    code: 'A',
    name: 'Modern Motion Graphics',
    tagline: 'Estilo CodeArt · Dinámico y geométrico',
    description:
      'Estética de estudio digital con gradientes profundos, máscaras cinéticas, rutas vectoriales trazadas y física spring ágil.',
    backdropMotif: 'codeart-grid',
    uppercaseHeadings: false,
    cardRadius: 28,
    swatches: ['#070B14', '#38BDF8', '#F59E0B'],
    colors: {
      background: '#070B14',
      backgroundAlt: '#0F172A',
      surface: 'rgba(15, 23, 42, 0.80)',
      surfaceBorder: 'rgba(56, 189, 248, 0.28)',
      primary: '#38BDF8',
      secondary: '#818CF8',
      accent: '#F59E0B',
      textPrimary: '#F8FAFC',
      textSecondary: '#CBD5E1',
      badgeBg: 'rgba(56, 189, 248, 0.16)',
      badgeText: '#7DD3FC',
      gradientFrom: '#070B14',
      gradientVia: '#111F3A',
      gradientTo: '#1E1B4B',
    },
    typography: {
      headingFamily: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
      bodyFamily: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
      headingWeight: 800,
      letterSpacingHeading: -1.6,
    },
    animation: {
      preset: 'snappy',
      transitionStyle: 'slide',
      speedMultiplier: 1.08,
    },
  },
  'cinematic-documentary': {
    id: 'cinematic-documentary',
    code: 'B',
    name: 'Documental Cinematográfico',
    tagline: 'Tono editorial · Encuadre fílmico',
    description:
      'Paleta carbón y oro cálido, tipografía serif editorial, marcas de cuadro cinematográfico, Ken Burns pausado y fundidos suaves.',
    backdropMotif: 'cinema-letterbox',
    uppercaseHeadings: false,
    cardRadius: 16,
    swatches: ['#0C0B0A', '#D97706', '#14B8A6'],
    colors: {
      background: '#0C0B0A',
      backgroundAlt: '#171412',
      surface: 'rgba(24, 20, 17, 0.84)',
      surfaceBorder: 'rgba(217, 119, 6, 0.34)',
      primary: '#14B8A6',
      secondary: '#78716C',
      accent: '#F59E0B',
      textPrimary: '#FAF7F2',
      textSecondary: '#D6D3D1',
      badgeBg: 'rgba(217, 119, 6, 0.16)',
      badgeText: '#FCD34D',
      gradientFrom: '#0C0B0A',
      gradientVia: '#1A1714',
      gradientTo: '#0D2626',
    },
    typography: {
      headingFamily: '"Liberation Serif", "DejaVu Serif", Georgia, serif',
      bodyFamily: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
      headingWeight: 700,
      letterSpacingHeading: -0.6,
    },
    animation: {
      preset: 'gentle',
      transitionStyle: 'fade',
      speedMultiplier: 0.82,
    },
  },
  'educational-infographic': {
    id: 'educational-infographic',
    code: 'C',
    name: 'Infografía Educativa',
    tagline: 'Datos claros · Diagramas animados',
    description:
      'Retícula técnica blueprint, jerarquía de alta legibilidad, gráficos estadísticos animados y transiciones de barrido limpias.',
    backdropMotif: 'data-blueprint',
    uppercaseHeadings: false,
    cardRadius: 22,
    swatches: ['#0B132B', '#10B981', '#0EA5E9'],
    colors: {
      background: '#0B132B',
      backgroundAlt: '#1C2541',
      surface: 'rgba(17, 29, 58, 0.86)',
      surfaceBorder: 'rgba(16, 185, 129, 0.32)',
      primary: '#0EA5E9',
      secondary: '#10B981',
      accent: '#34D399',
      textPrimary: '#F8FAFC',
      textSecondary: '#CBD5E1',
      badgeBg: 'rgba(16, 185, 129, 0.18)',
      badgeText: '#6EE7B7',
      gradientFrom: '#0B132B',
      gradientVia: '#122645',
      gradientTo: '#0B3B3C',
    },
    typography: {
      headingFamily: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
      bodyFamily: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
      headingWeight: 800,
      letterSpacingHeading: -1.1,
    },
    animation: {
      preset: 'editorial',
      transitionStyle: 'wipe',
      speedMultiplier: 1.0,
    },
  },
  'illustrated-storytelling': {
    id: 'illustrated-storytelling',
    code: 'D',
    name: 'Storytelling Ilustrado',
    tagline: 'Narrativa cálida · Personajes vivos',
    description:
      'Atmósfera índigo crepuscular con acentos coral y amarillo solar, protagonismo del mentor ilustrado y transiciones orgánicas.',
    backdropMotif: 'storybook-orbs',
    uppercaseHeadings: false,
    cardRadius: 34,
    swatches: ['#17153B', '#FB7185', '#FBBF24'],
    colors: {
      background: '#17153B',
      backgroundAlt: '#2E236C',
      surface: 'rgba(34, 28, 78, 0.84)',
      surfaceBorder: 'rgba(251, 113, 133, 0.34)',
      primary: '#C084FC',
      secondary: '#FB7185',
      accent: '#FBBF24',
      textPrimary: '#FFFBEB',
      textSecondary: '#E2D9F3',
      badgeBg: 'rgba(251, 113, 133, 0.2)',
      badgeText: '#FDA4AF',
      gradientFrom: '#17153B',
      gradientVia: '#2A1F5D',
      gradientTo: '#3D1E4B',
    },
    typography: {
      headingFamily: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
      bodyFamily: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
      headingWeight: 800,
      letterSpacingHeading: -0.9,
    },
    animation: {
      preset: 'cinematic',
      transitionStyle: 'fade',
      speedMultiplier: 0.94,
    },
  },
  'commercial-ad': {
    id: 'commercial-ad',
    code: 'E',
    name: 'Publicidad Comercial',
    tagline: 'Alto impacto · Energía diagonal',
    description:
      'Alto contraste negro intenso, naranja eléctrico y amarillo vivo, titulares en mayúsculas con cortes enérgicos y llamadas a la acción potentes.',
    backdropMotif: 'commercial-slash',
    uppercaseHeadings: true,
    cardRadius: 18,
    swatches: ['#050507', '#FF4D00', '#FACC15'],
    colors: {
      background: '#050507',
      backgroundAlt: '#141419',
      surface: 'rgba(20, 20, 26, 0.88)',
      surfaceBorder: 'rgba(255, 77, 0, 0.45)',
      primary: '#FF4D00',
      secondary: '#F97316',
      accent: '#FACC15',
      textPrimary: '#FFFFFF',
      textSecondary: '#E4E4E7',
      badgeBg: 'rgba(255, 77, 0, 0.22)',
      badgeText: '#FDE047',
      gradientFrom: '#050507',
      gradientVia: '#1A0B08',
      gradientTo: '#2A1205',
    },
    typography: {
      headingFamily: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
      bodyFamily: '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif',
      headingWeight: 900,
      letterSpacingHeading: -2.0,
    },
    animation: {
      preset: 'snappy',
      transitionStyle: 'slide',
      speedMultiplier: 1.25,
    },
  },
};

export const VISUAL_STYLE_LIST: VisualStyleDefinition[] = Object.values(VISUAL_STYLES);

/**
 * Merges a VisualStyleDefinition onto the editable BrandConfig without mutating the base Brand Kit.
 */
export function resolveBrandForVisualStyle(
  baseBrand: BrandConfig,
  styleId: VisualStyleId = 'modern-motion',
): { brand: BrandConfig; styleDef: VisualStyleDefinition } {
  const styleDef = VISUAL_STYLES[styleId] ?? VISUAL_STYLES['modern-motion'];

  const merged: BrandConfig = {
    ...baseBrand,
    colors: {
      ...baseBrand.colors,
      ...styleDef.colors,
    },
    typography: {
      ...baseBrand.typography,
      ...styleDef.typography,
    },
    animation: {
      ...baseBrand.animation,
      preset: styleDef.animation.preset,
      transitionStyle: styleDef.animation.transitionStyle,
      speedMultiplier: styleDef.animation.speedMultiplier,
    },
  };

  return { brand: merged, styleDef };
}

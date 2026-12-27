import {
  type InstagramAnalyticsAdapter,
  type RawAccountInsightsResult,
  type RawMediaInsightsResult,
  type RemoteInstagramMedia,
} from './adapter';
import { HttpApiError } from './rate-limiter';

export interface MockInstagramAdapterOptions {
  igHandle?: string;
  /** Reference clock used to simulate realistic organic growth across multiple syncs */
  nowFn?: () => Date;
  /** Optional deterministic failure injection for resilience testing */
  failMediaIds?: string[];
  failAccount?: boolean;
  /** Optional override for follower count to test Meta's <100 followers limitation */
  simulatedFollowersCount?: number;
  /** Optional custom media list for unit tests */
  customMedia?: RemoteInstagramMedia[];
}

const DEFAULT_MOCK_MEDIA: RemoteInstagramMedia[] = [
  {
    igMediaId: '18054192001000003',
    mediaType: 'VIDEO',
    mediaProductType: 'REELS',
    publishedAt: '2026-12-27T17:12:47.000Z',
    permalink: 'https://www.instagram.com/reel/mock-retoque-piel-3d/',
    thumbnailUrl: 'https://res.cloudinary.com/gkcwkx2q/video/upload/so_2/fotoaprendizaje-reels/reel-retoque-piel-3d-lowpoly-v1.jpg',
    caption:
      '¿Tus retratos en Photoshop terminan pareciendo de plástico? Aprende el truco profesional para retocar piel sin borrar la textura real: Alta Frecuencia, Baja Frecuencia y Regla del 70% de Opacidad. Comenta RETOQUE para la guía paso a paso. Sigue a @fotoaprendizaje. #RetoqueFotografico #PhotoshopEnEspanol #RetoqueDePiel #AprenderFotografia #FotoAprendizaje',
    likeCount: 164,
    commentsCount: 38,
    durationSec: 55.7,
  },
  {
    igMediaId: '18054192001000002',
    mediaType: 'VIDEO',
    mediaProductType: 'REELS',
    publishedAt: '2026-12-27T00:02:59.000Z',
    permalink: 'https://www.instagram.com/reel/mock-triangulo-exposicion/',
    thumbnailUrl: 'https://res.cloudinary.com/gkcwkx2q/video/upload/so_2/fotoaprendizaje-reels/reel-pixar-triangulo-exposicion-v4.jpg',
    caption:
      '¿Quieres aprender a controlar la luz en tus fotografías? Domina el triángulo de la exposición: ISO, velocidad de obturación y diafragma (números F). Sigue a @fotoaprendizaje. #TrianguloDeExposicion #FotografiaManual #AprenderFotografia #CamaraManual #FotoAprendizaje',
    likeCount: 248,
    commentsCount: 27,
    durationSec: 45.2,
  },
  {
    igMediaId: '18054192001000001',
    mediaType: 'VIDEO',
    mediaProductType: 'REELS',
    publishedAt: '2026-12-25T20:48:58.000Z',
    permalink: 'https://www.instagram.com/reel/mock-fotografia-escolar/',
    thumbnailUrl: 'https://res.cloudinary.com/gkcwkx2q/video/upload/so_2/fotoaprendizaje-reels/auto-b1-conseguir-primer-colegio-2026-w53.jpg',
    caption:
      'Cómo conseguir tu primer colegio y organizar una sesión de fotografía escolar rentable paso a paso. Sigue a @fotoaprendizaje. #FotografiaEscolar #NegocioFotografico #FotografoEscolar #EmprenderEnFotografia #FotoAprendizaje',
    likeCount: 112,
    commentsCount: 19,
    durationSec: 39.5,
  },
  {
    igMediaId: '18054192001000000',
    mediaType: 'VIDEO',
    mediaProductType: 'REELS',
    publishedAt: '2026-12-10T16:00:00.000Z',
    permalink: 'https://www.instagram.com/reel/mock-luz-natural-ventana/',
    thumbnailUrl: 'https://fotoaprendizaje.com/assets/mock-luz-ventana.jpg',
    caption:
      '3 claves de iluminación natural junto a una ventana para retratos con volumen sin comprar flashes costosos. Sigue a @fotoaprendizaje. #IluminacionFotografica #RetratosConLuzNatural #ComposicionFotografica #FotoAprendizaje',
    likeCount: 95,
    commentsCount: 11,
    durationSec: 34.0,
  },
];

/**
 * Deterministic zero-cost simulator ($0, zero network calls) used for Stage 5B-5I
 * testing and dry-run previews before authorizing live @fotoaprendizaje API calls.
 */
export class MockInstagramAnalyticsAdapter implements InstagramAnalyticsAdapter {
  public readonly mode = 'mock' as const;
  private readonly igHandle: string;
  private readonly nowFn: () => Date;
  private readonly failMediaIds: Set<string>;
  private readonly failAccount: boolean;
  private readonly simulatedFollowersCount: number;
  private readonly mediaCatalog: RemoteInstagramMedia[];

  constructor(options: MockInstagramAdapterOptions = {}) {
    this.igHandle = options.igHandle ?? '@fotoaprendizaje';
    this.nowFn = options.nowFn ?? (() => new Date());
    this.failMediaIds = new Set(options.failMediaIds ?? []);
    this.failAccount = options.failAccount ?? false;
    this.simulatedFollowersCount = options.simulatedFollowersCount ?? 1420;
    this.mediaCatalog = options.customMedia ?? DEFAULT_MOCK_MEDIA;
  }

  public async listMedia(
    limit: number,
  ): Promise<{ items: RemoteInstagramMedia[]; apiCallsUsed: number }> {
    return {
      items: this.mediaCatalog.slice(0, Math.max(1, limit)),
      apiCallsUsed: 1,
    };
  }

  public async fetchMediaInsights(media: RemoteInstagramMedia): Promise<RawMediaInsightsResult> {
    if (this.failMediaIds.has(media.igMediaId)) {
      throw new HttpApiError(
        `Fallo simulado de red al consultar insights para ${media.igMediaId}`,
        503,
        { retryable: true },
      );
    }

    const nowMs = this.nowFn().getTime();
    const publishedMs = new Date(media.publishedAt).getTime();
    const ageHours = Math.max(1, (nowMs - publishedMs) / 3_600_000);
    // Logarithmic organic growth curve so repeated syncs over days show realistic progression
    const growthFactor = Math.min(2.6, 0.55 + Math.log10(ageHours + 1) * 0.85);

    const seed = media.igMediaId
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const baseReach = 900 + (seed % 7) * 380;
    const reach = Math.round(baseReach * growthFactor);
    const replayMultiplier = 1.28 + ((seed % 5) * 0.12);
    const views = Math.round(reach * replayMultiplier);
    const likes = Math.round((media.likeCount ?? Math.round(reach * 0.08)) * Math.min(1.6, growthFactor));
    const comments = Math.round((media.commentsCount ?? Math.round(reach * 0.015)) * Math.min(1.5, growthFactor));
    const saved = Math.round(reach * (0.045 + (seed % 4) * 0.014));
    const shares = Math.round(reach * (0.022 + (seed % 3) * 0.01));
    const totalInteractions = likes + comments + saved + shares;
    const durationMs = Math.round((media.durationSec ?? 42) * 1000);
    const avgWatchTimeMs = Math.round(durationMs * (0.48 + (seed % 4) * 0.09));
    const totalWatchTimeMs = Math.round(avgWatchTimeMs * Math.max(1, Math.round(views * 0.72)));
    const skipRatePct = Number((31.5 - (seed % 5) * 3.2).toFixed(1));

    return {
      igMediaId: media.igMediaId,
      views,
      reach,
      likes,
      comments,
      shares,
      saved,
      totalInteractions,
      avgWatchTimeMs,
      totalWatchTimeMs,
      skipRatePct,
      // Explicitly null to accurately mirror Meta Graph API limitation on REELS
      profileVisits: null,
      follows: null,
      unavailableMetrics: ['profile_visits', 'follows', 'retention_curve_per_second'],
      apiCallsUsed: 1,
    };
  }

  public async fetchAccountInsights(): Promise<RawAccountInsightsResult> {
    if (this.failAccount) {
      throw new HttpApiError('Error simulado consultando métricas de cuenta', 502, {
        retryable: true,
      });
    }

    const below100 = this.simulatedFollowersCount < 100;
    return {
      igHandle: this.igHandle,
      followersCount: this.simulatedFollowersCount,
      mediaCount: this.mediaCatalog.length,
      reach24h: below100 ? 180 : 3420,
      views24h: below100 ? 290 : 5180,
      profileViews24h: below100 ? 19 : 214,
      accountsEngaged24h: below100 ? 24 : 412,
      totalInteractions24h: below100 ? 31 : 586,
      follows24h: below100 ? null : 28,
      unfollows24h: below100 ? null : 4,
      below100FollowersLimitation: below100,
      unavailableMetrics: below100 ? ['follows_and_unfollows', 'follower_demographics'] : [],
      apiCallsUsed: 2,
    };
  }
}

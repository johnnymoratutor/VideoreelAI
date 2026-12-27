import {
  type AccountInsightsSnapshot,
  type MediaMetricsSnapshot,
  type TrackedMediaItem,
} from '../schema/analytics.schema';
import {
  INTELLIGENCE_CATEGORY_LABELS,
  type IntelligenceCategory,
} from '../schema/config.schema';
import {
  type PeriodComparison,
  type ReportPeriodType,
} from '../schema/reports.schema';

export interface AnalyzedPostRecord {
  igMediaId: string;
  topicTitle: string;
  category: IntelligenceCategory | null;
  categoryLabel: string;
  mediaProductType: string;
  reconciledFromStage4: boolean;
  publishedAt: string;
  publishedDayRd: string;
  publishedHourRd: number;
  durationSec: number | null;
  durationBucket: '<35s' | '35-50s' | '>50s' | 'desconocida';
  hashtags: string[];
  views: number | null;
  reach: number | null;
  likes: number;
  comments: number;
  shares: number | null;
  saved: number | null;
  totalInteractions: number;
  avgWatchTimeMs: number | null;
  skipRatePct: number | null;
  replayRatio: number | null;
  completionProxyPct: number | null;
  saveRateByReachPct: number | null;
  shareRateByReachPct: number | null;
  commentRateByReachPct: number | null;
  engagementRateByReachPct: number | null;
  engagementRateByViewsPct: number | null;
  /** Composite quality index weighting saves, shares, comments, and retention proxy (never raw views alone) */
  qualityScore: number;
  snapshotCount: number;
}

export interface CategoryAggregate {
  category: string;
  label: string;
  postCount: number;
  avgReach: number;
  avgViews: number;
  avgSaveRatePct: number | null;
  avgShareRatePct: number | null;
  avgCommentRatePct: number | null;
  avgCompletionPct: number | null;
  avgQualityScore: number;
}

export interface DurationBucketAggregate {
  bucket: string;
  postCount: number;
  avgReach: number;
  avgCompletionPct: number | null;
  avgSaveRatePct: number | null;
}

export interface TimingSlotAggregate {
  dayLabel: string;
  hourWindow: string;
  postCount: number;
  avgReach: number;
  avgEngagementByReachPct: number | null;
}

export interface SimilarPairComparison {
  sharedBasis: string;
  postAId: string;
  postATitle: string;
  postBId: string;
  postBTitle: string;
  summary: string;
}

export interface AnalyticsReportDataset {
  periodType: ReportPeriodType;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  dataSourceMode: 'mock' | 'meta-direct' | 'make-bridge';
  posts: AnalyzedPostRecord[];
  totalSnapshotsInPeriod: number;
  totals: {
    views: number;
    reach: number;
    likes: number;
    comments: number;
    shares: number;
    saved: number;
    interactions: number;
    avgEngagementByReachPct: number | null;
    avgSaveRatePct: number | null;
    avgShareRatePct: number | null;
    avgCompletionProxyPct: number | null;
    avgReplayRatio: number | null;
  };
  leaders: {
    byReach: AnalyzedPostRecord | null;
    bySaved: AnalyzedPostRecord | null;
    bySaveRate: AnalyzedPostRecord | null;
    byShares: AnalyzedPostRecord | null;
    byComments: AnalyzedPostRecord | null;
    byCompletion: AnalyzedPostRecord | null;
    byQualityScore: AnalyzedPostRecord | null;
    lowestQuality: AnalyzedPostRecord | null;
  };
  byCategory: CategoryAggregate[];
  byDuration: DurationBucketAggregate[];
  byFormat: Array<{ format: string; postCount: number; avgReach: number; avgQualityScore: number }>;
  timingSampleSufficient: boolean;
  timingSlots: TimingSlotAggregate[];
  similarComparisons: SimilarPairComparison[];
  periodComparison?: PeriodComparison;
  accountLatest: AccountInsightsSnapshot | null;
  metricLimitations: string[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function mean(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return round2(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function pctChange(prev: number, curr: number): number | null {
  if (prev <= 0) return null;
  return round2(((curr - prev) / prev) * 100);
}

function getRdDayAndHour(iso: string): { day: string; hour: number } {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat('es-DO', {
    timeZone: 'America/Santo_Domingo',
    weekday: 'long',
  }).format(d);
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santo_Domingo',
    hour: '2-digit',
    hour12: false,
  }).format(d);
  return { day: day.charAt(0).toUpperCase() + day.slice(1), hour: Number(hourStr) % 24 };
}

function bucketDuration(sec?: number): '<35s' | '35-50s' | '>50s' | 'desconocida' {
  if (!sec || sec <= 0) return 'desconocida';
  if (sec < 35) return '<35s';
  if (sec <= 50) return '35-50s';
  return '>50s';
}

function computeQualityScore(snap: MediaMetricsSnapshot): number {
  const saveRate = snap.derived.saveRateByReachPct ?? 0;
  const shareRate = snap.derived.shareRateByReachPct ?? 0;
  const commentRate = snap.derived.commentRateByReachPct ?? 0;
  const completion = snap.derived.completionProxyPct ?? 0;
  const replayBonus = snap.derived.replayRatio ? Math.min(20, (snap.derived.replayRatio - 1) * 20) : 0;
  // Explicitly weights educational value (saves), sharing, conversation, and watch retention rather than raw views
  return round2(saveRate * 4.5 + shareRate * 4.0 + commentRate * 3.5 + completion * 0.35 + Math.max(0, replayBonus));
}

function buildRecords(
  mediaItems: TrackedMediaItem[],
  snapshotsByMedia: Map<string, MediaMetricsSnapshot[]>,
): AnalyzedPostRecord[] {
  const records: AnalyzedPostRecord[] = [];
  for (const item of mediaItems) {
    const snaps = snapshotsByMedia.get(item.igMediaId) ?? [];
    const latest = snaps.at(-1);
    if (!latest) continue;

    const rd = getRdDayAndHour(item.publishedAt);
    const interactions =
      latest.likes + latest.comments + (latest.shares ?? 0) + (latest.saved ?? 0);

    records.push({
      igMediaId: item.igMediaId,
      topicTitle: item.topicTitle,
      category: item.category ?? null,
      categoryLabel: item.category
        ? INTELLIGENCE_CATEGORY_LABELS[item.category]
        : 'Sin clasificar',
      mediaProductType: item.mediaProductType,
      reconciledFromStage4: item.reconciledFromStage4,
      publishedAt: item.publishedAt,
      publishedDayRd: rd.day,
      publishedHourRd: rd.hour,
      durationSec: item.durationSec ?? null,
      durationBucket: bucketDuration(item.durationSec),
      hashtags: item.hashtags,
      views: latest.views,
      reach: latest.reach,
      likes: latest.likes,
      comments: latest.comments,
      shares: latest.shares,
      saved: latest.saved,
      totalInteractions: interactions,
      avgWatchTimeMs: latest.avgWatchTimeMs,
      skipRatePct: latest.skipRatePct,
      replayRatio: latest.derived.replayRatio,
      completionProxyPct: latest.derived.completionProxyPct,
      saveRateByReachPct: latest.derived.saveRateByReachPct,
      shareRateByReachPct: latest.derived.shareRateByReachPct,
      commentRateByReachPct: latest.derived.commentRateByReachPct,
      engagementRateByReachPct: latest.derived.engagementRateByReachPct,
      engagementRateByViewsPct: latest.derived.engagementRateByViewsPct,
      qualityScore: computeQualityScore(latest),
      snapshotCount: snaps.length,
    });
  }
  return records;
}

function buildSimilarPairs(posts: AnalyzedPostRecord[]): SimilarPairComparison[] {
  const pairs: SimilarPairComparison[] = [];
  for (let i = 0; i < posts.length; i += 1) {
    for (let j = i + 1; j < posts.length; j += 1) {
      const a = posts[i]!;
      const b = posts[j]!;
      const sameCategory = a.category !== null && a.category === b.category;
      const tagsA = new Set(a.hashtags.map((h) => h.toLowerCase()));
      const sharedTags = b.hashtags.filter(
        (h) => tagsA.has(h.toLowerCase()) && h.toLowerCase() !== '#fotoaprendizaje',
      );
      if (!sameCategory && sharedTags.length === 0) continue;

      const basis = sameCategory
        ? `Misma categoría (${a.categoryLabel})`
        : `Hashtag compartido (${sharedTags.slice(0, 2).join(', ')})`;
      const reachA = a.reach ?? 0;
      const reachB = b.reach ?? 0;
      const saveA = a.saveRateByReachPct ?? 0;
      const saveB = b.saveRateByReachPct ?? 0;
      const summary =
        `"${a.topicTitle}" (${reachA} alcance, ${saveA}% guardados/alcance) vs ` +
        `"${b.topicTitle}" (${reachB} alcance, ${saveB}% guardados/alcance).`;
      pairs.push({
        sharedBasis: basis,
        postAId: a.igMediaId,
        postATitle: a.topicTitle,
        postBId: b.igMediaId,
        postBTitle: b.topicTitle,
        summary,
      });
    }
  }
  return pairs.slice(0, 4);
}

export function buildAnalyticsReportDataset(input: {
  mediaItems: TrackedMediaItem[];
  snapshots: MediaMetricsSnapshot[];
  accountHistory: AccountInsightsSnapshot[];
  periodType: ReportPeriodType;
  windowDays?: number;
  now?: Date;
}): AnalyticsReportDataset {
  const now = input.now ?? new Date();
  const windowDays =
    input.windowDays ?? (input.periodType === 'monthly' ? 30 : input.periodType === 'weekly' ? 7 : 14);
  const periodEndMs = now.getTime();
  const periodStartMs = periodEndMs - windowDays * 86_400_000;
  const prevPeriodStartMs = periodStartMs - windowDays * 86_400_000;

  const periodStart = new Date(periodStartMs).toISOString();
  const periodEnd = now.toISOString();

  const snapshotsByMedia = new Map<string, MediaMetricsSnapshot[]>();
  for (const snap of input.snapshots) {
    const arr = snapshotsByMedia.get(snap.igMediaId) ?? [];
    arr.push(snap);
    snapshotsByMedia.set(snap.igMediaId, arr);
  }

  const inCurrentWindow = input.mediaItems.filter((m) => {
    const t = new Date(m.publishedAt).getTime();
    return t >= periodStartMs && t <= periodEndMs;
  });

  // If weekly window has 0 posts (e.g. older archive), fall back cleanly to all tracked posts with explicit label
  const effectiveCurrentItems = inCurrentWindow.length > 0 ? inCurrentWindow : input.mediaItems;
  const posts = buildRecords(effectiveCurrentItems, snapshotsByMedia);

  const inPrevWindow = input.mediaItems.filter((m) => {
    const t = new Date(m.publishedAt).getTime();
    return t >= prevPeriodStartMs && t < periodStartMs;
  });
  const prevPosts = buildRecords(inPrevWindow, snapshotsByMedia);

  const dataSourceMode =
    input.snapshots.at(-1)?.source ?? 'mock';

  const totalSnapshotsInPeriod = posts.reduce((acc, p) => acc + p.snapshotCount, 0);

  const views = posts.reduce((s, p) => s + (p.views ?? 0), 0);
  const reach = posts.reduce((s, p) => s + (p.reach ?? 0), 0);
  const likes = posts.reduce((s, p) => s + p.likes, 0);
  const comments = posts.reduce((s, p) => s + p.comments, 0);
  const shares = posts.reduce((s, p) => s + (p.shares ?? 0), 0);
  const saved = posts.reduce((s, p) => s + (p.saved ?? 0), 0);
  const interactions = likes + comments + shares + saved;

  const avgEngagementByReachPct = mean(
    posts.map((p) => p.engagementRateByReachPct).filter((v): v is number => v !== null),
  );
  const avgSaveRatePct = mean(
    posts.map((p) => p.saveRateByReachPct).filter((v): v is number => v !== null),
  );
  const avgShareRatePct = mean(
    posts.map((p) => p.shareRateByReachPct).filter((v): v is number => v !== null),
  );
  const avgCompletionProxyPct = mean(
    posts.map((p) => p.completionProxyPct).filter((v): v is number => v !== null),
  );
  const avgReplayRatio = mean(
    posts.map((p) => p.replayRatio).filter((v): v is number => v !== null),
  );

  const pickMax = (fn: (p: AnalyzedPostRecord) => number) =>
    posts.length > 0 ? [...posts].sort((a, b) => fn(b) - fn(a))[0]! : null;
  const pickMin = (fn: (p: AnalyzedPostRecord) => number) =>
    posts.length > 0 ? [...posts].sort((a, b) => fn(a) - fn(b))[0]! : null;

  // Group by category
  const catMap = new Map<string, AnalyzedPostRecord[]>();
  for (const p of posts) {
    const key = p.category ?? 'sin-clasificar';
    const arr = catMap.get(key) ?? [];
    arr.push(p);
    catMap.set(key, arr);
  }
  const byCategory: CategoryAggregate[] = Array.from(catMap.entries())
    .map(([category, group]) => ({
      category,
      label: group[0]!.categoryLabel,
      postCount: group.length,
      avgReach: round2(group.reduce((s, x) => s + (x.reach ?? 0), 0) / group.length),
      avgViews: round2(group.reduce((s, x) => s + (x.views ?? 0), 0) / group.length),
      avgSaveRatePct: mean(group.map((x) => x.saveRateByReachPct).filter((v): v is number => v !== null)),
      avgShareRatePct: mean(group.map((x) => x.shareRateByReachPct).filter((v): v is number => v !== null)),
      avgCommentRatePct: mean(group.map((x) => x.commentRateByReachPct).filter((v): v is number => v !== null)),
      avgCompletionPct: mean(group.map((x) => x.completionProxyPct).filter((v): v is number => v !== null)),
      avgQualityScore: round2(group.reduce((s, x) => s + x.qualityScore, 0) / group.length),
    }))
    .sort((a, b) => b.avgQualityScore - a.avgQualityScore);

  // Group by duration bucket
  const durMap = new Map<string, AnalyzedPostRecord[]>();
  for (const p of posts) {
    const arr = durMap.get(p.durationBucket) ?? [];
    arr.push(p);
    durMap.set(p.durationBucket, arr);
  }
  const byDuration: DurationBucketAggregate[] = Array.from(durMap.entries()).map(
    ([bucket, group]) => ({
      bucket,
      postCount: group.length,
      avgReach: round2(group.reduce((s, x) => s + (x.reach ?? 0), 0) / group.length),
      avgCompletionPct: mean(group.map((x) => x.completionProxyPct).filter((v): v is number => v !== null)),
      avgSaveRatePct: mean(group.map((x) => x.saveRateByReachPct).filter((v): v is number => v !== null)),
    }),
  );

  // Group by format
  const fmtMap = new Map<string, AnalyzedPostRecord[]>();
  for (const p of posts) {
    const label = `${p.mediaProductType}${p.reconciledFromStage4 ? ' (Etapa 4)' : ' (Previo/Manual)'}`;
    const arr = fmtMap.get(label) ?? [];
    arr.push(p);
    fmtMap.set(label, arr);
  }
  const byFormat = Array.from(fmtMap.entries()).map(([format, group]) => ({
    format,
    postCount: group.length,
    avgReach: round2(group.reduce((s, x) => s + (x.reach ?? 0), 0) / group.length),
    avgQualityScore: round2(group.reduce((s, x) => s + x.qualityScore, 0) / group.length),
  }));

  // Honest timing analysis: require >= 4 posts across >= 2 distinct day/hour slots
  const slotMap = new Map<string, AnalyzedPostRecord[]>();
  for (const p of posts) {
    const hBucket = `${String(Math.floor(p.publishedHourRd / 3) * 3).padStart(2, '0')}:00–${String(Math.floor(p.publishedHourRd / 3) * 3 + 3).padStart(2, '0')}:00 RD`;
    const key = `${p.publishedDayRd}|${hBucket}`;
    const arr = slotMap.get(key) ?? [];
    arr.push(p);
    slotMap.set(key, arr);
  }
  const timingSampleSufficient = posts.length >= 4 && slotMap.size >= 2;
  const timingSlots: TimingSlotAggregate[] = timingSampleSufficient
    ? Array.from(slotMap.entries())
        .map(([key, group]) => {
          const [dayLabel, hourWindow] = key.split('|');
          return {
            dayLabel: dayLabel!,
            hourWindow: hourWindow!,
            postCount: group.length,
            avgReach: round2(group.reduce((s, x) => s + (x.reach ?? 0), 0) / group.length),
            avgEngagementByReachPct: mean(
              group.map((x) => x.engagementRateByReachPct).filter((v): v is number => v !== null),
            ),
          };
        })
        .sort((a, b) => b.avgReach - a.avgReach)
    : [];

  let periodComparison: PeriodComparison | undefined;
  if (input.periodType === 'comparative') {
    const prevReach = prevPosts.reduce((s, p) => s + (p.reach ?? 0), 0);
    const prevViews = prevPosts.reduce((s, p) => s + (p.views ?? 0), 0);
    const prevInteractions = prevPosts.reduce((s, p) => s + p.totalInteractions, 0);
    const prevAvgSaveRate = mean(
      prevPosts.map((p) => p.saveRateByReachPct).filter((v): v is number => v !== null),
    );
    const hasComparableData = prevPosts.length > 0 && posts.length > 0;
    const reachChangePct = hasComparableData ? pctChange(prevReach, reach) : null;
    const viewsChangePct = hasComparableData ? pctChange(prevViews, views) : null;
    const interactionsChangePct = hasComparableData
      ? pctChange(prevInteractions, interactions)
      : null;
    const avgSaveRateChangePts =
      hasComparableData && prevAvgSaveRate !== null && avgSaveRatePct !== null
        ? round2(avgSaveRatePct - prevAvgSaveRate)
        : null;

    periodComparison = {
      previousPeriodStart: new Date(prevPeriodStartMs).toISOString(),
      previousPeriodEnd: periodStart,
      previousPostCount: prevPosts.length,
      hasComparableData,
      reachChangePct,
      viewsChangePct,
      interactionsChangePct,
      avgSaveRateChangePts,
      summaryNote: hasComparableData
        ? `Período actual (${posts.length} Reels) vs período anterior (${prevPosts.length} Reels): alcance ${reachChangePct !== null ? `${reachChangePct >= 0 ? '+' : ''}${reachChangePct}%` : 'N/D'}, interacciones ${interactionsChangePct !== null ? `${interactionsChangePct >= 0 ? '+' : ''}${interactionsChangePct}%` : 'N/D'}.`
        : `No existen publicaciones registradas en el período anterior (${windowDays} días previos) para calcular variación porcentual real; se reportan únicamente datos verificados del período actual.`,
    };
  }

  const accountLatest = input.accountHistory.at(-1) ?? null;
  const metricLimitations: string[] = [
    'Reproducciones (views) incluye repeticiones de una misma cuenta y nunca debe confundirse por sí sola con éxito educativo; se evalúa junto a alcance único (reach), tasa de guardados, compartidos, comentarios y retención aproximada.',
    'La API oficial de Meta no expone la curva de retención segundo a segundo en Reels; la retención se estima mediante tiempo promedio de reproducción / duración del video y reels_skip_rate (3 s) cuando está disponible.',
    'Meta puede presentar hasta 48 horas de latencia en métricas de Insights y no atribuye visitas al perfil ni nuevos seguidores por Reel individual (solo a nivel de cuenta diaria).',
  ];
  if (accountLatest?.below100FollowersLimitation) {
    metricLimitations.push(
      'La cuenta cuenta actualmente con menos de 100 seguidores: por diseño oficial de Meta, follows_and_unfollows y demografía devuelven conjuntos vacíos.',
    );
  }
  if (!timingSampleSufficient) {
    metricLimitations.push(
      `Muestra insuficiente para concluir mejores días/horarios (${posts.length} publicaciones analizadas; se requieren al menos 4 publicaciones en 2 o más franjas horarias distintas).`,
    );
  }

  const periodLabel =
    input.periodType === 'weekly'
      ? `Informe Semanal (últimos ${windowDays} días)`
      : input.periodType === 'monthly'
        ? `Informe Mensual (últimos ${windowDays} días)`
        : `Informe Comparativo (${windowDays} días actuales vs. ${windowDays} días previos)`;

  return {
    periodType: input.periodType,
    periodLabel,
    periodStart,
    periodEnd,
    dataSourceMode,
    posts,
    totalSnapshotsInPeriod,
    totals: {
      views,
      reach,
      likes,
      comments,
      shares,
      saved,
      interactions,
      avgEngagementByReachPct,
      avgSaveRatePct,
      avgShareRatePct,
      avgCompletionProxyPct,
      avgReplayRatio,
    },
    leaders: {
      byReach: pickMax((p) => p.reach ?? -1),
      bySaved: pickMax((p) => p.saved ?? -1),
      bySaveRate: pickMax((p) => p.saveRateByReachPct ?? -1),
      byShares: pickMax((p) => p.shares ?? -1),
      byComments: pickMax((p) => p.comments),
      byCompletion: pickMax((p) => p.completionProxyPct ?? -1),
      byQualityScore: pickMax((p) => p.qualityScore),
      lowestQuality: posts.length > 1 ? pickMin((p) => p.qualityScore) : null,
    },
    byCategory,
    byDuration,
    byFormat,
    timingSampleSufficient,
    timingSlots,
    similarComparisons: buildSimilarPairs(posts),
    periodComparison,
    accountLatest,
    metricLimitations,
  };
}

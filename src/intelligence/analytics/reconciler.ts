import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { type RemoteInstagramMedia } from '../instagram/adapter';
import { type IntelligenceCategory } from '../schema/config.schema';
import { deriveTopicTitleFromCaption, extractHashtags } from './metrics-engine';

interface Stage4HistoryEntryLike {
  postId?: string;
  topicTitle?: string;
  category?: string;
  projectSlug?: string;
  mediaId?: string;
  publishedAt?: string;
  status?: string;
}

interface Stage4QueueItemLike {
  id?: string;
  topicTitle?: string;
  category?: string;
  projectSlug?: string;
  copy?: { fullCaption?: string };
  qualityCheck?: { durationSec?: number };
}

export interface ReconciledMediaMetadata {
  topicTitle: string;
  category?: IntelligenceCategory;
  stage4Category?: string;
  durationSec?: number;
  localPostId?: string;
  localProjectSlug?: string;
  reconciledFromStage4: boolean;
  reconciliationScore?: number;
}

const STOPWORDS = new Set([
  'para', 'como', 'con', 'los', 'las', 'del', 'que', 'una', 'unos', 'unas', 'por',
  'tus', 'sin', 'mas', 'más', 'este', 'esta', 'esto', 'sobre', 'paso', 'fotoaprendizaje',
]);

function tokenize(text: string): Set<string> {
  const normalized = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ');
  const tokens = new Set<string>();
  for (const word of normalized.split(/\s+/)) {
    if (word.length >= 4 && !STOPWORDS.has(word)) {
      tokens.add(word);
    }
  }
  return tokens;
}

function tokenOverlapScore(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const t of a) {
    if (b.has(t)) shared += 1;
  }
  return shared / Math.min(a.size, b.size);
}

/**
 * Maps Stage 4's 5 categories + caption signals into Stage 5's 8 intelligence categories
 * without altering Stage 4's enum or files.
 */
export function inferIntelligenceCategory(
  text: string,
  stage4Category?: string,
): IntelligenceCategory | undefined {
  const lower = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (stage4Category === 'fotografia-escolar' || /escolar|colegio|graduacion/.test(lower)) {
    return 'fotografia-escolar';
  }
  if (
    stage4Category === 'retoque' ||
    /photoshop|retoque|frecuencias|piel|lightroom|edicion/.test(lower)
  ) {
    return 'photoshop-y-retoque';
  }
  if (/negocio|emprend|cliente|precio|ingresos|rentable|vender/.test(lower)) {
    return 'negocio-y-emprendimiento';
  }
  if (/telefono|movil|celular|smartphone|iphone|android/.test(lower)) {
    return 'fotografia-movil';
  }
  if (/iluminacion|luz natural|composicion|tercios|flash|ventana|sombra/.test(lower)) {
    return 'iluminacion-y-composicion';
  }
  if (
    stage4Category === 'camaras' ||
    /iso|obturacion|diafragma|apertura|triangulo|lente|camara|manual|enfoque/.test(lower)
  ) {
    return 'fotografia-y-camara';
  }
  if (stage4Category === 'cultura' || /historia|curiosidad|fotografo celebre/.test(lower)) {
    return 'cultura-fotografica';
  }
  if (stage4Category === 'consejos' || /principiante|consejo|error|empezar/.test(lower)) {
    return 'consejos-principiantes';
  }
  return undefined;
}

export interface Stage4ReconcilerOptions {
  automationDir?: string;
  projectsDir?: string;
}

/**
 * STRICTLY READ-ONLY reconciler linking remote Instagram Media IDs to Stage 4's
 * local history.json (which stores synthetic "make-*" IDs from async Make webhooks)
 * and queue/project metadata (topicTitle, category, durationSec).
 */
export class Stage4HistoryReconciler {
  private readonly automationDir: string;
  private readonly projectsDir: string;

  constructor(options: Stage4ReconcilerOptions = {}) {
    this.automationDir = options.automationDir ?? path.resolve(process.cwd(), 'automation');
    this.projectsDir = options.projectsDir ?? path.resolve(process.cwd(), 'projects');
  }

  private async loadStage4Records(): Promise<{
    history: Stage4HistoryEntryLike[];
    queueByPostId: Map<string, Stage4QueueItemLike>;
  }> {
    let history: Stage4HistoryEntryLike[] = [];
    const queueByPostId = new Map<string, Stage4QueueItemLike>();

    const historyPath = path.join(this.automationDir, 'history.json');
    if (existsSync(historyPath)) {
      try {
        const parsed = JSON.parse(await readFile(historyPath, 'utf-8')) as {
          entries?: Stage4HistoryEntryLike[];
        };
        history = (parsed.entries ?? []).filter((e) => e.status === 'published');
      } catch {
        // Never fail Stage 5 if Stage 4 file is temporarily unavailable
      }
    }

    const queuePath = path.join(this.automationDir, 'queue.json');
    if (existsSync(queuePath)) {
      try {
        const parsed = JSON.parse(await readFile(queuePath, 'utf-8')) as {
          items?: Stage4QueueItemLike[];
        };
        for (const item of parsed.items ?? []) {
          if (item.id) queueByPostId.set(item.id, item);
        }
      } catch {
        // Ignore read issues gracefully
      }
    }

    return { history, queueByPostId };
  }

  private async readProjectDuration(projectSlug?: string): Promise<number | undefined> {
    if (!projectSlug) return undefined;
    const sbPath = path.join(this.projectsDir, projectSlug, 'storyboard.json');
    if (!existsSync(sbPath)) return undefined;
    try {
      const parsed = JSON.parse(await readFile(sbPath, 'utf-8')) as {
        meta?: { totalDurationSec?: number; targetDurationSec?: number };
      };
      return parsed.meta?.totalDurationSec ?? parsed.meta?.targetDurationSec;
    } catch {
      return undefined;
    }
  }

  public async reconcile(media: RemoteInstagramMedia): Promise<ReconciledMediaMetadata> {
    const { history, queueByPostId } = await this.loadStage4Records();
    const mediaTokens = tokenize(`${media.caption} ${extractHashtags(media.caption).join(' ')}`);
    const mediaTime = new Date(media.publishedAt).getTime();

    let bestMatch: Stage4HistoryEntryLike | undefined;
    let bestScore = 0;

    for (const entry of history) {
      // Exact numeric IG Media ID match takes priority if ever stored directly
      if (entry.mediaId && entry.mediaId === media.igMediaId) {
        bestMatch = entry;
        bestScore = 1;
        break;
      }

      const queueItem = entry.postId ? queueByPostId.get(entry.postId) : undefined;
      const candidateText = [
        entry.topicTitle ?? '',
        entry.projectSlug ?? '',
        queueItem?.copy?.fullCaption ?? '',
      ].join(' ');
      const overlap = tokenOverlapScore(tokenize(candidateText), mediaTokens);

      let timeScore = 0;
      if (entry.publishedAt) {
        const diffHours = Math.abs(mediaTime - new Date(entry.publishedAt).getTime()) / 3_600_000;
        if (diffHours <= 2) timeScore = 1;
        else if (diffHours <= 24) timeScore = 0.7;
        else if (diffHours <= 72) timeScore = 0.35;
      }

      const combined = overlap * 0.65 + timeScore * 0.35;
      if (combined > bestScore) {
        bestScore = combined;
        bestMatch = entry;
      }
    }

    // Require solid confidence (>= 0.45) to avoid false matches on older manual Reels
    if (bestMatch && bestScore >= 0.45) {
      const queueItem = bestMatch.postId ? queueByPostId.get(bestMatch.postId) : undefined;
      const durationSec =
        media.durationSec ??
        queueItem?.qualityCheck?.durationSec ??
        (await this.readProjectDuration(bestMatch.projectSlug));

      const topicTitle =
        bestMatch.topicTitle ?? deriveTopicTitleFromCaption(media.caption, media.igMediaId);

      return {
        topicTitle,
        category: inferIntelligenceCategory(
          `${topicTitle} ${media.caption}`,
          bestMatch.category,
        ),
        stage4Category: bestMatch.category,
        durationSec,
        localPostId: bestMatch.postId,
        localProjectSlug: bestMatch.projectSlug,
        reconciledFromStage4: true,
        reconciliationScore: Math.round(bestScore * 100) / 100,
      };
    }

    const fallbackTitle = deriveTopicTitleFromCaption(media.caption, media.igMediaId);
    return {
      topicTitle: fallbackTitle,
      category: inferIntelligenceCategory(media.caption),
      durationSec: media.durationSec,
      reconciledFromStage4: false,
    };
  }
}

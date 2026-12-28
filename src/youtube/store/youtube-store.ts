import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { appendFile, mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  type YouTubeAuditEvent,
  youtubeAuditEventSchema,
  type YouTubeConfig,
  youtubeConfigSchema,
  type YouTubeHistoryEntry,
  type YouTubeHistoryFile,
  youtubeHistoryFileSchema,
  type YouTubeQueueFile,
  youtubeQueueFileSchema,
  type YouTubeQueueItem,
  type YouTubeStatsSnapshot,
  youtubeStatsSnapshotSchema,
} from '../schema/youtube.schema';

export interface ReusableStage4Video {
  sourceType: 'stage4-queue' | 'stage4-history' | 'project-mp4';
  sourcePostId?: string;
  sourceIdempotencyKey?: string;
  projectSlug: string;
  category: string;
  topicTitle: string;
  mp4Path?: string;
  mp4ExistsOnDisk: boolean;
  fallbackVideoUrl?: string;
  sourceCaption?: string;
  learningSummary?: string;
  practicalTip?: string;
  engagementQuestion?: string;
  sourceHashtags?: string[];
  instagramStatus?: string;
  instagramPublishedAt?: string;
}

/**
 * Isolated Stage 6 YouTube store under data/youtube/.
 * NEVER writes to Stage 4 (automation/*) or Stage 5 (data/stage5/*).
 */
export class YouTubeStore {
  public readonly baseDir: string;
  public readonly configPath: string;
  public readonly queuePath: string;
  public readonly historyPath: string;
  public readonly statsPath: string;
  public readonly auditPath: string;

  constructor(baseDir: string = path.resolve(process.cwd(), 'data', 'youtube')) {
    this.baseDir = baseDir;
    this.configPath = path.join(baseDir, 'config.json');
    this.queuePath = path.join(baseDir, 'queue.json');
    this.historyPath = path.join(baseDir, 'history.json');
    this.statsPath = path.join(baseDir, 'stats.jsonl');
    this.auditPath = path.join(baseDir, 'audit.jsonl');
  }

  private async ensureDir(): Promise<void> {
    await mkdir(this.baseDir, { recursive: true });
  }

  private async writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
    await this.ensureDir();
    const tmpPath = `${filePath}.tmp-${process.pid}-${randomUUID()}`;
    await writeFile(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
    await rename(tmpPath, filePath);
  }

  public async loadConfig(): Promise<YouTubeConfig> {
    await this.ensureDir();
    if (!existsSync(this.configPath)) {
      const defaults = youtubeConfigSchema.parse({ updatedAt: new Date().toISOString() });
      await this.writeJsonAtomic(this.configPath, defaults);
      return defaults;
    }
    const raw = JSON.parse(await readFile(this.configPath, 'utf-8'));
    return youtubeConfigSchema.parse(raw);
  }

  public async saveConfig(patch: Partial<YouTubeConfig>): Promise<YouTubeConfig> {
    const current = await this.loadConfig();
    const merged = youtubeConfigSchema.parse({
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
    await this.writeJsonAtomic(this.configPath, merged);
    await this.appendAudit('youtube.config_updated', 'info', {
      adapterMode: merged.adapterMode,
      defaultPrivacyStatus: merged.defaultPrivacyStatus,
      allowPublicPublishing: merged.allowPublicPublishing,
      killSwitch: merged.killSwitch,
    });
    return merged;
  }

  public async loadQueue(): Promise<YouTubeQueueFile> {
    await this.ensureDir();
    if (!existsSync(this.queuePath)) {
      const empty = youtubeQueueFileSchema.parse({
        version: '6.0.0',
        updatedAt: new Date().toISOString(),
        items: [],
      });
      await this.writeJsonAtomic(this.queuePath, empty);
      return empty;
    }
    const raw = JSON.parse(await readFile(this.queuePath, 'utf-8'));
    return youtubeQueueFileSchema.parse(raw);
  }

  public async saveQueue(file: YouTubeQueueFile): Promise<YouTubeQueueFile> {
    const parsed = youtubeQueueFileSchema.parse({
      ...file,
      updatedAt: new Date().toISOString(),
    });
    await this.writeJsonAtomic(this.queuePath, parsed);
    return parsed;
  }

  public async upsertQueueItem(item: YouTubeQueueItem): Promise<YouTubeQueueFile> {
    const file = await this.loadQueue();
    const idx = file.items.findIndex(
      (x) => x.id === item.id || x.ytIdempotencyKey === item.ytIdempotencyKey,
    );
    const nextItems = [...file.items];
    if (idx >= 0) {
      nextItems[idx] = item;
    } else {
      nextItems.unshift(item);
    }
    return this.saveQueue({ ...file, items: nextItems });
  }

  public async loadHistory(): Promise<YouTubeHistoryFile> {
    await this.ensureDir();
    if (!existsSync(this.historyPath)) {
      const empty = youtubeHistoryFileSchema.parse({
        version: '6.0.0',
        updatedAt: new Date().toISOString(),
        entries: [],
      });
      await this.writeJsonAtomic(this.historyPath, empty);
      return empty;
    }
    const raw = JSON.parse(await readFile(this.historyPath, 'utf-8'));
    return youtubeHistoryFileSchema.parse(raw);
  }

  public async appendHistory(entry: YouTubeHistoryEntry): Promise<YouTubeHistoryFile> {
    const file = await this.loadHistory();
    const next = youtubeHistoryFileSchema.parse({
      version: '6.0.0',
      updatedAt: new Date().toISOString(),
      entries: [entry, ...file.entries],
    });
    await this.writeJsonAtomic(this.historyPath, next);
    return next;
  }

  public async appendStatsSnapshot(
    snapshot: YouTubeStatsSnapshot,
  ): Promise<{ appended: boolean }> {
    await this.ensureDir();
    const validated = youtubeStatsSnapshotSchema.parse(snapshot);
    const existing = await this.loadStatsSnapshots(validated.youtubeVideoId);
    if (existing.some((s) => s.snapshotId === validated.snapshotId)) {
      return { appended: false };
    }
    await appendFile(this.statsPath, JSON.stringify(validated) + '\n', 'utf-8');
    return { appended: true };
  }

  public async loadStatsSnapshots(youtubeVideoId?: string): Promise<YouTubeStatsSnapshot[]> {
    if (!existsSync(this.statsPath)) return [];
    const text = await readFile(this.statsPath, 'utf-8');
    const out: YouTubeStatsSnapshot[] = [];
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = youtubeStatsSnapshotSchema.parse(JSON.parse(trimmed));
        if (!youtubeVideoId || parsed.youtubeVideoId === youtubeVideoId) {
          out.push(parsed);
        }
      } catch {
        // Ignore malformed partial line
      }
    }
    return out;
  }

  public async appendAudit(
    event: string,
    level: 'info' | 'warn' | 'error' = 'info',
    detail: Record<string, unknown> = {},
  ): Promise<void> {
    await this.ensureDir();
    const rec: YouTubeAuditEvent = youtubeAuditEventSchema.parse({
      ts: new Date().toISOString(),
      event,
      level,
      detail,
    });
    await appendFile(this.auditPath, JSON.stringify(rec) + '\n', 'utf-8');
  }

  public async loadAuditEvents(limit = 50): Promise<YouTubeAuditEvent[]> {
    if (!existsSync(this.auditPath)) return [];
    const text = await readFile(this.auditPath, 'utf-8');
    const out: YouTubeAuditEvent[] = [];
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        out.push(youtubeAuditEventSchema.parse(JSON.parse(trimmed)));
      } catch {
        // Ignore malformed line
      }
    }
    return out.slice(-limit);
  }
}

/**
 * Strictly READ-ONLY discovery of already-rendered MP4s from Stage 4 (automation/queue.json,
 * automation/history.json) and projects/* so YouTube Shorts reuses the exact same MP4
 * without re-rendering or modifying Stage 4.
 */
export async function discoverReusableStage4Videos(
  repoRoot: string = process.cwd(),
): Promise<ReusableStage4Video[]> {
  const bySlug = new Map<string, ReusableStage4Video>();

  const queuePath = path.join(repoRoot, 'automation', 'queue.json');
  if (existsSync(queuePath)) {
    try {
      const raw = JSON.parse(await readFile(queuePath, 'utf-8')) as {
        items?: Array<{
          id?: string;
          idempotencyKey?: string;
          projectSlug?: string;
          category?: string;
          topicTitle?: string;
          mp4Path?: string;
          status?: string;
          publishedAt?: string;
          copy?: {
            fullCaption?: string;
            learningSummary?: string;
            practicalTip?: string;
            engagementQuestion?: string;
            hashtags?: string[];
          };
        }>;
      };
      for (const item of raw.items ?? []) {
        if (!item.projectSlug) continue;
        const resolvedMp4 = item.mp4Path
          ? path.isAbsolute(item.mp4Path)
            ? item.mp4Path
            : path.resolve(repoRoot, item.mp4Path)
          : undefined;
        bySlug.set(item.projectSlug, {
          sourceType: 'stage4-queue',
          sourcePostId: item.id,
          sourceIdempotencyKey: item.idempotencyKey,
          projectSlug: item.projectSlug,
          category: item.category ?? 'general',
          topicTitle: item.topicTitle ?? item.projectSlug,
          mp4Path: resolvedMp4,
          mp4ExistsOnDisk: Boolean(resolvedMp4 && existsSync(resolvedMp4)),
          sourceCaption: item.copy?.fullCaption,
          learningSummary: item.copy?.learningSummary,
          practicalTip: item.copy?.practicalTip,
          engagementQuestion: item.copy?.engagementQuestion,
          sourceHashtags: item.copy?.hashtags,
          instagramStatus: item.status,
          instagramPublishedAt: item.publishedAt,
        });
      }
    } catch {
      // Never fail discovery if Stage 4 file is unreadable
    }
  }

  const historyPath = path.join(repoRoot, 'automation', 'history.json');
  if (existsSync(historyPath)) {
    try {
      const raw = JSON.parse(await readFile(historyPath, 'utf-8')) as {
        entries?: Array<{
          postId?: string;
          idempotencyKey?: string;
          projectSlug?: string;
          category?: string;
          topicTitle?: string;
          status?: string;
          videoUrl?: string;
          publishedAt?: string;
        }>;
      };
      for (const entry of raw.entries ?? []) {
        if (!entry.projectSlug) continue;
        const existing = bySlug.get(entry.projectSlug);
        if (existing) {
          existing.fallbackVideoUrl = existing.fallbackVideoUrl ?? entry.videoUrl;
          existing.instagramStatus = existing.instagramStatus ?? entry.status;
          existing.instagramPublishedAt = existing.instagramPublishedAt ?? entry.publishedAt;
          continue;
        }
        // Try matching known local rendered MP4s inside projects/
        const candidateMp4s = [
          path.join(repoRoot, 'projects', entry.projectSlug, `${entry.projectSlug}-9x16.mp4`),
          path.join(repoRoot, 'projects', 'reel-pixar-triangulo-final', 'reel-pixar-triangulo-elevenlabs-9x16.mp4'),
          path.join(repoRoot, 'projects', 'reel-retoque-3d-v2', 'retoque-de-piel-ig-ready.mp4'),
        ];
        let matchedPath: string | undefined;
        if (entry.projectSlug.includes('triangulo') && existsSync(candidateMp4s[1]!)) {
          matchedPath = candidateMp4s[1];
        } else if (entry.projectSlug.includes('retoque') && existsSync(candidateMp4s[2]!)) {
          matchedPath = candidateMp4s[2];
        } else if (existsSync(candidateMp4s[0]!)) {
          matchedPath = candidateMp4s[0];
        }

        bySlug.set(entry.projectSlug, {
          sourceType: 'stage4-history',
          sourcePostId: entry.postId,
          sourceIdempotencyKey: entry.idempotencyKey,
          projectSlug: entry.projectSlug,
          category: entry.category ?? 'general',
          topicTitle: entry.topicTitle ?? entry.projectSlug,
          mp4Path: matchedPath,
          mp4ExistsOnDisk: Boolean(matchedPath && existsSync(matchedPath)),
          fallbackVideoUrl: entry.videoUrl,
          instagramStatus: entry.status,
          instagramPublishedAt: entry.publishedAt,
        });
      }
    } catch {
      // Keep discovery resilient
    }
  }

  // Also detect any standalone 9x16 MP4 inside projects/ not already listed
  const projectsDir = path.join(repoRoot, 'projects');
  if (existsSync(projectsDir)) {
    try {
      const dirs = await readdir(projectsDir, { withFileTypes: true });
      for (const d of dirs) {
        if (!d.isDirectory() || bySlug.has(d.name)) continue;
        const stdMp4 = path.join(projectsDir, d.name, `${d.name}-9x16.mp4`);
        if (existsSync(stdMp4)) {
          bySlug.set(d.name, {
            sourceType: 'project-mp4',
            projectSlug: d.name,
            category: 'general',
            topicTitle: d.name.replace(/-/g, ' '),
            mp4Path: stdMp4,
            mp4ExistsOnDisk: true,
          });
        }
      }
    } catch {
      // Ignore directory read error
    }
  }

  return [...bySlug.values()];
}

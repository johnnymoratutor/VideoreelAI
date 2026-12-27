import { existsSync } from 'node:fs';
import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  type AccountInsightsSnapshot,
  accountInsightsSnapshotSchema,
  type IntelligenceAuditEvent,
  intelligenceAuditEventSchema,
  type MediaIndexFile,
  mediaIndexFileSchema,
  type MediaMetricsSnapshot,
  mediaMetricsSnapshotSchema,
  type TrackedMediaItem,
  trackedMediaItemSchema,
} from '../schema/analytics.schema';
import {
  type IntelligenceConfig,
  intelligenceConfigSchema,
} from '../schema/config.schema';

/**
 * Isolated append-only store for Stage 5 (data/stage5/).
 * Never reads or mutates Stage 4 files (automation/*), guaranteeing zero impact
 * on production Reel publishing.
 */
export class IntelligenceStore {
  public readonly baseDir: string;
  public readonly configPath: string;
  public readonly mediaIndexPath: string;
  public readonly snapshotsPath: string;
  public readonly accountHistoryPath: string;
  public readonly auditPath: string;

  constructor(baseDir: string = path.resolve(process.cwd(), 'data', 'stage5')) {
    this.baseDir = baseDir;
    this.configPath = path.join(baseDir, 'config.json');
    this.mediaIndexPath = path.join(baseDir, 'media-index.json');
    this.snapshotsPath = path.join(baseDir, 'snapshots.jsonl');
    this.accountHistoryPath = path.join(baseDir, 'account-history.jsonl');
    this.auditPath = path.join(baseDir, 'audit.jsonl');
  }

  private async ensureDir(): Promise<void> {
    await mkdir(this.baseDir, { recursive: true });
  }

  private async writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
    await this.ensureDir();
    const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
    await writeFile(tmpPath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
    await rename(tmpPath, filePath);
  }

  public async loadConfig(): Promise<IntelligenceConfig> {
    await this.ensureDir();
    if (!existsSync(this.configPath)) {
      const defaults = intelligenceConfigSchema.parse({
        updatedAt: new Date().toISOString(),
      });
      await this.writeJsonAtomic(this.configPath, defaults);
      return defaults;
    }
    const raw = JSON.parse(await readFile(this.configPath, 'utf-8'));
    return intelligenceConfigSchema.parse(raw);
  }

  public async saveConfig(patch: Partial<IntelligenceConfig>): Promise<IntelligenceConfig> {
    const current = await this.loadConfig();
    const merged = intelligenceConfigSchema.parse({
      ...current,
      ...patch,
      autoReplyPolicy: {
        ...current.autoReplyPolicy,
        ...(patch.autoReplyPolicy ?? {}),
      },
      syncPolicy: {
        ...current.syncPolicy,
        ...(patch.syncPolicy ?? {}),
      },
      rateLimit: {
        ...current.rateLimit,
        ...(patch.rateLimit ?? {}),
      },
      updatedAt: new Date().toISOString(),
    });
    await this.writeJsonAtomic(this.configPath, merged);
    await this.appendAudit('config.updated', 'info', {
      adapterMode: merged.adapterMode,
      killSwitch: merged.killSwitch,
      autoReplyEnabled: merged.autoReplyEnabled,
      autoReplyCategories: merged.autoReplyPolicy.enabledCategories,
    });
    return merged;
  }

  public async loadMediaIndex(): Promise<MediaIndexFile> {
    await this.ensureDir();
    if (!existsSync(this.mediaIndexPath)) {
      const empty = mediaIndexFileSchema.parse({
        version: '5.0.0',
        updatedAt: new Date().toISOString(),
        items: [],
      });
      await this.writeJsonAtomic(this.mediaIndexPath, empty);
      return empty;
    }
    const raw = JSON.parse(await readFile(this.mediaIndexPath, 'utf-8'));
    return mediaIndexFileSchema.parse(raw);
  }

  /**
   * Upserts tracked media items deduplicated by igMediaId while preserving
   * previously collected metadata (firstSeenAt, durationSec, Stage 4 reconciliation).
   */
  public async upsertMediaItems(
    incoming: TrackedMediaItem[],
  ): Promise<{ index: MediaIndexFile; addedCount: number }> {
    const current = await this.loadMediaIndex();
    const map = new Map<string, TrackedMediaItem>();
    for (const item of current.items) {
      map.set(item.igMediaId, item);
    }

    let addedCount = 0;
    for (const rawItem of incoming) {
      const parsed = trackedMediaItemSchema.parse(rawItem);
      const existing = map.get(parsed.igMediaId);
      if (!existing) {
        map.set(parsed.igMediaId, parsed);
        addedCount += 1;
      } else {
        map.set(
          parsed.igMediaId,
          trackedMediaItemSchema.parse({
            ...existing,
            ...parsed,
            firstSeenAt: existing.firstSeenAt,
            durationSec: parsed.durationSec ?? existing.durationSec,
            localPostId: parsed.localPostId ?? existing.localPostId,
            localProjectSlug: parsed.localProjectSlug ?? existing.localProjectSlug,
            reconciledFromStage4:
              parsed.reconciledFromStage4 || existing.reconciledFromStage4,
            reconciliationScore:
              parsed.reconciliationScore ?? existing.reconciliationScore,
            category: parsed.category ?? existing.category,
            stage4Category: parsed.stage4Category ?? existing.stage4Category,
            lastSyncedAt: parsed.lastSyncedAt ?? existing.lastSyncedAt,
          }),
        );
      }
    }

    const sortedItems = Array.from(map.values()).sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt),
    );
    const updated = mediaIndexFileSchema.parse({
      version: '5.0.0',
      updatedAt: new Date().toISOString(),
      items: sortedItems,
    });
    await this.writeJsonAtomic(this.mediaIndexPath, updated);
    return { index: updated, addedCount };
  }

  public async loadSnapshots(igMediaId?: string): Promise<MediaMetricsSnapshot[]> {
    await this.ensureDir();
    if (!existsSync(this.snapshotsPath)) return [];
    const text = await readFile(this.snapshotsPath, 'utf-8');
    const results: MediaMetricsSnapshot[] = [];
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = mediaMetricsSnapshotSchema.parse(JSON.parse(trimmed));
        if (!igMediaId || parsed.igMediaId === igMediaId) {
          results.push(parsed);
        }
      } catch {
        // Ignore malformed trailing line if a prior process crashed mid-write
      }
    }
    return results.sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  }

  /**
   * Appends a new media snapshot strictly without overwriting history.
   * Deduplicates by dedupeKey so retries in the same minute never create duplicate rows.
   */
  public async appendSnapshot(
    snapshot: MediaMetricsSnapshot,
  ): Promise<{ appended: boolean; snapshot: MediaMetricsSnapshot }> {
    const validated = mediaMetricsSnapshotSchema.parse(snapshot);
    const existing = await this.loadSnapshots(validated.igMediaId);
    if (existing.some((s) => s.dedupeKey === validated.dedupeKey)) {
      return { appended: false, snapshot: validated };
    }
    await this.ensureDir();
    await appendFile(this.snapshotsPath, JSON.stringify(validated) + '\n', 'utf-8');
    return { appended: true, snapshot: validated };
  }

  public async getLatestSnapshotByMedia(): Promise<Map<string, MediaMetricsSnapshot>> {
    const all = await this.loadSnapshots();
    const latest = new Map<string, MediaMetricsSnapshot>();
    for (const snap of all) {
      const prev = latest.get(snap.igMediaId);
      if (!prev || snap.capturedAt >= prev.capturedAt) {
        latest.set(snap.igMediaId, snap);
      }
    }
    return latest;
  }

  public async loadAccountHistory(): Promise<AccountInsightsSnapshot[]> {
    await this.ensureDir();
    if (!existsSync(this.accountHistoryPath)) return [];
    const text = await readFile(this.accountHistoryPath, 'utf-8');
    const results: AccountInsightsSnapshot[] = [];
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        results.push(accountInsightsSnapshotSchema.parse(JSON.parse(trimmed)));
      } catch {
        // Ignore corrupted partial lines
      }
    }
    return results.sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  }

  public async appendAccountSnapshot(
    snapshot: AccountInsightsSnapshot,
  ): Promise<{ appended: boolean; snapshot: AccountInsightsSnapshot }> {
    const validated = accountInsightsSnapshotSchema.parse(snapshot);
    const existing = await this.loadAccountHistory();
    if (existing.some((s) => s.dedupeKey === validated.dedupeKey)) {
      return { appended: false, snapshot: validated };
    }
    await this.ensureDir();
    await appendFile(this.accountHistoryPath, JSON.stringify(validated) + '\n', 'utf-8');
    return { appended: true, snapshot: validated };
  }

  public async appendAudit(
    event: string,
    level: 'info' | 'warn' | 'error' = 'info',
    details: Record<string, unknown> = {},
  ): Promise<IntelligenceAuditEvent> {
    await this.ensureDir();
    const entry = intelligenceAuditEventSchema.parse({
      ts: new Date().toISOString(),
      event,
      level,
      details,
    });
    await appendFile(this.auditPath, JSON.stringify(entry) + '\n', 'utf-8');
    return entry;
  }

  public async loadAuditEvents(limit = 100): Promise<IntelligenceAuditEvent[]> {
    await this.ensureDir();
    if (!existsSync(this.auditPath)) return [];
    const text = await readFile(this.auditPath, 'utf-8');
    const events: IntelligenceAuditEvent[] = [];
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        events.push(intelligenceAuditEventSchema.parse(JSON.parse(trimmed)));
      } catch {
        // Skip malformed lines
      }
    }
    return events.slice(-limit);
  }
}

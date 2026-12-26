import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  type EditorialConfig,
  editorialConfigSchema,
  type EditorialQueueFile,
  editorialQueueFileSchema,
  type InstagramCopySpec,
  instagramCopySpecSchema,
  type PublicationHistoryEntry,
  type PublicationHistoryFile,
  publicationHistoryFileSchema,
  type ScheduledPostItem,
} from '../schema/automation.schema';

export function buildIdempotencyKey(projectSlug: string, scheduledIso: string): string {
  return createHash('sha256')
    .update(`${projectSlug}::${scheduledIso}`)
    .digest('hex')
    .slice(0, 24);
}

export class AutomationStore {
  public readonly baseDir: string;
  public readonly configPath: string;
  public readonly queuePath: string;
  public readonly historyPath: string;
  public readonly logsPath: string;

  constructor(baseDir: string = path.resolve(process.cwd(), 'automation')) {
    this.baseDir = baseDir;
    this.configPath = path.join(baseDir, 'config.json');
    this.queuePath = path.join(baseDir, 'queue.json');
    this.historyPath = path.join(baseDir, 'history.json');
    this.logsPath = path.join(baseDir, 'logs.jsonl');
  }

  private async ensureDir(): Promise<void> {
    await mkdir(this.baseDir, { recursive: true });
  }

  public async loadConfig(): Promise<EditorialConfig> {
    await this.ensureDir();
    if (!existsSync(this.configPath)) {
      const defaults = editorialConfigSchema.parse({});
      await writeFile(this.configPath, JSON.stringify(defaults, null, 2), 'utf-8');
      return defaults;
    }
    const raw = JSON.parse(await readFile(this.configPath, 'utf-8'));
    return editorialConfigSchema.parse(raw);
  }

  public async saveConfig(patch: Partial<EditorialConfig>): Promise<EditorialConfig> {
    const current = await this.loadConfig();
    // Safety guard: never allow silently flipping to live unless env explicitly authorizes it
    const requestedMode = patch.publishMode ?? current.publishMode;
    const effectiveMode =
      requestedMode === 'live' && process.env.INSTAGRAM_PUBLISH_MODE !== 'live'
        ? 'dry-run'
        : requestedMode;

    const merged = editorialConfigSchema.parse({
      ...current,
      ...patch,
      publishMode: effectiveMode,
    });
    await this.ensureDir();
    await writeFile(this.configPath, JSON.stringify(merged, null, 2), 'utf-8');
    await this.appendLog('config.updated', {
      videosPerWeek: merged.videosPerWeek,
      slots: merged.slots,
      publishMode: merged.publishMode,
    });
    return merged;
  }

  public async loadQueue(): Promise<EditorialQueueFile> {
    await this.ensureDir();
    if (!existsSync(this.queuePath)) {
      const empty = editorialQueueFileSchema.parse({
        version: '4.0.0',
        updatedAt: new Date().toISOString(),
        lastCategoryCursor: 0,
        items: [],
      });
      await writeFile(this.queuePath, JSON.stringify(empty, null, 2), 'utf-8');
      return empty;
    }
    const raw = JSON.parse(await readFile(this.queuePath, 'utf-8'));
    return editorialQueueFileSchema.parse(raw);
  }

  public async saveQueue(queue: EditorialQueueFile): Promise<EditorialQueueFile> {
    await this.ensureDir();
    const normalized = editorialQueueFileSchema.parse({
      ...queue,
      updatedAt: new Date().toISOString(),
    });
    await writeFile(this.queuePath, JSON.stringify(normalized, null, 2), 'utf-8');
    return normalized;
  }

  public async loadHistory(): Promise<PublicationHistoryFile> {
    await this.ensureDir();
    if (!existsSync(this.historyPath)) {
      const empty = publicationHistoryFileSchema.parse({
        version: '4.0.0',
        updatedAt: new Date().toISOString(),
        entries: [],
      });
      await writeFile(this.historyPath, JSON.stringify(empty, null, 2), 'utf-8');
      return empty;
    }
    const raw = JSON.parse(await readFile(this.historyPath, 'utf-8'));
    return publicationHistoryFileSchema.parse(raw);
  }

  public async appendHistory(entry: PublicationHistoryEntry): Promise<PublicationHistoryFile> {
    const history = await this.loadHistory();
    const next = publicationHistoryFileSchema.parse({
      ...history,
      updatedAt: new Date().toISOString(),
      entries: [entry, ...history.entries],
    });
    await writeFile(this.historyPath, JSON.stringify(next, null, 2), 'utf-8');
    return next;
  }

  public async appendLog(event: string, data: Record<string, unknown>): Promise<void> {
    await this.ensureDir();
    const line = JSON.stringify({
      ts: new Date().toISOString(),
      event,
      ...data,
    });
    await appendFile(this.logsPath, `${line}\n`, 'utf-8');
  }

  public async updatePostCopy(
    postId: string,
    fullCaption: string,
    partial?: Partial<InstagramCopySpec>,
  ): Promise<ScheduledPostItem> {
    const queue = await this.loadQueue();
    const target = queue.items.find((i) => i.id === postId);
    if (!target) {
      throw new Error(`Publicación "${postId}" no encontrada en la cola.`);
    }
    if (target.status === 'published') {
      throw new Error(
        'Meta no permite editar el copy de un Reel ya publicado vía API; edítalo antes de publicar.',
      );
    }

    const trimmed = fullCaption.trim();
    const nextCopy = instagramCopySpecSchema.parse({
      ...target.copy,
      ...partial,
      fullCaption: trimmed,
      characterCount: trimmed.length,
    });

    const updated: ScheduledPostItem = {
      ...target,
      copy: nextCopy,
      updatedAt: new Date().toISOString(),
    };
    await this.saveQueue({
      ...queue,
      items: queue.items.map((i) => (i.id === postId ? updated : i)),
    });
    await this.appendLog('post.copy_updated', { postId, characterCount: nextCopy.characterCount });
    return updated;
  }

  public async replacePostVideo(
    postId: string,
    newProjectSlug: string,
    newStoryboardPath: string,
    newMp4Path?: string,
  ): Promise<ScheduledPostItem> {
    const queue = await this.loadQueue();
    const target = queue.items.find((i) => i.id === postId);
    if (!target) {
      throw new Error(`Publicación "${postId}" no encontrada en la cola.`);
    }
    if (target.status === 'published') {
      throw new Error('No se puede reemplazar el video de una publicación ya publicada.');
    }

    const updated: ScheduledPostItem = {
      ...target,
      projectSlug: newProjectSlug,
      storyboardPath: newStoryboardPath,
      mp4Path: newMp4Path ?? target.mp4Path,
      status: newMp4Path ? 'scheduled' : 'draft',
      updatedAt: new Date().toISOString(),
    };
    await this.saveQueue({
      ...queue,
      items: queue.items.map((i) => (i.id === postId ? updated : i)),
    });
    await this.appendLog('post.video_replaced', { postId, newProjectSlug, newMp4Path });
    return updated;
  }

  public async cancelPost(postId: string, reason = 'Cancelada por el usuario'): Promise<ScheduledPostItem> {
    const queue = await this.loadQueue();
    const target = queue.items.find((i) => i.id === postId);
    if (!target) {
      throw new Error(`Publicación "${postId}" no encontrada en la cola.`);
    }
    if (target.status === 'published') {
      throw new Error('La publicación ya fue publicada y no puede cancelarse.');
    }

    const updated: ScheduledPostItem = {
      ...target,
      status: 'cancelled',
      lastError: reason,
      updatedAt: new Date().toISOString(),
    };
    await this.saveQueue({
      ...queue,
      items: queue.items.map((i) => (i.id === postId ? updated : i)),
    });
    await this.appendLog('post.cancelled', { postId, reason });
    return updated;
  }
}

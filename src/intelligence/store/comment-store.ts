import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  type CommentsStoreFile,
  commentsStoreFileSchema,
  type StoredInstagramComment,
  storedInstagramCommentSchema,
} from '../schema/comments.schema';

/**
 * Isolated deduplicated comment store under data/stage5/comments.json.
 * Keyed strictly by igCommentId so repeated syncs never create duplicates
 * and preserve existing human approval/reply state.
 */
export class CommentStore {
  public readonly filePath: string;
  private readonly baseDir: string;

  constructor(stage5BaseDir: string = path.resolve(process.cwd(), 'data', 'stage5')) {
    this.baseDir = stage5BaseDir;
    this.filePath = path.join(stage5BaseDir, 'comments.json');
  }

  private async writeJsonAtomic(data: CommentsStoreFile): Promise<void> {
    await mkdir(this.baseDir, { recursive: true });
    const tmp = `${this.filePath}.tmp-${process.pid}-${Date.now()}`;
    await writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf-8');
    await rename(tmp, this.filePath);
  }

  public async load(): Promise<CommentsStoreFile> {
    if (!existsSync(this.filePath)) {
      return commentsStoreFileSchema.parse({
        version: '5.0.0',
        updatedAt: new Date().toISOString(),
        items: [],
      });
    }
    const raw = JSON.parse(await readFile(this.filePath, 'utf-8'));
    return commentsStoreFileSchema.parse(raw);
  }

  public async upsertComments(
    incoming: StoredInstagramComment[],
  ): Promise<{ file: CommentsStoreFile; addedCount: number; duplicatesSkipped: number }> {
    const current = await this.load();
    const map = new Map<string, StoredInstagramComment>(
      current.items.map((c) => [c.igCommentId, c]),
    );

    let addedCount = 0;
    let duplicatesSkipped = 0;

    for (const raw of incoming) {
      const parsed = storedInstagramCommentSchema.parse(raw);
      const existing = map.get(parsed.igCommentId);
      if (!existing) {
        map.set(parsed.igCommentId, parsed);
        addedCount += 1;
      } else {
        duplicatesSkipped += 1;
        // Refresh volatile counts/replies while strictly preserving workflowStatus & human approvals
        map.set(
          parsed.igCommentId,
          storedInstagramCommentSchema.parse({
            ...existing,
            likeCount: parsed.likeCount,
            existingReplies: parsed.existingReplies,
            alreadyRepliedByAccount:
              existing.alreadyRepliedByAccount || parsed.alreadyRepliedByAccount,
            updatedAt: parsed.updatedAt,
          }),
        );
      }
    }

    const sorted = Array.from(map.values()).sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp),
    );
    const updated = commentsStoreFileSchema.parse({
      version: '5.0.0',
      updatedAt: new Date().toISOString(),
      items: sorted,
    });
    await this.writeJsonAtomic(updated);
    return { file: updated, addedCount, duplicatesSkipped };
  }

  public async updateComment(
    igCommentId: string,
    updater: (current: StoredInstagramComment) => StoredInstagramComment,
  ): Promise<StoredInstagramComment> {
    const file = await this.load();
    const idx = file.items.findIndex((c) => c.igCommentId === igCommentId);
    if (idx < 0) {
      throw new Error(`Comentario no encontrado: ${igCommentId}`);
    }
    const next = storedInstagramCommentSchema.parse(updater(file.items[idx]!));
    const nextItems = [...file.items];
    nextItems[idx] = next;
    await this.writeJsonAtomic(
      commentsStoreFileSchema.parse({
        version: '5.0.0',
        updatedAt: new Date().toISOString(),
        items: nextItems,
      }),
    );
    return next;
  }
}

import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  type ContentRecommendation,
  type RecommendationsFile,
  recommendationsFileSchema,
  type RecommendationStatus,
} from '../schema/recommendations.schema';

/**
 * Isolated Stage 5E store under data/stage5/recommendations.json.
 * Strictly read-only with respect to Stage 4 (never touches automation/queue.json).
 */
export class RecommendationStore {
  public readonly filePath: string;
  private readonly baseDir: string;

  constructor(stage5BaseDir: string = path.resolve(process.cwd(), 'data', 'stage5')) {
    this.baseDir = stage5BaseDir;
    this.filePath = path.join(stage5BaseDir, 'recommendations.json');
  }

  private async writeJsonAtomic(data: RecommendationsFile): Promise<void> {
    await mkdir(this.baseDir, { recursive: true });
    const tmp = `${this.filePath}.tmp-${process.pid}-${Date.now()}`;
    await writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf-8');
    await rename(tmp, this.filePath);
  }

  public async load(): Promise<RecommendationsFile> {
    if (!existsSync(this.filePath)) {
      const now = new Date().toISOString();
      return recommendationsFileSchema.parse({
        version: '5.0.0',
        generatedAt: now,
        updatedAt: now,
        autoApplyToStage4: false,
        categoryCoverage: [],
        repetitionAlerts: [],
        excludedDuplicatesCount: 0,
        audienceQuestionsAnalyzed: [],
        items: [],
      });
    }
    const raw = JSON.parse(await readFile(this.filePath, 'utf-8'));
    return recommendationsFileSchema.parse(raw);
  }

  public async save(file: RecommendationsFile): Promise<RecommendationsFile> {
    const validated = recommendationsFileSchema.parse({
      ...file,
      autoApplyToStage4: false,
      updatedAt: new Date().toISOString(),
    });
    await this.writeJsonAtomic(validated);
    return validated;
  }

  public async updateStatus(
    id: string,
    status: RecommendationStatus,
    reviewerNote?: string,
  ): Promise<ContentRecommendation> {
    const current = await this.load();
    const idx = current.items.findIndex((i) => i.id === id);
    if (idx < 0) {
      throw new Error(`Recomendación no encontrada: ${id}`);
    }
    const updatedItem: ContentRecommendation = {
      ...current.items[idx]!,
      status,
      reviewerNote: reviewerNote !== undefined ? reviewerNote.trim() || undefined : current.items[idx]!.reviewerNote,
      updatedAt: new Date().toISOString(),
    };
    const nextItems = [...current.items];
    nextItems[idx] = updatedItem;
    await this.save({ ...current, items: nextItems });
    return updatedItem;
  }
}

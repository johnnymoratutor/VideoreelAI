import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  type IntelligenceReport,
  intelligenceReportSchema,
  type ReportIndexEntry,
  type ReportIndexFile,
  reportIndexFileSchema,
} from '../schema/reports.schema';

/**
 * Isolated immutable report storage under data/stage5/reports/.
 * Preserves every weekly, monthly, and comparative report without modifying Stage 4.
 */
export class IntelligenceReportStore {
  public readonly reportsDir: string;
  public readonly indexPath: string;

  constructor(stage5BaseDir: string = path.resolve(process.cwd(), 'data', 'stage5')) {
    this.reportsDir = path.join(stage5BaseDir, 'reports');
    this.indexPath = path.join(this.reportsDir, 'index.json');
  }

  private async ensureDir(): Promise<void> {
    await mkdir(this.reportsDir, { recursive: true });
  }

  private async writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
    await this.ensureDir();
    const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}`;
    await writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf-8');
    await rename(tmp, filePath);
  }

  public async loadIndex(): Promise<ReportIndexFile> {
    await this.ensureDir();
    if (!existsSync(this.indexPath)) {
      const empty = reportIndexFileSchema.parse({
        version: '5.0.0',
        updatedAt: new Date().toISOString(),
        entries: [],
      });
      await this.writeJsonAtomic(this.indexPath, empty);
      return empty;
    }
    const raw = JSON.parse(await readFile(this.indexPath, 'utf-8'));
    return reportIndexFileSchema.parse(raw);
  }

  public async saveReport(report: IntelligenceReport): Promise<IntelligenceReport> {
    const validated = intelligenceReportSchema.parse(report);
    await this.ensureDir();
    const filePath = path.join(this.reportsDir, `${validated.reportId}.json`);
    await this.writeJsonAtomic(filePath, validated);

    const index = await this.loadIndex();
    const entry: ReportIndexEntry = {
      reportId: validated.reportId,
      generatedAt: validated.generatedAt,
      periodType: validated.periodType,
      periodLabel: validated.periodLabel,
      provider: validated.provider,
      modelUsed: validated.modelUsed,
      postsAnalyzed: validated.postsAnalyzed,
      groundingVerified: validated.grounding.verified,
    };

    const nextEntries = [
      entry,
      ...index.entries.filter((e) => e.reportId !== validated.reportId),
    ].sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));

    await this.writeJsonAtomic(
      this.indexPath,
      reportIndexFileSchema.parse({
        version: '5.0.0',
        updatedAt: new Date().toISOString(),
        entries: nextEntries,
      }),
    );

    return validated;
  }

  public async loadReport(reportId: string): Promise<IntelligenceReport | null> {
    if (!/^[a-zA-Z0-9_-]+$/.test(reportId)) return null;
    const filePath = path.join(this.reportsDir, `${reportId}.json`);
    if (!existsSync(filePath)) return null;
    const raw = JSON.parse(await readFile(filePath, 'utf-8'));
    return intelligenceReportSchema.parse(raw);
  }

  public async listReports(limit = 20): Promise<IntelligenceReport[]> {
    const index = await this.loadIndex();
    const loaded: IntelligenceReport[] = [];
    for (const entry of index.entries.slice(0, limit)) {
      const rep = await this.loadReport(entry.reportId);
      if (rep) loaded.push(rep);
    }
    return loaded;
  }
}

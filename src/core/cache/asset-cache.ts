import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface CacheStats {
  hits: number;
  misses: number;
}

/**
 * Deterministic SHA-256 content-addressable cache.
 * Prevents duplicate generation of scripts, illustrations, or TTS audio across runs.
 */
export class AssetCache {
  private readonly baseDir: string;
  private hits = 0;
  private misses = 0;

  constructor(baseDir: string = path.resolve(process.cwd(), '.cache')) {
    this.baseDir = baseDir;
  }

  public computeKey(namespace: string, payload: unknown): string {
    const serialized = JSON.stringify(payload);
    const hash = createHash('sha256').update(`${namespace}:${serialized}`).digest('hex');
    return `${namespace}-${hash.slice(0, 24)}`;
  }

  public getEntryPath(key: string, ext: string): string {
    const cleanExt = ext.startsWith('.') ? ext : `.${ext}`;
    return path.join(this.baseDir, `${key}${cleanExt}`);
  }

  public has(key: string, ext = '.json'): boolean {
    return existsSync(this.getEntryPath(key, ext));
  }

  public async getJson<T>(key: string): Promise<T | null> {
    const filePath = this.getEntryPath(key, '.json');
    if (!existsSync(filePath)) {
      this.misses += 1;
      return null;
    }
    this.hits += 1;
    const raw = await readFile(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  }

  public async setJson<T>(key: string, data: T): Promise<string> {
    await mkdir(this.baseDir, { recursive: true });
    const filePath = this.getEntryPath(key, '.json');
    await writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
    return filePath;
  }

  public async writeBinary(key: string, ext: string, content: Buffer | string): Promise<string> {
    await mkdir(this.baseDir, { recursive: true });
    const filePath = this.getEntryPath(key, ext);
    await writeFile(filePath, content);
    return filePath;
  }

  public getStats(): CacheStats {
    return { hits: this.hits, misses: this.misses };
  }
}

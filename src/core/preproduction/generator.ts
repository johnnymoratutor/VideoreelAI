import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { type VideoProjectSpec } from '../schema/storyboard.schema';
import {
  generatePreProductionPackage,
  syncPreProductionWithSpec,
} from './builder';
import {
  parsePreProductionPackage,
  type PreProductionPackage,
} from './preproduction.schema';

export { generatePreProductionPackage, syncPreProductionWithSpec };

export function getPreProductionPath(storyboardPath: string): string {
  return path.join(path.dirname(path.resolve(storyboardPath)), 'preproduction.json');
}

export async function loadOrCreatePreProduction(
  storyboardPath: string,
  spec: VideoProjectSpec,
): Promise<{ preprodPath: string; preprod: PreProductionPackage; created: boolean }> {
  const preprodPath = getPreProductionPath(storyboardPath);
  if (existsSync(preprodPath)) {
    const raw = JSON.parse(await readFile(preprodPath, 'utf-8'));
    const parsed = parsePreProductionPackage(raw);
    const synced = syncPreProductionWithSpec(spec, parsed);
    return { preprodPath, preprod: synced, created: false };
  }

  const generated = generatePreProductionPackage(spec);
  await mkdir(path.dirname(preprodPath), { recursive: true });
  await writeFile(preprodPath, JSON.stringify(generated, null, 2), 'utf-8');
  return { preprodPath, preprod: generated, created: true };
}

export async function savePreProduction(
  storyboardPath: string,
  preprod: PreProductionPackage,
): Promise<PreProductionPackage> {
  const preprodPath = getPreProductionPath(storyboardPath);
  const normalized = parsePreProductionPackage({
    ...preprod,
    updatedAt: new Date().toISOString(),
    colorScript: preprod.visualScript.map((shot, idx) => ({
      sceneId: shot.sceneId,
      order: idx + 1,
      shotCode: `SH-${String(idx + 1).padStart(2, '0')}`,
      emotionalBeat: shot.emotionalBeat,
      temperature: shot.colorSwatch.temperature,
      keyColor: shot.colorSwatch.key,
      shadowColor: shot.colorSwatch.shadow,
      accentColor: shot.colorSwatch.accent,
      lightingMood: shot.lightingMood,
    })),
  });
  await mkdir(path.dirname(preprodPath), { recursive: true });
  await writeFile(preprodPath, JSON.stringify(normalized, null, 2), 'utf-8');
  return normalized;
}

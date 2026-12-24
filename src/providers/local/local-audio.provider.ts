import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import {
  type StoryboardScene,
  type WordTimestamp,
  wordTimestampSchema,
} from '../../core/schema/storyboard.schema';
import { validateImportedAudioFile } from '../../media/ffmpeg';
import { type AudioProvider, type SceneAudioResolution } from '../interfaces';

const wordTimestampListSchema = z.array(wordTimestampSchema).min(1);

/**
 * Loads and validates real word-level timestamps (e.g., from local WordBoundary JSON)
 * so DynamicCaptions synchronize to exact millisecond timings at $0 cost.
 */
export async function importWordTimestampsFromJson(jsonPath: string): Promise<WordTimestamp[]> {
  const raw = JSON.parse(await readFile(path.resolve(jsonPath), 'utf-8'));
  const candidate = Array.isArray(raw) ? raw : raw?.wordTimestamps;
  return wordTimestampListSchema.parse(candidate);
}

/**
 * Local zero-cost audio provider supporting:
 * - Imported .wav and .mp3 files (probed with ffprobe for exact duration)
 * - Optional local JSON word-level timestamp files
 * - Clean silent timed fallback when no audio file is supplied
 */
export class LocalAudioProvider implements AudioProvider {
  public readonly name = 'local-audio';

  public async resolveSceneAudio(scene: StoryboardScene): Promise<SceneAudioResolution> {
    if (!scene.narration.audioPath) {
      return {
        sceneId: scene.id,
        mode: 'silent',
      };
    }

    const resolvedPath = path.resolve(scene.narration.audioPath);
    const probed = await validateImportedAudioFile(resolvedPath);

    return {
      sceneId: scene.id,
      mode: 'imported',
      audioPath: resolvedPath,
      durationSec: probed.durationSeconds,
    };
  }
}

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AssetCache } from '../cache/asset-cache';
import { parseVideoProjectSpec, type VideoProjectSpec } from '../schema/storyboard.schema';
import { resolveStoryboardTimeline, type ResolvedTimeline } from '../timeline/sync-engine';
import { validateImportedAudioFile } from '../../media/ffmpeg';
import {
  type ScriptGenerationRequest,
  type ScriptGenerationResult,
  type ScriptProvider,
} from '../../providers/interfaces';
import { LocalAudioProvider } from '../../providers/local/local-audio.provider';
import { LocalTemplateScriptProvider } from '../../providers/local/local-script.provider';
import { GeminiScriptProvider } from '../../providers/google/gemini-script.provider';

export interface PlanProjectOptions extends ScriptGenerationRequest {
  provider?: 'local' | 'gemini';
  outputDir?: string;
  cache?: AssetCache;
}

export interface PlannedProjectResult {
  storyboardPath: string;
  generation: ScriptGenerationResult;
  timeline: ResolvedTimeline;
}

export function createScriptProvider(
  provider: 'local' | 'gemini' = 'local',
  cache: AssetCache = new AssetCache(),
): ScriptProvider {
  if (provider === 'gemini') {
    return new GeminiScriptProvider({ cache });
  }
  return new LocalTemplateScriptProvider(cache);
}

/**
 * Loads an editable storyboard.json, validates imported WAV/MP3 audio files (if any),
 * and computes exact synchronized frame timing.
 */
export async function loadAndResolveStoryboard(storyboardPath: string): Promise<ResolvedTimeline> {
  const raw = await readFile(storyboardPath, 'utf-8');
  const spec = parseVideoProjectSpec(JSON.parse(raw));
  return resolveProjectAudioAndTimeline(spec);
}

export async function resolveProjectAudioAndTimeline(
  spec: VideoProjectSpec,
): Promise<ResolvedTimeline> {
  const audioProvider = new LocalAudioProvider();
  const measuredSceneDurations: Record<string, number> = {};

  if (spec.audio.narrationFilePath) {
    await validateImportedAudioFile(path.resolve(spec.audio.narrationFilePath));
  }
  if (spec.audio.musicFilePath) {
    await validateImportedAudioFile(path.resolve(spec.audio.musicFilePath));
  }

  for (const scene of spec.scenes) {
    const resolved = await audioProvider.resolveSceneAudio(scene);
    if (resolved.durationSec && resolved.durationSec > 0) {
      measuredSceneDurations[scene.id] = resolved.durationSec;
    }
  }

  return resolveStoryboardTimeline(spec, measuredSceneDurations);
}

/**
 * Generates an editable storyboard.json project on disk without consuming paid APIs by default.
 */
export async function planVideoProject(options: PlanProjectOptions): Promise<PlannedProjectResult> {
  const cache = options.cache ?? new AssetCache();
  const scriptProvider = createScriptProvider(options.provider ?? 'local', cache);
  const generation = await scriptProvider.generateStoryboard(options);
  const timeline = await resolveProjectAudioAndTimeline(generation.spec);

  const projectDir =
    options.outputDir ??
    path.resolve(process.cwd(), 'projects', timeline.spec.meta.slug);
  await mkdir(projectDir, { recursive: true });

  const storyboardPath = path.join(projectDir, 'storyboard.json');
  await writeFile(storyboardPath, JSON.stringify(timeline.spec, null, 2), 'utf-8');

  return {
    storyboardPath,
    generation,
    timeline,
  };
}

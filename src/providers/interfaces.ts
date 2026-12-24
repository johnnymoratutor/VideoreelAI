import {
  type CharacterSheet,
  type NarrativeTone,
  type PublishFormat,
  type StoryboardScene,
  type StyleBible,
  type VideoProjectSpec,
  type VisualStyleId,
} from '../core/schema/storyboard.schema';

export interface ScriptGenerationRequest {
  topic: string;
  slug?: string;
  objective?: string;
  audience?: string;
  publishFormat?: PublishFormat;
  visualStyle?: VisualStyleId;
  tone?: NarrativeTone;
  targetDurationSec?: number;
  language?: string;
  narrationFilePath?: string;
  musicFilePath?: string;
  dryRun?: boolean;
}

export interface ScriptGenerationResult {
  spec: VideoProjectSpec;
  fromCache: boolean;
  dryRun: boolean;
  estimatedCostUsd: number;
  providerName: string;
  promptPreview?: string;
}

export interface ScriptProvider {
  readonly name: string;
  generateStoryboard(request: ScriptGenerationRequest): Promise<ScriptGenerationResult>;
}

export interface VisualResolutionRequest {
  sceneId: string;
  prompt: string;
  styleBible: StyleBible;
  character?: CharacterSheet;
  aspectRatio?: '9:16' | '1:1' | '16:9';
  dryRun?: boolean;
}

export interface VisualResolutionResult {
  assetPath?: string;
  resolvedPrompt: string;
  providerName: string;
  fromCache: boolean;
  estimatedCostUsd: number;
}

export interface VisualProvider {
  readonly name: string;
  resolveVisual(request: VisualResolutionRequest): Promise<VisualResolutionResult>;
}

export interface SceneAudioResolution {
  sceneId: string;
  mode: 'silent' | 'imported' | 'google-tts';
  audioPath?: string;
  durationSec?: number;
}

export interface AudioProvider {
  readonly name: string;
  resolveSceneAudio(scene: StoryboardScene): Promise<SceneAudioResolution>;
}

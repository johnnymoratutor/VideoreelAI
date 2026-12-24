import {
  assertPaidApiAuthorized,
  resolveAiProviderConfig,
  type GoogleEcosystemConfig,
} from '../../core/config/ai-providers';
import { type StoryboardScene } from '../../core/schema/storyboard.schema';
import {
  type AudioProvider,
  type SceneAudioResolution,
  type VisualProvider,
  type VisualResolutionRequest,
  type VisualResolutionResult,
} from '../interfaces';

/**
 * Builds a consistent visual prompt combining StyleBible + CharacterSheet + scene prompt.
 */
export function buildConsistentVisualPrompt(request: VisualResolutionRequest): string {
  const parts: string[] = [request.styleBible.promptPrefix];
  if (request.character) {
    parts.push(`Consistent character (${request.character.name}): ${request.character.appearancePrompt}.`);
  }
  parts.push(request.prompt);
  parts.push(`Lighting: ${request.styleBible.lighting}.`);
  parts.push(request.styleBible.promptSuffix);
  return parts.join(' ');
}

/**
 * Optional Google Imagen / Gemini Image adapter (Stage 2B).
 * Strictly blocked in Stage 2A ($0 local mode).
 */
export class GoogleImageProvider implements VisualProvider {
  public readonly name = 'google-imagen';
  private readonly aiConfig: GoogleEcosystemConfig;

  constructor(aiConfig: GoogleEcosystemConfig = resolveAiProviderConfig()) {
    this.aiConfig = aiConfig;
  }

  public async resolveVisual(request: VisualResolutionRequest): Promise<VisualResolutionResult> {
    const resolvedPrompt = buildConsistentVisualPrompt(request);

    if (request.dryRun) {
      return {
        resolvedPrompt,
        providerName: `${this.name}:dry-run`,
        fromCache: false,
        estimatedCostUsd: 0,
      };
    }

    assertPaidApiAuthorized(this.aiConfig, this.name);
    throw new Error(
      'GoogleImageProvider requiere activación en Etapa 2B tras autorización expresa del usuario.',
    );
  }
}

/**
 * Optional Google Cloud Text-to-Speech adapter (Stage 2B).
 * Strictly blocked in Stage 2A ($0 local mode).
 */
export class GoogleCloudTtsProvider implements AudioProvider {
  public readonly name = 'google-cloud-tts';
  private readonly aiConfig: GoogleEcosystemConfig;

  constructor(aiConfig: GoogleEcosystemConfig = resolveAiProviderConfig()) {
    this.aiConfig = aiConfig;
  }

  public async resolveSceneAudio(_scene: StoryboardScene): Promise<SceneAudioResolution> {
    assertPaidApiAuthorized(this.aiConfig, this.name);
    throw new Error(
      'GoogleCloudTtsProvider requiere activación en Etapa 2B tras autorización expresa del usuario.',
    );
  }
}

import { GoogleGenAI } from '@google/genai';
import { AssetCache } from '../../core/cache/asset-cache';
import {
  assertPaidApiAuthorized,
  resolveAiProviderConfig,
  type GoogleEcosystemConfig,
} from '../../core/config/ai-providers';
import {
  GEMINI_STORYBOARD_JSON_SCHEMA,
  parseVideoProjectSpec,
  type VideoProjectSpec,
} from '../../core/schema/storyboard.schema';
import { brandConfig } from '../../remotion/theme/brand';
import {
  type ScriptGenerationRequest,
  type ScriptGenerationResult,
  type ScriptProvider,
} from '../interfaces';
import {
  createDefaultAssetRegistry,
  createDefaultCharacters,
  createDefaultStyleBible,
  LocalTemplateScriptProvider,
  slugifyTopic,
} from '../local/local-script.provider';

export interface GeminiGenerateContentParams {
  model: string;
  contents: string;
  config: {
    responseMimeType: string;
    responseJsonSchema: unknown;
    temperature: number;
  };
}

export interface GeminiLikeClient {
  models: {
    generateContent(params: GeminiGenerateContentParams): Promise<{ text?: string }>;
  };
}

export interface GeminiScriptProviderOptions {
  aiConfig?: GoogleEcosystemConfig;
  cache?: AssetCache;
  apiKey?: string;
  /** Optional DI hook for unit tests so Gemini integration is tested with zero network calls. */
  clientFactory?: (apiKey: string) => GeminiLikeClient;
}

export function buildGeminiStoryboardPrompt(request: ScriptGenerationRequest): string {
  const duration = request.targetDurationSec ?? 30;
  const tone = request.tone ?? 'educativo';
  const language = request.language ?? 'es';
  const objective = request.objective ?? 'Educar y retener audiencia en formato vertical';
  const audience = request.audience ?? 'Estudiantes y creadores de fotografía e IA';
  const format = request.publishFormat ?? 'instagram-reels';
  const visualStyle = request.visualStyle ?? 'modern-motion';

  return [
    'Eres un director creativo de motion graphics (estilo CodeArt) especializado en videos verticales 9:16 (1080x1920) para FotoAprendizaje.',
    `Tema solicitado: "${request.topic}"`,
    `Objetivo: "${objective}". Público objetivo: "${audience}".`,
    `Formato de publicación: ${format}. Estilo visual: ${visualStyle}.`,
    `Idioma: ${language}. Tono narrativo: ${tone}. Duración objetivo: ${duration} segundos.`,
    'Reglas estrictas:',
    '1. Genera título atractivo, guion narrativo completo (`fullScript`) y escenas independientes usando: hook, explainer, steps_list, comparison, image_spotlight, cta_outro.',
    '2. Los primeros 3 segundos (hook) deben captar atención inmediata con impacto visual.',
    '3. Define `styleBible`, al menos un `CharacterSheet` coherente y `visualDescription` detallada por escena.',
    '4. Cada escena debe incluir narración natural, textos breves en pantalla, palabras clave a resaltar, movimiento de cámara y transición cinematográfica.',
    '5. Responde exclusivamente en JSON válido ajustado al responseJsonSchema.',
  ].join('\n');
}

/**
 * Optional Google Gemini storyboard generator using @google/genai Structured Outputs.
 * Strictly guarded: blocks all network calls unless MOTION_AI_MODE=google AND
 * MOTION_AI_ALLOW_PAID_APIS=true are explicitly authorized.
 */
export class GeminiScriptProvider implements ScriptProvider {
  public readonly name = 'google-gemini';
  private readonly aiConfig: GoogleEcosystemConfig;
  private readonly cache: AssetCache;
  private readonly apiKey?: string;
  private readonly clientFactory: (apiKey: string) => GeminiLikeClient;

  constructor(options: GeminiScriptProviderOptions = {}) {
    this.aiConfig = options.aiConfig ?? resolveAiProviderConfig();
    this.cache = options.cache ?? new AssetCache();
    this.apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
    this.clientFactory =
      options.clientFactory ??
      ((key: string) => new GoogleGenAI({ apiKey: key }) as unknown as GeminiLikeClient);
  }

  public async generateStoryboard(
    request: ScriptGenerationRequest,
  ): Promise<ScriptGenerationResult> {
    const prompt = buildGeminiStoryboardPrompt(request);
    const model = this.aiConfig.models.geminiScript;

    // Dry-run never invokes any external API and always costs $0
    if (request.dryRun) {
      const localFallback = new LocalTemplateScriptProvider(this.cache);
      const preview = await localFallback.generateStoryboard({ ...request, dryRun: true });
      return {
        ...preview,
        dryRun: true,
        estimatedCostUsd: 0,
        providerName: `${this.name}:dry-run`,
        promptPreview: prompt,
      };
    }

    // Strict zero-cost safety guard before reading credentials or making requests
    assertPaidApiAuthorized(this.aiConfig, this.name);

    if (!this.apiKey) {
      throw new Error(
        'GEMINI_API_KEY no está configurada. Mantén modo local ($0) o configura la clave tras autorización expresa.',
      );
    }

    const slug = request.slug || slugifyTopic(request.topic);
    const visualStyle = request.visualStyle ?? 'modern-motion';
    const cacheKey = this.cache.computeKey('script-gemini-v2', {
      model,
      topic: request.topic.trim(),
      objective: request.objective,
      audience: request.audience,
      publishFormat: request.publishFormat,
      visualStyle,
      tone: request.tone ?? 'educativo',
      targetDurationSec: request.targetDurationSec ?? 30,
      language: request.language ?? 'es',
    });

    const cached = await this.cache.getJson<VideoProjectSpec>(cacheKey);
    if (cached) {
      return {
        spec: parseVideoProjectSpec(cached),
        fromCache: true,
        dryRun: false,
        estimatedCostUsd: 0,
        providerName: this.name,
      };
    }

    const client = this.clientFactory(this.apiKey);
    const response = await client.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: GEMINI_STORYBOARD_JSON_SCHEMA,
        temperature: 0.7,
      },
    });

    if (!response.text) {
      throw new Error('Gemini devolvió una respuesta vacía al generar el storyboard.');
    }

    const rawParsed = JSON.parse(response.text) as Record<string, unknown>;
    const characters =
      Array.isArray(rawParsed.characters) && rawParsed.characters.length > 0
        ? rawParsed.characters.map((c: Record<string, unknown>) => ({
            ...createDefaultCharacters()[0]!,
            ...c,
            svgTraits: {
              ...createDefaultCharacters()[0]!.svgTraits,
              ...((c.svgTraits as Record<string, unknown>) || {}),
            },
          }))
        : createDefaultCharacters();

    const normalizedSpec = parseVideoProjectSpec({
      version: '2.0.0',
      meta: {
        id: `fa-${slug}`,
        slug,
        title: typeof rawParsed.title === 'string' ? rawParsed.title : request.topic,
        topic: typeof rawParsed.topic === 'string' ? rawParsed.topic : request.topic,
        objective: request.objective ?? 'Educar y retener audiencia en video vertical',
        audience: request.audience ?? 'Estudiantes y creadores de fotografía e IA',
        publishFormat: request.publishFormat ?? 'instagram-reels',
        visualStyle,
        narrativeTone: request.tone ?? 'educativo',
        language: request.language ?? 'es',
        targetDurationSec: request.targetDurationSec ?? 30,
        fps: brandConfig.video.fps,
        width: brandConfig.video.width,
        height: brandConfig.video.height,
        aspectRatio: '9:16',
        plannedExportFormats: ['9:16', '16:9', '1:1'],
        createdAt: new Date().toISOString(),
        generator: 'gemini',
      },
      fullScript: typeof rawParsed.fullScript === 'string' ? rawParsed.fullScript : '',
      safeZones: {
        top: brandConfig.safeZones.top,
        bottom: brandConfig.safeZones.bottom,
        left: brandConfig.safeZones.left,
        right: brandConfig.safeZones.right,
        showGuides: brandConfig.safeZones.showGuidesInDev,
      },
      styleBible: rawParsed.styleBible ?? createDefaultStyleBible(visualStyle),
      characters,
      assetRegistry: createDefaultAssetRegistry(characters, visualStyle),
      audio: {
        narrationMode: request.narrationFilePath ? 'imported' : 'silent',
        narrationFilePath: request.narrationFilePath,
        musicFilePath: request.musicFilePath,
        narrationVolume: 1,
        musicVolume: 0.22,
        sfxVolume: 0.55,
        enableProceduralSfx: false,
        musicVolumeDb: -18,
        duckingDb: -10,
        speakingRateWpm: 170,
        loudnessTargetLufs: -14,
      },
      scenes: rawParsed.scenes,
    });

    await this.cache.setJson(cacheKey, normalizedSpec);

    return {
      spec: normalizedSpec,
      fromCache: false,
      dryRun: false,
      estimatedCostUsd: 0.005,
      providerName: this.name,
    };
  }
}

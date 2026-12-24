import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AssetCache } from '../src/core/cache/asset-cache';
import { resolveAiProviderConfig } from '../src/core/config/ai-providers';
import {
  generateWordTimestamps,
  resolveStoryboardTimeline,
} from '../src/core/timeline/sync-engine';
import { validateImportedAudioFile } from '../src/media/ffmpeg';
import {
  GeminiScriptProvider,
  type GeminiGenerateContentParams,
} from '../src/providers/google/gemini-script.provider';
import {
  buildConsistentVisualPrompt,
  GoogleCloudTtsProvider,
  GoogleImageProvider,
} from '../src/providers/google/google-media-stubs';
import { LocalAudioProvider } from '../src/providers/local/local-audio.provider';
import { LocalTemplateScriptProvider } from '../src/providers/local/local-script.provider';

const execFileAsync = promisify(execFile);

describe('FotoAprendizaje Motion AI — Etapa 2A (Local $0 + Guardias Google AI)', () => {
  let tmpDir = '';

  beforeAll(async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), 'fa-motion-stage2a-'));
  });

  afterAll(async () => {
    if (tmpDir) {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('generates a valid >= 30s 6-template storyboard locally at $0 and caches by SHA-256', async () => {
    const cache = new AssetCache(path.join(tmpDir, 'cache-local'));
    const provider = new LocalTemplateScriptProvider(cache);

    const first = await provider.generateStoryboard({
      topic: '3 claves de luz y composición para fotos profesionales',
      slug: 'test-luz-composicion',
    });

    expect(first.fromCache).toBe(false);
    expect(first.estimatedCostUsd).toBe(0);
    expect(first.spec.scenes).toHaveLength(6);

    const templates = first.spec.scenes.map((s) => s.template);
    expect(templates).toEqual([
      'hook',
      'explainer',
      'steps_list',
      'comparison',
      'image_spotlight',
      'cta_outro',
    ]);

    const timeline = resolveStoryboardTimeline(first.spec);
    expect(timeline.totalDurationSec).toBeGreaterThanOrEqual(30);
    expect(timeline.spec.meta.width).toBe(1080);
    expect(timeline.spec.meta.height).toBe(1920);
    expect(timeline.spec.characters[0]?.name).toBe('Mateo');

    // Second identical request must come from SHA-256 cache
    const second = await provider.generateStoryboard({
      topic: '3 claves de luz y composición para fotos profesionales',
      slug: 'test-luz-composicion',
    });
    expect(second.fromCache).toBe(true);
    expect(cache.getStats().hits).toBe(1);
  });

  it('generates strictly monotonic word timestamps and audio-driven scene durations', async () => {
    const timestamps = generateWordTimestamps(
      'Domina luz lateral, encuadre limpio y enfoque preciso.',
      5.0,
    );
    expect(timestamps).toHaveLength(8);
    for (let i = 0; i < timestamps.length; i += 1) {
      const curr = timestamps[i]!;
      expect(curr.endSec).toBeGreaterThan(curr.startSec);
      if (i > 0) {
        expect(curr.startSec).toBeGreaterThanOrEqual(timestamps[i - 1]!.endSec - 0.002);
      }
    }

    const provider = new LocalTemplateScriptProvider(new AssetCache(path.join(tmpDir, 'cache-sync')));
    const { spec } = await provider.generateStoryboard({ topic: 'Prueba sincronización' });
    const expanded = resolveStoryboardTimeline(spec, {
      'scene-01-hook': 8.5,
    });
    expect(expanded.scenes[0]!.durationSec).toBeGreaterThanOrEqual(8.9);
  });

  it('keeps GeminiScriptProvider blocked by default, supports $0 dry-run, and passes mocked contract tests with zero network calls', async () => {
    const cache = new AssetCache(path.join(tmpDir, 'cache-gemini'));

    // 1. Default local config must strictly block Gemini calls
    const blockedProvider = new GeminiScriptProvider({
      aiConfig: resolveAiProviderConfig({}),
      cache,
    });
    await expect(
      blockedProvider.generateStoryboard({ topic: 'Bloqueo de seguridad' }),
    ).rejects.toThrow(/paid APIs are disabled/i);

    // 2. Dry-run works at $0 without network or API key
    const dryRunResult = await blockedProvider.generateStoryboard({
      topic: 'Triángulo de exposición',
      dryRun: true,
    });
    expect(dryRunResult.dryRun).toBe(true);
    expect(dryRunResult.estimatedCostUsd).toBe(0);
    expect(dryRunResult.promptPreview).toContain('Triángulo de exposición');

    // 3. Mocked client contract test (zero real HTTP calls)
    let callCount = 0;
    const capturedCalls: GeminiGenerateContentParams[] = [];

    const authorizedCfg = resolveAiProviderConfig({
      MOTION_AI_MODE: 'google',
      MOTION_AI_ALLOW_PAID_APIS: 'true',
    });

    const mockedProvider = new GeminiScriptProvider({
      aiConfig: authorizedCfg,
      cache,
      apiKey: 'mock-only-never-sent',
      clientFactory: () => ({
        models: {
          generateContent: async (params) => {
            callCount += 1;
            capturedCalls.push(params);
            return {
              text: JSON.stringify({
                title: 'Guía rápida de composición',
                topic: 'Composición fotográfica',
                styleBible: {
                  artDirection: 'Studio editorial',
                  lighting: 'Golden hour rim light',
                  colorMood: 'Deep blue and amber',
                  accentColor: '#F59E0B',
                  secondaryColor: '#38BDF8',
                  promptPrefix: 'Editorial photo,',
                  promptSuffix: 'sharp 9:16',
                },
                characters: [
                  {
                    id: 'ana-mentor',
                    name: 'Ana',
                    role: 'Mentora visual',
                    appearancePrompt: 'Photographer mentor in navy jacket',
                  },
                ],
                scenes: [
                  {
                    id: 'sc-1',
                    order: 1,
                    template: 'hook',
                    durationSec: 5,
                    headline: 'Mejora tus retratos hoy',
                    narration: { text: 'Aprende a encuadrar retratos con luz natural en segundos.' },
                    camera: { preset: 'zoomIn', intensity: 0.6 },
                    transitionOut: { type: 'none', durationFrames: 0 },
                  },
                ],
              }),
            };
          },
        },
      }),
    });

    const first = await mockedProvider.generateStoryboard({ topic: 'Composición fotográfica' });
    expect(callCount).toBe(1);
    expect(capturedCalls[0]?.config.responseMimeType).toBe('application/json');
    expect(first.spec.meta.generator).toBe('gemini');
    expect(first.spec.scenes[0]?.headline).toBe('Mejora tus retratos hoy');

    // Cache hit avoids second mocked SDK call
    const second = await mockedProvider.generateStoryboard({ topic: 'Composición fotográfica' });
    expect(callCount).toBe(1);
    expect(second.fromCache).toBe(true);
    expect(second.estimatedCostUsd).toBe(0);
  });

  it('guards optional Google Image and TTS stubs and injects StyleBible + CharacterSheet', async () => {
    const imgProvider = new GoogleImageProvider(resolveAiProviderConfig({}));
    const ttsProvider = new GoogleCloudTtsProvider(resolveAiProviderConfig({}));

    const local = await new LocalTemplateScriptProvider(
      new AssetCache(path.join(tmpDir, 'cache-stubs')),
    ).generateStoryboard({ topic: 'Consistencia visual' });

    const prompt = buildConsistentVisualPrompt({
      sceneId: 'sc-1',
      prompt: 'Photographer adjusting lens near window',
      styleBible: local.spec.styleBible,
      character: local.spec.characters[0],
    });
    expect(prompt).toContain('Mateo');
    expect(prompt).toContain(local.spec.styleBible.promptPrefix);

    await expect(
      imgProvider.resolveVisual({
        sceneId: 'sc-1',
        prompt: 'Test',
        styleBible: local.spec.styleBible,
      }),
    ).rejects.toThrow(/paid APIs are disabled/i);

    await expect(ttsProvider.resolveSceneAudio(local.spec.scenes[0]!)).rejects.toThrow(
      /paid APIs are disabled/i,
    );
  });

  it('validates imported .wav and .mp3 local audio files with ffprobe and rejects unsupported formats', async () => {
    const wavPath = path.join(tmpDir, 'sample-voice.wav');
    const mp3Path = path.join(tmpDir, 'sample-music.mp3');

    await execFileAsync('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=48000:cl=stereo',
      '-t',
      '2.5',
      wavPath,
    ]);
    await execFileAsync('ffmpeg', [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=48000:cl=stereo',
      '-t',
      '2.0',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '128k',
      mp3Path,
    ]);

    const wavProbe = await validateImportedAudioFile(wavPath);
    expect(wavProbe.audio?.sampleRate).toBe(48000);
    expect(wavProbe.durationSeconds).toBeCloseTo(2.5, 1);

    const mp3Probe = await validateImportedAudioFile(mp3Path);
    expect(mp3Probe.audio?.codec).toBe('mp3');
    expect(mp3Probe.durationSeconds).toBeCloseTo(2.0, 1);

    const localAudio = new LocalAudioProvider();
    const localScript = await new LocalTemplateScriptProvider(
      new AssetCache(path.join(tmpDir, 'cache-audio')),
    ).generateStoryboard({ topic: 'Audio local' });

    const silentRes = await localAudio.resolveSceneAudio(localScript.spec.scenes[0]!);
    expect(silentRes.mode).toBe('silent');

    const importedRes = await localAudio.resolveSceneAudio({
      ...localScript.spec.scenes[0]!,
      narration: {
        ...localScript.spec.scenes[0]!.narration,
        audioPath: wavPath,
      },
    });
    expect(importedRes.mode).toBe('imported');
    expect(importedRes.durationSec).toBeCloseTo(2.5, 1);

    await expect(validateImportedAudioFile(path.join(tmpDir, 'bad.ogg'))).rejects.toThrow(
      /no soportado/i,
    );
  });
});

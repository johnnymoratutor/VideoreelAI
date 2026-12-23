import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { parseBrandConfig } from '../src/core/schema/brand.schema';
import { brandConfig, resolveBrandSpring } from '../src/remotion/theme/brand';
import {
  assertPaidApiAuthorized,
  resolveAiProviderConfig,
} from '../src/core/config/ai-providers';
import { checkFfmpegTools } from '../src/media/ffmpeg';

describe('FotoAprendizaje Motion AI — Etapa 1', () => {
  it('loads and validates config/brand-fotoaprendizaje.json as 1080x1920 9:16', () => {
    expect(brandConfig.brand.name).toBe('FotoAprendizaje');
    expect(brandConfig.video.width).toBe(1080);
    expect(brandConfig.video.height).toBe(1920);
    expect(brandConfig.video.aspectRatio).toBe('9:16');
    expect(brandConfig.video.fps).toBe(30);

    const logoFullPath = path.resolve(process.cwd(), 'public', brandConfig.logo.assetPath);
    expect(existsSync(logoFullPath)).toBe(true);
  });

  it('rejects malformed brand config with Zod', () => {
    expect(() => parseBrandConfig({ version: '1.0.0' })).toThrow();
  });

  it('resolves animation presets cleanly from Brand Kit', () => {
    const presets = ['cinematic', 'snappy', 'gentle', 'editorial'] as const;
    for (const preset of presets) {
      const spring = resolveBrandSpring({
        ...brandConfig,
        animation: { ...brandConfig.animation, preset },
      });
      expect(spring.damping).toBeGreaterThan(0);
      expect(spring.stiffness).toBeGreaterThan(0);
      expect(spring.mass).toBeGreaterThan(0);
    }
  });

  it('enforces $0 local mode by default and blocks unauthorized paid AI calls', () => {
    const defaultCfg = resolveAiProviderConfig({});
    expect(defaultCfg.mode).toBe('local');
    expect(defaultCfg.allowPaidApis).toBe(false);
    expect(defaultCfg.providers.script).toBe('local-mock');
    expect(defaultCfg.providers.image).toBe('local-procedural');
    expect(defaultCfg.providers.video).toBe('local-procedural');
    expect(defaultCfg.providers.tts).toBe('local-silent');
    expect(() => assertPaidApiAuthorized(defaultCfg, 'google-gemini')).toThrow(
      /paid APIs are disabled/i,
    );

    // Even if mode=google is set without explicit allowPaidApis=true, stay local
    const guardedCfg = resolveAiProviderConfig({ MOTION_AI_MODE: 'google' });
    expect(guardedCfg.mode).toBe('local');
    expect(guardedCfg.allowPaidApis).toBe(false);
  });

  it('detects installed FFmpeg and FFprobe binaries', async () => {
    const tools = await checkFfmpegTools();
    expect(tools.ffmpegVersion).toMatch(/ffmpeg version/i);
    expect(tools.ffprobeVersion).toMatch(/ffprobe version/i);
  });
});

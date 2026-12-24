import { mkdtemp, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AssetCache } from '../src/core/cache/asset-cache';
import { SUPPORTED_TARGET_DURATIONS } from '../src/core/schema/storyboard.schema';
import {
  applyVisualStyleToSpec,
  deleteScene,
  duplicateScene,
  reorderScenes,
  updateScene,
} from '../src/core/storyboard/operations';
import { LocalTemplateScriptProvider } from '../src/providers/local/local-script.provider';
import { brandConfig } from '../src/remotion/theme/brand';
import { resolveBrandForVisualStyle, VISUAL_STYLE_LIST } from '../src/remotion/theme/visual-styles';
import { createStudioApiServer } from '../src/server/api-server';

describe('FotoAprendizaje Motion AI — Etapa 2-B', () => {
  let tmpDir = '';

  beforeAll(async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), 'fa-motion-stage2b-'));
  });

  afterAll(async () => {
    if (tmpDir) {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('generates structured scripts for all 5 supported durations (15/30/45/60/90s) at $0 with full brief metadata', async () => {
    const cache = new AssetCache(path.join(tmpDir, 'cache-dur'));
    const provider = new LocalTemplateScriptProvider(cache);

    const counts: Record<number, number> = {};
    for (const dur of SUPPORTED_TARGET_DURATIONS) {
      const res = await provider.generateStoryboard({
        topic: `Masterclass de iluminación ${dur}s`,
        objective: 'Mejorar retratos con luz natural',
        audience: 'Estudiantes de fotografía',
        targetDurationSec: dur,
        publishFormat: 'instagram-reels',
        visualStyle: 'modern-motion',
        tone: 'educativo',
      });

      expect(res.estimatedCostUsd).toBe(0);
      expect(res.spec.meta.objective).toBe('Mejorar retratos con luz natural');
      expect(res.spec.meta.audience).toBe('Estudiantes de fotografía');
      expect(res.spec.meta.plannedExportFormats).toEqual(['9:16', '16:9', '1:1']);
      expect(res.spec.assetRegistry.aiImageGenerationActive).toBe(false);
      expect(res.spec.fullScript.length).toBeGreaterThan(40);
      expect(res.spec.scenes.every((s) => s.visualDescription.length > 10)).toBe(true);
      counts[dur] = res.spec.scenes.length;
    }

    expect(counts[15]).toBe(3);
    expect(counts[30]).toBe(6);
    expect(counts[45]).toBe(7);
    expect(counts[60]).toBe(8);
    expect(counts[90]).toBe(9);
  });

  it('exposes all 5 distinct visual styles and merges safely onto BrandConfig', () => {
    expect(VISUAL_STYLE_LIST).toHaveLength(5);
    const seenPrimary = new Set<string>();
    for (const style of VISUAL_STYLE_LIST) {
      const { brand, styleDef } = resolveBrandForVisualStyle(brandConfig, style.id);
      expect(styleDef.id).toBe(style.id);
      expect(brand.colors.background).toBe(style.colors.background);
      seenPrimary.add(brand.colors.primary);
    }
    expect(seenPrimary.size).toBe(5);
  });

  it('supports reorder, duplicate, delete, edit, and style switch without losing data', async () => {
    const cache = new AssetCache(path.join(tmpDir, 'cache-ops'));
    const provider = new LocalTemplateScriptProvider(cache);
    const { spec } = await provider.generateStoryboard({
      topic: 'Composición cinematográfica',
      targetDurationSec: 30,
    });

    // Reorder scene 0 -> index 2
    const firstId = spec.scenes[0]!.id;
    const reordered = reorderScenes(spec, 0, 2);
    expect(reordered.scenes[2]!.id).toBe(firstId);
    expect(reordered.scenes.map((s) => s.order)).toEqual([1, 2, 3, 4, 5, 6]);

    // Duplicate scene 1
    const dupTargetId = reordered.scenes[1]!.id;
    const duplicated = duplicateScene(reordered, dupTargetId);
    expect(duplicated.scenes).toHaveLength(7);
    expect(duplicated.scenes[2]!.id).not.toBe(dupTargetId);

    // Edit narration & headline without losing camera/stats/character
    const edited = updateScene(duplicated, dupTargetId, {
      headline: 'Titular editado sin perder capas',
      narrationText: 'Nueva narración sincronizada en tiempo real.',
      camera: { preset: 'panUp', intensity: 0.7 },
    });
    const editedScene = edited.scenes.find((s) => s.id === dupTargetId)!;
    expect(editedScene.headline).toBe('Titular editado sin perder capas');
    expect(editedScene.camera.preset).toBe('panUp');
    expect(editedScene.narration.wordTimestamps).toHaveLength(6);
    expect(edited.fullScript).toContain('Nueva narración sincronizada');

    // Switch visual style preserving edits
    const restyled = applyVisualStyleToSpec(edited, 'commercial-ad');
    expect(restyled.meta.visualStyle).toBe('commercial-ad');
    expect(restyled.scenes.find((s) => s.id === dupTargetId)?.headline).toBe(
      'Titular editado sin perder capas',
    );

    // Delete duplicated scene and guard against deleting last scene
    const afterDelete = deleteScene(restyled, duplicated.scenes[2]!.id);
    expect(afterDelete.scenes).toHaveLength(6);
    const singleSceneSpec = { ...afterDelete, scenes: [afterDelete.scenes[0]!] };
    expect(() => deleteScene(singleSceneSpec, singleSceneSpec.scenes[0]!.id)).toThrow(
      /al menos una escena/i,
    );
  });

  it('serves local Studio API endpoints (health, plan, get, put) at $0 without paid APIs', async () => {
    const server = createStudioApiServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;
    const testSlug = `api-smoke-${Date.now().toString(36)}`;

    try {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      const health = (await healthRes.json()) as Record<string, unknown>;
      expect(healthRes.status).toBe(200);
      expect(health.mode).toBe('local');
      expect(health.paidApisAllowed).toBe(false);
      expect(health.aiImageGenerationActive).toBe(false);
      expect(health.googleTtsActive).toBe(false);

      const planRes = await fetch(`${baseUrl}/api/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: 'Fotografía nocturna con móvil',
          slug: testSlug,
          targetDurationSec: 30,
          visualStyle: 'educational-infographic',
          publishFormat: 'tiktok',
          tone: 'dinamico',
        }),
      });
      expect(planRes.status).toBe(200);
      const planned = (await planRes.json()) as { spec: { meta: { slug: string; visualStyle: string }; scenes: unknown[] }; estimatedCostUsd: number };
      expect(planned.estimatedCostUsd).toBe(0);
      expect(planned.spec.meta.visualStyle).toBe('educational-infographic');
      expect(planned.spec.scenes).toHaveLength(6);

      // Update storyboard via PUT and read back via GET
      const putRes = await fetch(`${baseUrl}/api/projects/${testSlug}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spec: planned.spec }),
      });
      expect(putRes.status).toBe(200);

      const getRes = await fetch(`${baseUrl}/api/projects/${testSlug}`);
      expect(getRes.status).toBe(200);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await rm(path.resolve(process.cwd(), 'projects', testSlug), { recursive: true, force: true });
    }
  });
});

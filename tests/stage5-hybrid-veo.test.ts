import { describe, expect, it } from 'vitest';
import { HybridPixarProjectSpecSchema } from '../src/core/schemas/hybrid-veo.schema';
import { DEFAULT_HYBRID_PIXAR_SPEC } from '../src/remotion/compositions/default-hybrid-pixar';
import {
  formatVeoPromptPackMarkdown,
  generateVeoPromptPack,
} from '../src/automation/veo/veo-prompt-pack';
import {
  estimateVeoClipCostUsd,
  generateVeoAnimatedClip,
} from '../src/automation/veo/veo-api-generator';

describe('Stage 5B — Hybrid Pixar-Veo + FotoAprendizaje Motion AI', () => {
  it('validates DEFAULT_HYBRID_PIXAR_SPEC with HybridPixarProjectSpecSchema', () => {
    const parsed = HybridPixarProjectSpecSchema.parse(DEFAULT_HYBRID_PIXAR_SPEC);
    expect(parsed.meta.width).toBe(1080);
    expect(parsed.meta.height).toBe(1920);
    expect(parsed.clips[0]!.muteVeoAudio).toBe(true);
    expect(parsed.overlays.length).toBeGreaterThanOrEqual(2);
  });

  it('generates a 4-shot Veo Prompt Pack anchored to Johnny brown leather jacket reference with zero-text/silent rules', () => {
    const pack = generateVeoPromptPack({
      topic: 'El Triángulo de Exposición',
      category: 'Manejo de Cámaras',
    });
    expect(pack.shots.length).toBe(4);
    expect(pack.aspectRatio).toBe('9:16');
    expect(pack.characterAnchor).toContain('brown leather moto jacket');
    expect(pack.shots[0]!.veoPrompt).toContain('ZERO on-screen text');
    expect(pack.shots[0]!.veoPrompt).toContain('silent/ambient audio only');

    const md = formatVeoPromptPackMarkdown(pack);
    expect(md).toContain('johnny-pixar-master-ref.jpg');
    expect(md).toContain('Plano 1:');
    expect(md).toContain('Plano 4:');
  });

  it('estimates Veo API costs accurately and validates dry-run Image-to-Video at US$0', async () => {
    expect(estimateVeoClipCostUsd('veo-3.0-fast-generate-001', 8)).toBe(1.2);
    expect(estimateVeoClipCostUsd('veo-3.0-generate-001', 8)).toBe(3.2);

    const dryRes = await generateVeoAnimatedClip({
      prompt: 'Disney Pixar 3D character Johnny Mora smiling in a warm photo retouching studio',
      referenceImagePath: 'public/projects/pixar-triangulo-exposicion/sh01-hook.jpg',
      outputSlug: 'test-veo-dryrun',
      durationSeconds: 8,
      dryRun: true,
    });
    expect(dryRes.mode).toBe('dry-run');
    expect(dryRes.ok).toBe(true);
    expect(dryRes.remotionRelativeSrc).toBe('clips/test-veo-dryrun-silent.mp4');
    expect(dryRes.referenceImageResolved).toContain('sh01-hook.jpg');
  });

  it('blocks paid live Google Veo API execution when confirmCost is not explicitly true', async () => {
    await expect(
      generateVeoAnimatedClip({
        prompt: 'Disney Pixar 3D character Johnny Mora teaching Photoshop retouching',
        outputSlug: 'test-veo-blocked',
        durationSeconds: 8,
        dryRun: false,
        confirmCost: false,
      }),
    ).rejects.toThrow(/Protección de presupuesto activa/i);
  });
});

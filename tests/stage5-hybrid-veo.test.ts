import { describe, expect, it } from 'vitest';
import { HybridPixarProjectSpecSchema } from '../src/core/schemas/hybrid-veo.schema';
import { DEFAULT_HYBRID_PIXAR_SPEC } from '../src/remotion/compositions/default-hybrid-pixar';
import {
  formatVeoPromptPackMarkdown,
  generateVeoPromptPack,
} from '../src/automation/veo/veo-prompt-pack';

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
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { Cinematic3DProjectSpecSchema } from '../src/core/schemas/scene3d.schema';
import { DEFAULT_3D_PROTOTYPE_SPEC } from '../src/remotion/compositions/default-3d-prototype';
import { CHARACTER_3D_PRESETS } from '../src/remotion/three/characters/character-presets';
import { extractLipSyncFrames } from '../src/automation/audio/lipsync';

describe('Stage 5 — Cinematic 3D Engine', () => {
  it('validates DEFAULT_3D_PROTOTYPE_SPEC with Cinematic3DProjectSpecSchema', () => {
    const parsed = Cinematic3DProjectSpecSchema.parse(DEFAULT_3D_PROTOTYPE_SPEC);
    expect(parsed.meta.width).toBe(1080);
    expect(parsed.meta.height).toBe(1920);
    expect(parsed.meta.fps).toBe(30);
    expect(parsed.shots.length).toBe(3);
    expect(parsed.environment).toBe('photo-studio');
  });

  it('defines all 4 consistent 3D character roles', () => {
    expect(CHARACTER_3D_PRESETS.photographer.hasGlasses).toBe(true);
    expect(CHARACTER_3D_PRESETS.photographer.hasCameraStrap).toBe(true);
    expect(CHARACTER_3D_PRESETS.student.displayName).toContain('Estudiante');
    expect(CHARACTER_3D_PRESETS['photoshop-teacher'].displayName).toContain('Photoshop');
    expect(CHARACTER_3D_PRESETS.client.displayName).toContain('Cliente');
  });

  it('extracts deterministic 30fps lip-sync curve from real audio via FFmpeg', () => {
    const tmpWav = path.join(os.tmpdir(), `lipsync-test-${Date.now()}.wav`);
    try {
      // 0.5s silence + 0.5s 220Hz tone + 0.5s silence
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-f',
          'lavfi',
          '-i',
          'anullsrc=r=48000:cl=mono:d=0.5',
          '-f',
          'lavfi',
          '-i',
          'sine=f=220:r=48000:d=0.5',
          '-f',
          'lavfi',
          '-i',
          'anullsrc=r=48000:cl=mono:d=0.5',
          '-filter_complex',
          '[0:a][1:a][2:a]concat=n=3:v=0:a=1[out]',
          '-map',
          '[out]',
          '-c:a',
          'pcm_s16le',
          tmpWav,
        ],
        { stdio: 'pipe' },
      );

      const frames = extractLipSyncFrames(tmpWav, 30, 45);
      expect(frames.length).toBe(45);
      // Quiet start -> closed mouth
      expect(frames[3]!.open).toBeLessThan(0.05);
      // Active middle -> open mouth
      expect(frames[22]!.open).toBeGreaterThan(0.5);
      // Quiet end -> mouth closes back down
      expect(frames[43]!.open).toBeLessThan(0.15);
    } finally {
      if (fs.existsSync(tmpWav)) fs.unlinkSync(tmpWav);
    }
  });
});

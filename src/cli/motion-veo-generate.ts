import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  VEO_MODELS,
  type VeoModelId,
  generateVeoAnimatedClip,
} from '../automation/veo/veo-api-generator';

interface VeoShotPackEntry {
  slug: string;
  prompt: string;
  referenceImagePath?: string;
  durationSeconds?: number;
  model?: VeoModelId;
  negativePrompt?: string;
}

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return undefined;
  return process.argv[idx + 1];
}

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

async function main() {
  const packPath = getArg('--pack');
  const prompt = getArg('--prompt');
  const image = getArg('--image');
  const slug = getArg('--slug') ?? 'veo-clip';
  const modelArg = (getArg('--model') ?? 'veo-3.0-fast-generate-001') as VeoModelId;
  const durationSeconds = Number(getArg('--duration') ?? '8');
  const dryRun = hasFlag('--dry-run') || !hasFlag('--confirm-cost');
  const confirmCost = hasFlag('--confirm-cost');

  if (!VEO_MODELS.includes(modelArg)) {
    throw new Error(`Modelo inválido: ${modelArg}. Usa uno de: ${VEO_MODELS.join(', ')}`);
  }

  const jobs: VeoShotPackEntry[] = [];
  if (packPath) {
    const raw = JSON.parse(readFileSync(path.resolve(packPath), 'utf-8')) as {
      shots?: VeoShotPackEntry[];
    };
    if (!raw.shots || raw.shots.length === 0) {
      throw new Error(`El archivo de pack ${packPath} no contiene "shots".`);
    }
    jobs.push(...raw.shots);
  } else if (prompt) {
    jobs.push({
      slug,
      prompt,
      referenceImagePath: image,
      durationSeconds,
      model: modelArg,
    });
  } else {
    console.log(`Uso:
  pnpm motion:veo:generate --pack projects/<slug>/veo-shots.json [--dry-run | --confirm-cost]
  pnpm motion:veo:generate --prompt "..." --image public/.../ref.jpg --slug mi-escena [--dry-run | --confirm-cost]

Nota: Sin --confirm-cost siempre corre en modo --dry-run (US$0).`);
    process.exit(0);
  }

  let totalEstimatedUsd = 0;
  for (const job of jobs) {
    const result = await generateVeoAnimatedClip({
      prompt: job.prompt,
      referenceImagePath: job.referenceImagePath,
      outputSlug: job.slug,
      durationSeconds: job.durationSeconds ?? durationSeconds,
      model: job.model ?? modelArg,
      negativePrompt: job.negativePrompt,
      dryRun,
      confirmCost,
    });
    totalEstimatedUsd += result.estimatedCostUsd;
    console.log(
      `[Veo ${result.mode.toUpperCase()}] ${job.slug} -> ${result.remotionRelativeSrc} (${result.model}, ${result.durationSeconds}s, est. ~US$${result.estimatedCostUsd.toFixed(2)}, API key: ${result.hasApiKey ? 'LISTA' : 'PENDIENTE'})`,
    );
  }

  console.log(
    `[Veo Resumen] ${jobs.length} clip(s) ${dryRun ? 'validados en dry-run (US$0)' : 'generados y normalizados a 30fps sin audio'} · Costo estimado total en live: ~US$${totalEstimatedUsd.toFixed(2)}`,
  );
}

main().catch((err) => {
  console.error('[Veo CLI] Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});

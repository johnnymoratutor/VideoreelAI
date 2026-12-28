import { createReadStream, existsSync } from 'node:fs';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { resolveAiProviderConfig } from '../core/config/ai-providers';
import { loadAndResolveStoryboard, planVideoProject } from '../core/orchestrator/pipeline';
import {
  approveFullPreProduction,
  evaluatePreProductionGate,
} from '../core/preproduction/gate';
import {
  getPreProductionPath,
  loadOrCreatePreProduction,
  savePreProduction,
} from '../core/preproduction/generator';
import { parsePreProductionPackage } from '../core/preproduction/preproduction.schema';
import { buildStoryboardContactSheetHtml } from '../core/preproduction/storyboard-svg';
import { parseVideoProjectSpec, type VideoProjectSpec } from '../core/schema/storyboard.schema';
import { resolveStoryboardTimeline } from '../core/timeline/sync-engine';
import { validateImportedAudioFile } from '../media/ffmpeg';
import {
  renderAnimaticToMp4,
  renderStoryboardToMp4,
  type RenderAnimaticResult,
  type RenderStoryboardResult,
} from '../media/render-service';
import { EDITORIAL_TOPIC_BANK } from '../automation/editorial/topic-bank';
import {
  readSavedConnectionReport,
  verifyInstagramConnection,
} from '../automation/instagram/connect';
import { fetchReelInsights } from '../automation/instagram/insights';
import {
  dispatchScheduledPublications,
  runWeeklyEditorialBatch,
} from '../automation/orchestrator/weekly-runner';
import { AutomationStore } from '../automation/queue/store';
import { CATEGORY_LABELS } from '../automation/schema/automation.schema';
import { handleIntelligenceRequest } from './intelligence-routes';
import { handleYouTubeRequest } from './youtube-routes';

interface ExportJobState {
  jobId: string;
  slug: string;
  kind?: 'final' | 'animatic';
  status: 'running' | 'done' | 'error';
  percent: number;
  message: string;
  result?: {
    mp4Url: string;
    contactSheetUrl?: string;
    renderElapsedSec?: number;
    durationSeconds: number;
    fileSizeBytes: number;
    width: number;
    height: number;
    pixFmt: string;
    fps: number;
    capturesCount: number;
  };
  error?: string;
}

const SAFE_SLUG_RE = /^[a-z0-9-]+$/;
const PROJECTS_ROOT = path.resolve(process.cwd(), 'projects');
const jobs = new Map<string, ExportJobState>();

function sendJson(res: ServerResponse, statusCode: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(payload);
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 5 * 1024 * 1024) {
      throw new Error('Payload demasiado grande (máximo 5 MB).');
    }
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString('utf-8').trim();
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

async function readBinaryBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 25 * 1024 * 1024) {
      throw new Error('Archivo de audio demasiado grande (máximo 25 MB).');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

function assertSafeSlug(slug: string): string {
  if (!SAFE_SLUG_RE.test(slug)) {
    throw new Error(`Identificador de proyecto inválido: "${slug}".`);
  }
  return slug;
}

async function listSavedProjects() {
  if (!existsSync(PROJECTS_ROOT)) return [];
  const entries = await readdir(PROJECTS_ROOT, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !SAFE_SLUG_RE.test(entry.name)) continue;
    const sbPath = path.join(PROJECTS_ROOT, entry.name, 'storyboard.json');
    if (!existsSync(sbPath)) continue;
    try {
      const raw = JSON.parse(await readFile(sbPath, 'utf-8'));
      const spec = parseVideoProjectSpec(raw);
      const mp4Path = path.join(PROJECTS_ROOT, entry.name, `${spec.meta.slug}-9x16.mp4`);
      results.push({
        slug: entry.name,
        title: spec.meta.title,
        visualStyle: spec.meta.visualStyle,
        sceneCount: spec.scenes.length,
        totalDurationSec: spec.meta.totalDurationSec ?? spec.meta.targetDurationSec,
        hasMp4: existsSync(mp4Path),
      });
    } catch {
      // Skip non-storyboard directories (like Stage 1 demo-etapa1)
    }
  }
  return results;
}

export function createStudioApiServer(
  options: { intelligenceDataDir?: string; youtubeDataDir?: string } = {},
): http.Server {
  return http.createServer(async (req, res) => {
    try {
      const method = req.method ?? 'GET';
      const urlObj = new URL(req.url ?? '/', 'http://127.0.0.1');
      const pathname = urlObj.pathname;

      if (method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        });
        res.end();
        return;
      }

      if (method === 'GET' && pathname === '/api/health') {
        const aiCfg = resolveAiProviderConfig();
        sendJson(res, 200, {
          ok: true,
          mode: aiCfg.mode,
          paidApisAllowed: aiCfg.allowPaidApis,
          aiImageGenerationActive: false,
          googleTtsActive: false,
        });
        return;
      }

      if (method === 'GET' && pathname === '/api/projects') {
        const projects = await listSavedProjects();
        sendJson(res, 200, { projects });
        return;
      }

      if (method === 'POST' && pathname === '/api/plan') {
        const body = await readJsonBody(req);
        const requestedProvider = body.provider === 'gemini' ? 'gemini' : 'local';
        const planned = await planVideoProject({
          topic: String(body.topic || '3 claves de luz y composición para fotos profesionales'),
          slug: typeof body.slug === 'string' && body.slug.trim() ? body.slug.trim() : undefined,
          objective: typeof body.objective === 'string' ? body.objective : undefined,
          audience: typeof body.audience === 'string' ? body.audience : undefined,
          publishFormat:
            body.publishFormat === 'tiktok' || body.publishFormat === 'youtube-shorts'
              ? body.publishFormat
              : 'instagram-reels',
          visualStyle:
            typeof body.visualStyle === 'string'
              ? (body.visualStyle as VideoProjectSpec['meta']['visualStyle'])
              : 'modern-motion',
          tone:
            typeof body.tone === 'string'
              ? (body.tone as VideoProjectSpec['meta']['narrativeTone'])
              : 'educativo',
          targetDurationSec: Number(body.targetDurationSec || 30),
          provider: requestedProvider,
          dryRun: Boolean(body.dryRun),
        });

        sendJson(res, 200, {
          storyboardPath: planned.storyboardPath,
          spec: planned.timeline.spec,
          estimatedCostUsd: planned.generation.estimatedCostUsd,
          providerName: planned.generation.providerName,
          fromCache: planned.generation.fromCache,
        });
        return;
      }

      const projectSaveMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/save$/);
      if (method === 'POST' && projectSaveMatch) {
        const slug = assertSafeSlug(projectSaveMatch[1]!);
        const sbPath = path.join(PROJECTS_ROOT, slug, 'storyboard.json');
        const body = await readJsonBody(req);
        const validated = parseVideoProjectSpec(body.spec ?? body);
        const resolved = resolveStoryboardTimeline(validated);
        const finalSpec = parseVideoProjectSpec({
          ...resolved.spec,
          meta: {
            ...resolved.spec.meta,
            slug,
            totalDurationSec: resolved.totalDurationSec,
          },
        });
        await mkdir(path.join(PROJECTS_ROOT, slug), { recursive: true });
        await writeFile(sbPath, JSON.stringify(finalSpec, null, 2), 'utf-8');
        sendJson(res, 200, { spec: finalSpec, saved: true });
        return;
      }

      const projectMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)$/);
      if (projectMatch) {
        const slug = assertSafeSlug(projectMatch[1]!);
        const sbPath = path.join(PROJECTS_ROOT, slug, 'storyboard.json');

        if (method === 'GET') {
          if (!existsSync(sbPath)) {
            sendJson(res, 404, { error: `Proyecto "${slug}" no encontrado.` });
            return;
          }
          const timeline = await loadAndResolveStoryboard(sbPath);
          sendJson(res, 200, { spec: timeline.spec });
          return;
        }

        if (method === 'PUT') {
          const body = await readJsonBody(req);
          const validated = parseVideoProjectSpec(body.spec ?? body);
          const resolved = resolveStoryboardTimeline(validated);
          const finalSpec = parseVideoProjectSpec({
            ...resolved.spec,
            meta: {
              ...resolved.spec.meta,
              slug,
              totalDurationSec: resolved.totalDurationSec,
            },
          });
          await mkdir(path.join(PROJECTS_ROOT, slug), { recursive: true });
          await writeFile(sbPath, JSON.stringify(finalSpec, null, 2), 'utf-8');
          sendJson(res, 200, { spec: finalSpec, saved: true });
          return;
        }
      }

      const audioMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/audio$/);
      if (method === 'POST' && audioMatch) {
        const slug = assertSafeSlug(audioMatch[1]!);
        const kind = urlObj.searchParams.get('kind') === 'music' ? 'music' : 'narration';
        const rawFilename = urlObj.searchParams.get('filename') || `${kind}.mp3`;
        const ext = path.extname(rawFilename).toLowerCase();
        if (ext !== '.wav' && ext !== '.mp3') {
          sendJson(res, 400, { error: 'Solo se permiten archivos de audio .wav o .mp3.' });
          return;
        }

        const buf = await readBinaryBody(req);
        const audioDir = path.join(PROJECTS_ROOT, slug, 'audio');
        await mkdir(audioDir, { recursive: true });
        const targetPath = path.join(audioDir, `${kind}${ext}`);
        await writeFile(targetPath, buf);

        const probed = await validateImportedAudioFile(targetPath);
        const sbPath = path.join(PROJECTS_ROOT, slug, 'storyboard.json');
        let updatedSpec: VideoProjectSpec | null = null;
        if (existsSync(sbPath)) {
          const current = parseVideoProjectSpec(JSON.parse(await readFile(sbPath, 'utf-8')));
          updatedSpec = parseVideoProjectSpec({
            ...current,
            audio: {
              ...current.audio,
              narrationMode: kind === 'narration' ? 'imported' : current.audio.narrationMode,
              narrationFilePath: kind === 'narration' ? targetPath : current.audio.narrationFilePath,
              musicFilePath: kind === 'music' ? targetPath : current.audio.musicFilePath,
            },
          });
          await writeFile(sbPath, JSON.stringify(updatedSpec, null, 2), 'utf-8');
        }

        sendJson(res, 200, {
          ok: true,
          kind,
          filePath: targetPath,
          durationSeconds: probed.durationSeconds,
          spec: updatedSpec,
        });
        return;
      }

      const preprodGetMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/preproduction$/);
      if (method === 'GET' && preprodGetMatch) {
        const slug = assertSafeSlug(preprodGetMatch[1]!);
        const sbPath = path.join(PROJECTS_ROOT, slug, 'storyboard.json');
        if (!existsSync(sbPath)) {
          sendJson(res, 404, { error: `No existe storyboard.json para "${slug}".` });
          return;
        }
        const timeline = await loadAndResolveStoryboard(sbPath);
        const { preprod } = await loadOrCreatePreProduction(sbPath, timeline.spec);
        const gateEval = evaluatePreProductionGate(timeline.spec, preprod);
        sendJson(res, 200, { preprod, gateEval });
        return;
      }

      const preprodSaveMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/preproduction\/save$/);
      if (method === 'POST' && preprodSaveMatch) {
        const slug = assertSafeSlug(preprodSaveMatch[1]!);
        const sbPath = path.join(PROJECTS_ROOT, slug, 'storyboard.json');
        if (!existsSync(sbPath)) {
          sendJson(res, 404, { error: `No existe storyboard.json para "${slug}".` });
          return;
        }
        const timeline = await loadAndResolveStoryboard(sbPath);
        const body = await readJsonBody(req);
        const parsed = parsePreProductionPackage(body.preprod ?? body);
        const saved = await savePreProduction(sbPath, parsed);
        const gateEval = evaluatePreProductionGate(timeline.spec, saved);
        sendJson(res, 200, { preprod: saved, gateEval, saved: true });
        return;
      }

      const preprodApproveMatch = pathname.match(
        /^\/api\/projects\/([a-z0-9-]+)\/preproduction\/approve$/,
      );
      if (method === 'POST' && preprodApproveMatch) {
        const slug = assertSafeSlug(preprodApproveMatch[1]!);
        const sbPath = path.join(PROJECTS_ROOT, slug, 'storyboard.json');
        if (!existsSync(sbPath)) {
          sendJson(res, 404, { error: `No existe storyboard.json para "${slug}".` });
          return;
        }
        const timeline = await loadAndResolveStoryboard(sbPath);
        const { preprod } = await loadOrCreatePreProduction(sbPath, timeline.spec);
        const body = await readJsonBody(req);
        const approvedBy =
          typeof body.approvedBy === 'string' && body.approvedBy.trim()
            ? body.approvedBy.trim()
            : 'Director Artístico';
        const nextPreprod = approveFullPreProduction(preprod, approvedBy);
        const saved = await savePreProduction(sbPath, nextPreprod);
        const gateEval = evaluatePreProductionGate(timeline.spec, saved);
        sendJson(res, 200, { preprod: saved, gateEval });
        return;
      }

      const preprodRefMatch = pathname.match(
        /^\/api\/projects\/([a-z0-9-]+)\/preproduction\/reference$/,
      );
      if (method === 'POST' && preprodRefMatch) {
        const slug = assertSafeSlug(preprodRefMatch[1]!);
        const targetKind = urlObj.searchParams.get('targetKind') || 'shot-plate';
        const targetId = urlObj.searchParams.get('targetId') || 'item';
        const rawFilename = urlObj.searchParams.get('filename') || 'ref.png';
        const ext = path.extname(rawFilename).toLowerCase();
        if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
          sendJson(res, 400, {
            error: 'Solo se permiten imágenes locales .png, .jpg, .jpeg o .webp.',
          });
          return;
        }

        const buf = await readBinaryBody(req);
        const safeId = targetId.replace(/[^a-zA-Z0-9_-]/g, '-');
        const refsRelDir = path.join('projects', slug, 'refs');
        const refsAbsDir = path.resolve(process.cwd(), 'public', refsRelDir);
        await mkdir(refsAbsDir, { recursive: true });
        const fileName = `${targetKind}-${safeId}-${Date.now().toString(36)}${ext}`;
        await writeFile(path.join(refsAbsDir, fileName), buf);
        const publicRelPath = path.posix.join('projects', slug, 'refs', fileName);

        const sbPath = path.join(PROJECTS_ROOT, slug, 'storyboard.json');
        let preprod = null;
        let gateEval = null;
        if (existsSync(sbPath)) {
          const timeline = await loadAndResolveStoryboard(sbPath);
          const loaded = await loadOrCreatePreProduction(sbPath, timeline.spec);
          let next = loaded.preprod;
          if (targetKind === 'character') {
            next = {
              ...next,
              characters: next.characters.map((c) =>
                c.id === targetId
                  ? { ...c, referenceImagePath: publicRelPath, representationMode: 'photo-cutout' }
                  : c,
              ),
            };
          } else if (targetKind === 'env-bg' || targetKind === 'env-mid' || targetKind === 'env-fg') {
            next = {
              ...next,
              environments: next.environments.map((e) =>
                e.id === targetId
                  ? {
                      ...e,
                      depthLayers: {
                        ...e.depthLayers,
                        backgroundPath: targetKind === 'env-bg' ? publicRelPath : e.depthLayers.backgroundPath,
                        midgroundPath: targetKind === 'env-mid' ? publicRelPath : e.depthLayers.midgroundPath,
                        foregroundPath: targetKind === 'env-fg' ? publicRelPath : e.depthLayers.foregroundPath,
                      },
                    }
                  : e,
              ),
            };
          } else if (targetKind === 'shot-plate') {
            next = {
              ...next,
              visualScript: next.visualScript.map((sh) =>
                sh.sceneId === targetId
                  ? {
                      ...sh,
                      referencePlatePath: publicRelPath,
                      renderMode: sh.renderMode === 'motion-template' ? 'layered-25d' : sh.renderMode,
                      layeredPlate: {
                        ...(sh.layeredPlate ?? { lightDirection: 'top-right' }),
                        backgroundPath: publicRelPath,
                      },
                    }
                  : sh,
              ),
            };
          }
          preprod = await savePreProduction(sbPath, next);
          gateEval = evaluatePreProductionGate(timeline.spec, preprod);
        }

        sendJson(res, 200, { ok: true, publicPath: publicRelPath, preprod, gateEval });
        return;
      }

      const contactSheetMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/contact-sheet$/);
      if (method === 'GET' && contactSheetMatch) {
        const slug = assertSafeSlug(contactSheetMatch[1]!);
        const sbPath = path.join(PROJECTS_ROOT, slug, 'storyboard.json');
        if (!existsSync(sbPath)) {
          sendJson(res, 404, { error: `No existe storyboard.json para "${slug}".` });
          return;
        }
        const timeline = await loadAndResolveStoryboard(sbPath);
        const { preprod } = await loadOrCreatePreProduction(sbPath, timeline.spec);
        const html = buildStoryboardContactSheetHtml(timeline.spec, preprod);
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(html);
        return;
      }

      const animaticMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/animatic$/);
      if (method === 'POST' && animaticMatch) {
        const slug = assertSafeSlug(animaticMatch[1]!);
        const sbPath = path.join(PROJECTS_ROOT, slug, 'storyboard.json');
        if (!existsSync(sbPath)) {
          sendJson(res, 404, { error: `No existe storyboard.json para "${slug}".` });
          return;
        }

        const jobId = `animatic-${slug}-${Date.now().toString(36)}`;
        const job: ExportJobState = {
          jobId,
          slug,
          kind: 'animatic',
          status: 'running',
          percent: 4,
          message: 'Preparando Animatic borrador 540×960 @ 15 FPS...',
        };
        jobs.set(jobId, job);

        void renderAnimaticToMp4(sbPath, {
          onProgress: (ev) => {
            job.percent = ev.percent;
            job.message = ev.message;
          },
        })
          .then((result: RenderAnimaticResult) => {
            job.status = 'done';
            job.percent = 100;
            job.message = `Animatic listo en ${result.renderElapsedSec}s (${result.probe.video?.width}×${result.probe.video?.height} @ ${result.probe.video?.fps} fps).`;
            job.result = {
              mp4Url: `/api/projects/${slug}/animatic-video`,
              contactSheetUrl: `/api/projects/${slug}/contact-sheet`,
              renderElapsedSec: result.renderElapsedSec,
              durationSeconds: result.probe.durationSeconds,
              fileSizeBytes: result.probe.fileSizeBytes,
              width: result.probe.video?.width ?? 540,
              height: result.probe.video?.height ?? 960,
              pixFmt: result.probe.video?.pixFmt ?? 'yuv420p',
              fps: result.probe.video?.fps ?? 15,
              capturesCount: 0,
            };
          })
          .catch((err: unknown) => {
            job.status = 'error';
            job.error = err instanceof Error ? err.message : String(err);
            job.message = `Error en Animatic: ${job.error}`;
          });

        sendJson(res, 202, { jobId, status: job.status });
        return;
      }

      const animaticVideoMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/animatic-video$/);
      if (method === 'GET' && animaticVideoMatch) {
        const slug = assertSafeSlug(animaticVideoMatch[1]!);
        const animPath = path.join(PROJECTS_ROOT, slug, `${slug}-animatic-540x960.mp4`);
        if (!existsSync(animPath)) {
          sendJson(res, 404, { error: 'Animatic aún no generado para este proyecto.' });
          return;
        }
        const st = await stat(animPath);
        res.writeHead(200, {
          'Content-Type': 'video/mp4',
          'Content-Length': st.size,
          'Content-Disposition': `inline; filename="${slug}-animatic-540x960.mp4"`,
          'Access-Control-Allow-Origin': '*',
        });
        createReadStream(animPath).pipe(res);
        return;
      }

      const exportMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/export$/);
      if (method === 'POST' && exportMatch) {
        const slug = assertSafeSlug(exportMatch[1]!);
        const sbPath = path.join(PROJECTS_ROOT, slug, 'storyboard.json');
        if (!existsSync(sbPath)) {
          sendJson(res, 404, { error: `No existe storyboard.json para "${slug}".` });
          return;
        }

        const body = await readJsonBody(req);
        const skipGate = Boolean(body.skipGate);
        if (!skipGate && existsSync(getPreProductionPath(sbPath))) {
          const timeline = await loadAndResolveStoryboard(sbPath);
          const { preprod } = await loadOrCreatePreProduction(sbPath, timeline.spec);
          const gate = evaluatePreProductionGate(timeline.spec, preprod);
          if (!gate.canRenderFinal) {
            sendJson(res, 409, {
              error: `Preproducción pendiente de aprobación (${gate.gateProgress.completed}/5).`,
              blockingReasons: gate.blockingReasons,
              gateEval: gate,
            });
            return;
          }
        }

        const jobId = `job-${slug}-${Date.now().toString(36)}`;
        const job: ExportJobState = {
          jobId,
          slug,
          kind: 'final',
          status: 'running',
          percent: 2,
          message: 'Preparando exportación MP4 1080×1920...',
        };
        jobs.set(jobId, job);

        void renderStoryboardToMp4(sbPath, {
          skipPreProductionGate: skipGate,
          onProgress: (ev) => {
            job.percent = ev.percent;
            job.message = ev.message;
          },
        })
          .then((result: RenderStoryboardResult) => {
            job.status = 'done';
            job.percent = 100;
            job.message = 'MP4 1080×1920 listo y validado con ffprobe.';
            job.result = {
              mp4Url: `/api/projects/${slug}/video`,
              durationSeconds: result.probe.durationSeconds,
              fileSizeBytes: result.probe.fileSizeBytes,
              width: result.probe.video?.width ?? 1080,
              height: result.probe.video?.height ?? 1920,
              pixFmt: result.probe.video?.pixFmt ?? 'yuv420p',
              fps: result.probe.video?.fps ?? 30,
              capturesCount: result.capturePaths.length,
            };
          })
          .catch((err: unknown) => {
            job.status = 'error';
            job.error = err instanceof Error ? err.message : String(err);
            job.message = `Error en exportación: ${job.error}`;
          });

        sendJson(res, 202, { jobId, status: job.status });
        return;
      }

      const jobMatch = pathname.match(/^\/api\/jobs\/([a-zA-Z0-9-]+)$/);
      if (method === 'GET' && jobMatch) {
        const job = jobs.get(jobMatch[1]!);
        if (!job) {
          sendJson(res, 404, { error: 'Trabajo de exportación no encontrado.' });
          return;
        }
        sendJson(res, 200, job);
        return;
      }

      const videoMatch = pathname.match(/^\/api\/projects\/([a-z0-9-]+)\/video$/);
      if (method === 'GET' && videoMatch) {
        const slug = assertSafeSlug(videoMatch[1]!);
        const mp4Path = path.join(PROJECTS_ROOT, slug, `${slug}-9x16.mp4`);
        if (!existsSync(mp4Path)) {
          sendJson(res, 404, { error: 'Video MP4 aún no exportado para este proyecto.' });
          return;
        }
        const st = await stat(mp4Path);
        res.writeHead(200, {
          'Content-Type': 'video/mp4',
          'Content-Length': st.size,
          'Content-Disposition': `inline; filename="${slug}-9x16.mp4"`,
          'Access-Control-Allow-Origin': '*',
        });
        createReadStream(mp4Path).pipe(res);
        return;
      }

      // =========================================================================
      // STAGE 4: AUTOMATION & EDITORIAL CONTROL PANEL API (STRICT DRY-RUN LOCK)
      // =========================================================================
      const automationStore = new AutomationStore();

      if (method === 'GET' && pathname === '/api/automation/state') {
        const [config, queue, history, projects, connection] = await Promise.all([
          automationStore.loadConfig(),
          automationStore.loadQueue(),
          automationStore.loadHistory(),
          listSavedProjects(),
          readSavedConnectionReport(),
        ]);
        sendJson(res, 200, {
          config,
          queue,
          history,
          categories: CATEGORY_LABELS,
          topicCount: EDITORIAL_TOPIC_BANK.length,
          liveCredentialsConfigured: Boolean(process.env.INSTAGRAM_ACCESS_TOKEN),
          connection,
          projects,
        });
        return;
      }

      if (method === 'POST' && pathname === '/api/automation/verify-connection') {
        const cfg = await automationStore.loadConfig();
        const report = await verifyInstagramConnection({ targetHandle: cfg.igHandle });
        sendJson(res, report.connected ? 200 : 400, { report });
        return;
      }

      if (method === 'POST' && pathname === '/api/automation/config') {
        const body = await readJsonBody(req);
        const saved = await automationStore.saveConfig({
          slots: Array.isArray(body.slots)
            ? (body.slots as Array<{ dayOfWeek: number; timeHHmm: string }>)
            : undefined,
          noRepeatWeeks:
            typeof body.noRepeatWeeks === 'number' ? body.noRepeatWeeks : undefined,
          igHandle: typeof body.igHandle === 'string' ? body.igHandle : undefined,
          // Never allow turning live mode on via web API without explicit env unlock
          publishMode: 'dry-run',
        });
        sendJson(res, 200, { config: saved });
        return;
      }

      if (method === 'POST' && pathname === '/api/automation/run-weekly') {
        const body = await readJsonBody(req);
        const result = await runWeeklyEditorialBatch({
          renderVideos: Boolean(body.renderVideos),
          store: automationStore,
        });
        sendJson(res, 200, result);
        return;
      }

      if (method === 'POST' && pathname === '/api/automation/publish-dry-run') {
        const body = await readJsonBody(req);
        const cfg = await automationStore.loadConfig();
        if (cfg.publishMode === 'live' && process.env.INSTAGRAM_PUBLISH_MODE === 'live') {
          sendJson(res, 403, {
            error: 'Este endpoint es exclusivo de simulación DRY-RUN.',
          });
          return;
        }
        const outcome = await dispatchScheduledPublications({
          includeFutureInDryRun: body.includeFutureInDryRun !== false,
          store: automationStore,
        });
        sendJson(res, 200, outcome);
        return;
      }

      if (method === 'GET' && pathname === '/api/automation/insights') {
        const [config, history] = await Promise.all([
          automationStore.loadConfig(),
          automationStore.loadHistory(),
        ]);
        const mediaIds = history.entries
          .map((e) => e.mediaId)
          .filter((id): id is string => Boolean(id))
          .slice(0, 12);
        const snapshots = await Promise.all(
          mediaIds.map(async (mediaId) => ({
            mediaId,
            ...(await fetchReelInsights(mediaId, config)),
          })),
        );
        sendJson(res, 200, { snapshots });
        return;
      }

      const postCopyMatch = pathname.match(/^\/api\/automation\/posts\/([a-zA-Z0-9_-]+)\/copy$/);
      if (method === 'POST' && postCopyMatch) {
        const postId = postCopyMatch[1]!;
        const body = await readJsonBody(req);
        const item = await automationStore.updatePostCopy(postId, String(body.fullCaption ?? ''));
        sendJson(res, 200, { item });
        return;
      }

      const postVideoMatch = pathname.match(/^\/api\/automation\/posts\/([a-zA-Z0-9_-]+)\/video$/);
      if (method === 'POST' && postVideoMatch) {
        const postId = postVideoMatch[1]!;
        const body = await readJsonBody(req);
        const slug = assertSafeSlug(String(body.projectSlug ?? ''));
        const sbPath = path.join(PROJECTS_ROOT, slug, 'storyboard.json');
        if (!existsSync(sbPath)) {
          sendJson(res, 404, { error: `No existe storyboard.json para "${slug}".` });
          return;
        }
        const candidateMp4 = path.join(PROJECTS_ROOT, slug, `${slug}-9x16.mp4`);
        const item = await automationStore.replacePostVideo(
          postId,
          slug,
          sbPath,
          existsSync(candidateMp4) ? candidateMp4 : undefined,
        );
        sendJson(res, 200, { item });
        return;
      }

      const postCancelMatch = pathname.match(/^\/api\/automation\/posts\/([a-zA-Z0-9_-]+)\/cancel$/);
      if (method === 'POST' && postCancelMatch) {
        const postId = postCancelMatch[1]!;
        const body = await readJsonBody(req);
        const reason =
          typeof body.reason === 'string' && body.reason.trim()
            ? body.reason.trim()
            : 'Cancelada por el usuario';
        const item = await automationStore.cancelPost(postId, reason);
        sendJson(res, 200, { item });
        return;
      }

      // =========================================================================
      // STAGE 5: ANALYTICS, INTELLIGENCE & COMMUNITY (ISOLATED FROM STAGE 4)
      // =========================================================================
      if (
        await handleIntelligenceRequest(
          req,
          res,
          pathname,
          { sendJson, readJsonBody },
          { dataDir: options.intelligenceDataDir },
        )
      ) {
        return;
      }

      // =========================================================================
      // STAGE 6: YOUTUBE SHORTS DISTRIBUTION & ANALYTICS (ISOLATED FROM 4 & 5)
      // =========================================================================
      if (
        await handleYouTubeRequest(
          req,
          res,
          pathname,
          { sendJson, readJsonBody },
          {
            dataDir: options.youtubeDataDir,
            stage5DataDir: options.intelligenceDataDir,
          },
        )
      ) {
        return;
      }

      sendJson(res, 404, { error: `Ruta no encontrada: ${method} ${pathname}` });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error interno del servidor';
      sendJson(res, 400, { error: message });
    }
  });
}

// Allow starting directly via `tsx src/server/api-server.ts`
const isDirectRun = process.argv[1]?.endsWith('api-server.ts');
if (isDirectRun) {
  const port = Number(process.env.STUDIO_API_PORT || 4177);
  const server = createStudioApiServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`FotoAprendizaje Motion AI API lista en http://127.0.0.1:${port} (Modo Local $0)`);
  });
}

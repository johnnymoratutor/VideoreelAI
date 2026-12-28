import React, { useMemo, useRef, useState } from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clapperboard,
  Compass,
  Copy,
  Download,
  FileText,
  Film,
  Layers,
  Lock,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Volume2,
  PlaySquare,
} from 'lucide-react';
import {
  SUPPORTED_TARGET_DURATIONS,
  type CameraPreset,
  type CharacterExpression,
  type NarrativeTone,
  type PublishFormat,
  type SceneEntrance,
  type SceneExit,
  type SceneTemplate,
  type TransitionType,
  type VideoProjectSpec,
  type VisualStyleId,
} from '../core/schema/storyboard.schema';
import {
  generatePreProductionPackage,
  syncPreProductionWithSpec,
} from '../core/preproduction/builder';
import {
  approveFullPreProduction,
  evaluatePreProductionGate,
} from '../core/preproduction/gate';
import { type PreProductionPackage } from '../core/preproduction/preproduction.schema';
import {
  applyVisualStyleToSpec,
  deleteScene,
  duplicateScene,
  reorderScenes,
  updateScene,
} from '../core/storyboard/operations';
import { resolveStoryboardTimeline } from '../core/timeline/sync-engine';
import { AnimaticReel } from '../remotion/compositions/AnimaticReel';
import { DEFAULT_STORYBOARD_SPEC } from '../remotion/compositions/default-storyboard';
import { StoryboardReel } from '../remotion/compositions/StoryboardReel';
import { brandConfig } from '../remotion/theme/brand';
import { VISUAL_STYLE_LIST } from '../remotion/theme/visual-styles';
import { AutomationDashboard } from './components/automation/AutomationDashboard';
import { IntelligenceDashboard } from './components/intelligence/IntelligenceDashboard';
import { YouTubeDashboard } from './components/youtube/YouTubeDashboard';
import {
  PreProductionWorkspace,
  type AnimaticExportState,
} from './components/preproduction/PreProductionWorkspace';

type CenterTab =
  | 'preprod'
  | 'storyboard'
  | 'script'
  | 'editor'
  | 'assets'
  | 'automation'
  | 'intelligence'
  | 'youtube';
type PreviewMode = 'production' | 'animatic';

interface ExportStatus {
  status: 'idle' | 'running' | 'done' | 'error';
  percent: number;
  message: string;
  mp4Url?: string;
}

export const App: React.FC = () => {
  const [spec, setSpec] = useState<VideoProjectSpec>(DEFAULT_STORYBOARD_SPEC);
  const [preprod, setPreprod] = useState<PreProductionPackage>(() =>
    generatePreProductionPackage(DEFAULT_STORYBOARD_SPEC),
  );
  const [selectedSceneId, setSelectedSceneId] = useState<string>(
    DEFAULT_STORYBOARD_SPEC.scenes[0]?.id ?? '',
  );
  const [activeTab, setActiveTab] = useState<CenterTab>('preprod');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('animatic');
  const [busyPlan, setBusyPlan] = useState(false);
  const [statusNote, setStatusNote] = useState<string>(
    'Etapa 3 activa en Modo Local ($0). Revisa Dirección Artística, Storyboard Gráfico y Animatic antes del render HD.',
  );
  const [exportState, setExportState] = useState<ExportStatus>({
    status: 'idle',
    percent: 0,
    message: 'Exportación 1080×1920 · 30 FPS · H.264 yuv420p · AAC 48 kHz',
  });
  const [animaticState, setAnimaticState] = useState<AnimaticExportState>({
    status: 'idle',
    percent: 0,
    message: 'Genera un borrador rápido 540×960 @ 15 FPS (~20s en CPU) para aprobar ritmo y cortes.',
  });

  // Brief form inputs
  const [topic, setTopic] = useState(DEFAULT_STORYBOARD_SPEC.meta.topic);
  const [objective, setObjective] = useState(DEFAULT_STORYBOARD_SPEC.meta.objective);
  const [audience, setAudience] = useState(DEFAULT_STORYBOARD_SPEC.meta.audience);
  const [durationSec, setDurationSec] = useState<number>(30);
  const [publishFormat, setPublishFormat] = useState<PublishFormat>('instagram-reels');
  const [visualStyle, setVisualStyle] = useState<VisualStyleId>('modern-motion');
  const [tone, setTone] = useState<NarrativeTone>('educativo');

  const playerRef = useRef<PlayerRef>(null);

  const timeline = useMemo(() => resolveStoryboardTimeline(spec), [spec]);
  const animaticTimeline = useMemo(
    () =>
      resolveStoryboardTimeline({
        ...spec,
        meta: { ...spec.meta, fps: 15 },
      }),
    [spec],
  );
  const syncedPreprod = useMemo(
    () => syncPreProductionWithSpec(timeline.spec, preprod),
    [timeline.spec, preprod],
  );
  const gateEval = useMemo(
    () => evaluatePreProductionGate(timeline.spec, syncedPreprod),
    [timeline.spec, syncedPreprod],
  );
  const selectedScene = useMemo(
    () => timeline.spec.scenes.find((s) => s.id === selectedSceneId) ?? timeline.spec.scenes[0],
    [timeline.spec.scenes, selectedSceneId],
  );

  async function persistPreprod(nextPreprod: PreProductionPackage, slugOverride?: string): Promise<void> {
    setPreprod(nextPreprod);
    const targetSlug = slugOverride ?? spec.meta.slug;
    try {
      await fetch(`/api/projects/${targetSlug}/preproduction/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preprod: nextPreprod }),
      });
    } catch {
      // Keep working smoothly in browser memory if API server is offline
    }
  }

  async function persistSpec(nextSpec: VideoProjectSpec): Promise<void> {
    setSpec(nextSpec);
    const reconciled = syncPreProductionWithSpec(nextSpec, preprod);
    setPreprod(reconciled);
    try {
      await fetch(`/api/projects/${nextSpec.meta.slug}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spec: nextSpec }),
      });
      await fetch(`/api/projects/${nextSpec.meta.slug}/preproduction/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preprod: reconciled }),
      });
    } catch {
      // Keep working seamlessly in browser memory even if API server is offline
    }
  }

  async function handleGenerateStoryboard(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusyPlan(true);
    setStatusNote('Generando guion estructurado, guion visual y paquete de preproducción ($0)...');
    try {
      const res = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          objective,
          audience,
          targetDurationSec: durationSec,
          publishFormat,
          visualStyle,
          tone,
          provider: 'local',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error generando el storyboard.');
      }
      setSpec(data.spec);
      const freshPreprod = generatePreProductionPackage(data.spec);
      await persistPreprod(freshPreprod, data.spec.meta.slug);
      setSelectedSceneId(data.spec.scenes[0]?.id ?? '');
      setActiveTab('preprod');
      setStatusNote(
        `Proyecto y Preproducción generados (${data.spec.scenes.length} planos · ${data.spec.meta.totalDurationSec ?? durationSec}s · Costo $0.00).`,
      );
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Error generando storyboard.');
    } finally {
      setBusyPlan(false);
    }
  }

  function handleSelectScene(sceneId: string): void {
    setSelectedSceneId(sceneId);
    const targetTimeline = previewMode === 'animatic' ? animaticTimeline : timeline;
    const timing = targetTimeline.scenes.find((s) => s.sceneId === sceneId);
    if (timing && playerRef.current) {
      playerRef.current.seekTo(timing.startFrame);
    }
  }

  async function handleStyleSwitch(nextStyle: VisualStyleId): Promise<void> {
    setVisualStyle(nextStyle);
    const updated = applyVisualStyleToSpec(spec, nextStyle);
    await persistSpec(updated);
    setStatusNote(`Plantilla visual aplicada: ${nextStyle} (escenas conservadas).`);
  }

  async function handleOpenProjectSlug(slug: string): Promise<void> {
    setStatusNote(`Cargando proyecto "${slug}" en el estudio...`);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(slug)}`);
      const data = await res.json();
      if (!res.ok || !data.spec) {
        throw new Error(data.error || `No se pudo abrir "${slug}".`);
      }
      setSpec(data.spec);
      setSelectedSceneId(data.spec.scenes[0]?.id ?? '');
      setPreprod(generatePreProductionPackage(data.spec));
      setPreviewMode('production');
      setActiveTab('storyboard');
      setStatusNote(`Proyecto "${data.spec.meta.title}" cargado desde la cola editorial.`);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Error abriendo proyecto.');
    }
  }

  async function handleAudioUpload(kind: 'narration' | 'music', file: File | null): Promise<void> {
    if (!file) return;
    setStatusNote(`Subiendo ${file.name} (${kind})...`);
    try {
      const res = await fetch(
        `/api/projects/${spec.meta.slug}/audio?kind=${kind}&filename=${encodeURIComponent(file.name)}`,
        {
          method: 'POST',
          body: file,
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo importar el audio.');
      if (data.spec) {
        setSpec(data.spec);
      }
      setStatusNote(
        `Audio ${kind} importado (${file.name}, ${Number(data.durationSeconds).toFixed(2)}s).`,
      );
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Error subiendo audio.');
    }
  }

  async function handleUploadReference(
    targetKind: 'character' | 'env-bg' | 'env-mid' | 'env-fg' | 'shot-plate',
    targetId: string,
    file: File,
  ): Promise<void> {
    setStatusNote(`Importando imagen local ${file.name}...`);
    try {
      await persistSpec(spec);
      const res = await fetch(
        `/api/projects/${spec.meta.slug}/preproduction/reference?targetKind=${encodeURIComponent(targetKind)}&targetId=${encodeURIComponent(targetId)}&filename=${encodeURIComponent(file.name)}`,
        {
          method: 'POST',
          body: file,
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error subiendo referencia visual.');
      if (data.preprod) {
        setPreprod(data.preprod);
      }
      setStatusNote(`Referencia visual cargada (${data.publicPath}).`);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Error cargando referencia local.');
    }
  }

  async function handleApproveAll(): Promise<void> {
    const approved = approveFullPreProduction(syncedPreprod, 'Director Artístico');
    await persistPreprod(approved);
    setStatusNote('Preproducción aprobada (5/5 compuertas). Exportación HD 1080×1920 habilitada.');
  }

  async function handleRunAnimatic(): Promise<void> {
    setAnimaticState({
      status: 'running',
      percent: 5,
      message: 'Guardando preproducción y lanzando Animatic rápido 540×960...',
    });
    try {
      await persistSpec(spec);
      const startRes = await fetch(`/api/projects/${spec.meta.slug}/animatic`, {
        method: 'POST',
      });
      const startData = await startRes.json();
      if (!startRes.ok) {
        throw new Error(startData.error || 'No se pudo iniciar el Animatic.');
      }
      const jobId = startData.jobId as string;
      const poll = async () => {
        const jobRes = await fetch(`/api/jobs/${jobId}`);
        const job = await jobRes.json();
        if (job.status === 'done') {
          setAnimaticState({
            status: 'done',
            percent: 100,
            message: `Animatic listo en ${job.result.renderElapsedSec ?? '?'}s (${job.result.width}×${job.result.height} @ ${job.result.fps} fps).`,
            animaticUrl: `${job.result.mp4Url}?t=${Date.now()}`,
            contactSheetUrl: job.result.contactSheetUrl,
            renderElapsedSec: job.result.renderElapsedSec,
          });
          return;
        }
        if (job.status === 'error') {
          setAnimaticState({
            status: 'error',
            percent: 0,
            message: job.error || 'Error generando Animatic.',
          });
          return;
        }
        setAnimaticState({
          status: 'running',
          percent: job.percent ?? 15,
          message: job.message || 'Renderizando Animatic...',
        });
        window.setTimeout(poll, 1000);
      };
      window.setTimeout(poll, 900);
    } catch (err) {
      setAnimaticState({
        status: 'error',
        percent: 0,
        message: err instanceof Error ? err.message : 'Error de conexión con API local.',
      });
    }
  }

  async function handleExportMp4(skipGate = false): Promise<void> {
    if (!skipGate && !gateEval.canRenderFinal) {
      setActiveTab('preprod');
      setExportState({
        status: 'error',
        percent: 0,
        message: `Preproducción pendiente (${gateEval.gateProgress.completed}/5): ${gateEval.blockingReasons[0] ?? 'Aprueba antes de renderizar.'}`,
      });
      return;
    }

    setExportState({
      status: 'running',
      percent: 4,
      message: 'Guardando storyboard y lanzando render 1080×1920...',
    });

    try {
      await persistSpec(spec);
      const startRes = await fetch(`/api/projects/${spec.meta.slug}/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skipGate }),
      });
      const startData = await startRes.json();
      if (!startRes.ok) {
        throw new Error(startData.error || 'No se pudo iniciar la exportación.');
      }

      const jobId = startData.jobId as string;
      const poll = async () => {
        const jobRes = await fetch(`/api/jobs/${jobId}`);
        const job = await jobRes.json();
        if (job.status === 'done') {
          setExportState({
            status: 'done',
            percent: 100,
            message: `MP4 listo (${job.result.width}×${job.result.height}, ${job.result.pixFmt}, ${job.result.durationSeconds.toFixed(1)}s).`,
            mp4Url: job.result.mp4Url,
          });
          return;
        }
        if (job.status === 'error') {
          setExportState({
            status: 'error',
            percent: 0,
            message: job.error || 'Error en exportación MP4.',
          });
          return;
        }
        setExportState({
          status: 'running',
          percent: job.percent ?? 10,
          message: job.message || 'Renderizando...',
        });
        window.setTimeout(poll, 1500);
      };
      window.setTimeout(poll, 1200);
    } catch (err) {
      setExportState({
        status: 'error',
        percent: 0,
        message: err instanceof Error ? err.message : 'Error de conexión con API local.',
      });
    }
  }

  return (
    <div className="studio-shell">
      {/* Top Studio Header */}
      <header className="topbar">
        <div className="brand-lockup">
          <img src="/brand/fotoaprendizaje-logo.svg" alt="FotoAprendizaje" />
          <div>
            <div className="brand-title">FotoAprendizaje Motion AI</div>
            <div className="brand-sub">STUDIO 9:16 · ETAPA 3 · PREPRODUCCIÓN</div>
          </div>
        </div>

        <div className="topbar-meta">
          <span className="pill free">
            <ShieldCheck size={14} /> Modo Local · US$0 (sin APIs de pago)
          </span>
          <span className="pill">
            <Film size={14} /> 1080×1920 · {timeline.fps} FPS · {timeline.totalDurationSec.toFixed(1)}s
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              void persistSpec({
                ...spec,
                safeZones: { ...spec.safeZones, showGuides: !spec.safeZones.showGuides },
              })
            }
          >
            {spec.safeZones.showGuides ? 'Ocultar Safe Zones' : 'Ver Safe Zones'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={exportState.status === 'running'}
            onClick={() => void handleExportMp4(false)}
          >
            {gateEval.canRenderFinal ? <Unlock size={15} /> : <Lock size={15} />}
            {exportState.status === 'running'
              ? `Exportando ${exportState.percent}%`
              : gateEval.canRenderFinal
                ? 'Exportar MP4 HD'
                : `Bloqueado (${gateEval.gateProgress.completed}/5)`}
          </button>
        </div>
      </header>

      {/* Stage 3 Pre-Production Pipeline Bar */}
      <div className="preprod-bar">
        <div className="preprod-steps">
          <span className={`gate-chip ${syncedPreprod.gate.visualScriptApproved ? 'ok' : ''}`}>
            <CheckCircle2 size={12} /> 1. Guion Visual
          </span>
          <span className={`gate-chip ${syncedPreprod.gate.charactersApproved ? 'ok' : ''}`}>
            <CheckCircle2 size={12} /> 2. Personajes
          </span>
          <span className={`gate-chip ${syncedPreprod.gate.environmentsApproved ? 'ok' : ''}`}>
            <CheckCircle2 size={12} /> 3. Escenarios
          </span>
          <span className={`gate-chip ${syncedPreprod.gate.storyboardApproved ? 'ok' : ''}`}>
            <CheckCircle2 size={12} /> 4. Storyboard Gráfico
          </span>
          <span className={`gate-chip ${syncedPreprod.gate.animaticApproved ? 'ok' : ''}`}>
            <CheckCircle2 size={12} /> 5. Animatic
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="pill">
            Continuidad: {gateEval.audit.score}/100 ({gateEval.audit.summary.errors} err)
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setActiveTab('preprod')}
          >
            <Compass size={13} /> Abrir Preproducción
          </button>
        </div>
      </div>

      <main className="workspace-grid">
        {/* LEFT PANEL: Creative Brief & Project Configuration */}
        <section className="panel">
          <h2 className="panel-title">
            <Sparkles size={16} color="#38bdf8" /> 1. Brief y Configuración
          </h2>

          <form onSubmit={handleGenerateStoryboard} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label htmlFor="topic-input">Tema del video</label>
              <textarea
                id="topic-input"
                className="textarea"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Ej. 3 claves de luz y composición para fotos profesionales"
              />
            </div>

            <div className="field">
              <label htmlFor="objective-input">Objetivo</label>
              <input
                id="objective-input"
                className="input"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="audience-input">Público objetivo</label>
              <input
                id="audience-input"
                className="input"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Duración objetivo (segundos)</label>
              <div className="duration-grid">
                {SUPPORTED_TARGET_DURATIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    className={`chip-btn ${durationSec === sec ? 'active' : ''}`}
                    onClick={() => setDurationSec(sec)}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="two-col">
              <div className="field">
                <label htmlFor="format-select">Formato</label>
                <select
                  id="format-select"
                  className="select"
                  value={publishFormat}
                  onChange={(e) => setPublishFormat(e.target.value as PublishFormat)}
                >
                  <option value="instagram-reels">Instagram Reels</option>
                  <option value="tiktok">TikTok</option>
                  <option value="youtube-shorts">YouTube Shorts</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="tone-select">Tono narrativo</label>
                <select
                  id="tone-select"
                  className="select"
                  value={tone}
                  onChange={(e) => setTone(e.target.value as NarrativeTone)}
                >
                  <option value="educativo">Educativo</option>
                  <option value="dinamico">Dinámico</option>
                  <option value="inspirador">Inspirador</option>
                  <option value="documental">Documental</option>
                  <option value="comercial">Comercial</option>
                  <option value="tecnico">Técnico</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label>Plantilla visual (5 estilos profesionales)</label>
              <div className="style-list">
                {VISUAL_STYLE_LIST.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`style-card ${visualStyle === st.id ? 'active' : ''}`}
                    onClick={() => void handleStyleSwitch(st.id)}
                  >
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 13 }}>
                        {st.code}. {st.name}
                      </div>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>{st.tagline}</div>
                    </div>
                    <div className="swatches">
                      {st.swatches.map((hex) => (
                        <span key={hex} className="swatch" style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={busyPlan}>
              <Sparkles size={15} />
              {busyPlan ? 'Generando...' : 'Generar Guion y Storyboard ($0)'}
            </button>
          </form>

          {/* Local Audio & Volume Controls */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 className="panel-title">
              <Volume2 size={15} color="#f59e0b" /> Audio Local (WAV / MP3)
            </h3>
            <div className="two-col">
              <label className="btn btn-secondary" style={{ fontSize: 12 }}>
                <Upload size={13} /> Narración
                <input
                  type="file"
                  accept=".wav,.mp3"
                  style={{ display: 'none' }}
                  onChange={(e) => void handleAudioUpload('narration', e.target.files?.[0] ?? null)}
                />
              </label>
              <label className="btn btn-secondary" style={{ fontSize: 12 }}>
                <Upload size={13} /> Música
                <input
                  type="file"
                  accept=".wav,.mp3"
                  style={{ display: 'none' }}
                  onChange={(e) => void handleAudioUpload('music', e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
            <div className="field">
              <label>Volumen Música ({Math.round(spec.audio.musicVolume * 100)}%)</label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={spec.audio.musicVolume}
                onChange={(e) =>
                  void persistSpec({
                    ...spec,
                    audio: { ...spec.audio, musicVolume: Number(e.target.value) },
                  })
                }
              />
            </div>
            <div className="notice-box">
              En modo local ($0) los gráficos son vectoriales/locales y la voz usa archivos WAV/MP3 importados o pista silenciosa. Gemini, Imagen y Google Cloud TTS están desactivados hasta tu autorización.
            </div>
          </div>
        </section>

        {/* CENTER PANEL: Stage 3 Pre-Production, Storyboard, Full Script, Scene Editor, Asset Registry */}
        <section className="panel">
          <div className="tabs">
            <button
              type="button"
              className={`tab ${activeTab === 'preprod' ? 'active' : ''}`}
              onClick={() => setActiveTab('preprod')}
            >
              <Compass size={14} /> Preproducción ({gateEval.gateProgress.completed}/5)
            </button>
            <button
              type="button"
              className={`tab ${activeTab === 'storyboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('storyboard')}
            >
              <Clapperboard size={14} /> Escenas ({timeline.spec.scenes.length})
            </button>
            <button
              type="button"
              className={`tab ${activeTab === 'editor' ? 'active' : ''}`}
              onClick={() => setActiveTab('editor')}
            >
              <Sliders size={14} /> Editar Escena
            </button>
            <button
              type="button"
              className={`tab ${activeTab === 'script' ? 'active' : ''}`}
              onClick={() => setActiveTab('script')}
            >
              <FileText size={14} /> Guion Completo
            </button>
            <button
              type="button"
              className={`tab ${activeTab === 'assets' ? 'active' : ''}`}
              onClick={() => setActiveTab('assets')}
            >
              <Layers size={14} /> Recursos
            </button>
            <button
              type="button"
              className={`tab ${activeTab === 'automation' ? 'active' : ''}`}
              onClick={() => setActiveTab('automation')}
            >
              <CalendarClock size={14} /> Automatización IG
            </button>
            <button
              type="button"
              className={`tab ${activeTab === 'intelligence' ? 'active' : ''}`}
              onClick={() => setActiveTab('intelligence')}
            >
              <BarChart3 size={14} /> Analítica IG
            </button>
            <button
              type="button"
              className={`tab ${activeTab === 'youtube' ? 'active' : ''}`}
              onClick={() => setActiveTab('youtube')}
            >
              <PlaySquare size={14} /> YouTube Shorts
            </button>
          </div>

          <div style={{ fontSize: 12, color: '#94a3b8' }}>{statusNote}</div>

          {activeTab === 'automation' ? (
            <AutomationDashboard
              onOpenProjectSlug={(slug) => void handleOpenProjectSlug(slug)}
            />
          ) : null}

          {activeTab === 'intelligence' ? <IntelligenceDashboard /> : null}

          {activeTab === 'youtube' ? <YouTubeDashboard /> : null}

          {activeTab === 'preprod' ? (
            <PreProductionWorkspace
              spec={timeline.spec}
              preprod={syncedPreprod}
              gateEval={gateEval}
              selectedSceneId={selectedScene?.id ?? ''}
              animaticState={animaticState}
              onSelectScene={handleSelectScene}
              onUpdatePreprod={(next) => void persistPreprod(next)}
              onApproveAll={() => void handleApproveAll()}
              onRunAnimatic={() => void handleRunAnimatic()}
              onUploadReference={handleUploadReference}
            />
          ) : null}

          {activeTab === 'storyboard' ? (
            <div className="storyboard-list">
              {timeline.spec.scenes.map((scene, idx) => (
                <div
                  key={scene.id}
                  className={`scene-card ${scene.id === selectedScene?.id ? 'selected' : ''}`}
                  onClick={() => handleSelectScene(scene.id)}
                >
                  <div className="scene-card-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="badge-mini">#{String(idx + 1).padStart(2, '0')}</span>
                      <span className="badge-mini">{scene.template}</span>
                      <span className="badge-mini">{scene.durationSec.toFixed(1)}s</span>
                      <span className="badge-mini">cam: {scene.camera.preset}</span>
                    </div>
                    <div className="scene-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn-icon"
                        title="Subir escena"
                        disabled={idx === 0}
                        onClick={() => void persistSpec(reorderScenes(spec, idx, idx - 1))}
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        title="Bajar escena"
                        disabled={idx === timeline.spec.scenes.length - 1}
                        onClick={() => void persistSpec(reorderScenes(spec, idx, idx + 1))}
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        title="Duplicar escena"
                        onClick={() => void persistSpec(duplicateScene(spec, scene.id))}
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon danger"
                        title="Eliminar escena"
                        disabled={timeline.spec.scenes.length <= 1}
                        onClick={() => {
                          const next = deleteScene(spec, scene.id);
                          void persistSpec(next);
                          if (selectedSceneId === scene.id) {
                            setSelectedSceneId(next.scenes[0]?.id ?? '');
                          }
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div style={{ fontWeight: 800, fontSize: 15 }}>{scene.headline}</div>
                  <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.4 }}>
                    <strong>Narración:</strong> {scene.narration.text}
                  </div>
                  {scene.visualDescription ? (
                    <div style={{ fontSize: 11, color: '#94a3b8' }}>
                      <strong>Visual:</strong> {scene.visualDescription}
                    </div>
                  ) : null}
                  <div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '6px 10px', fontSize: 12 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectScene(scene.id);
                        setActiveTab('editor');
                      }}
                    >
                      <Sliders size={12} /> Editar textos y animaciones
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === 'editor' && selectedScene ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 14 }}>
                  Editando Escena #{selectedScene.order} ({selectedScene.id})
                </strong>
                <span className="badge-mini">{selectedScene.durationFrames} frames</span>
              </div>

              <div className="field">
                <label>Titular en pantalla</label>
                <input
                  className="input"
                  value={selectedScene.headline}
                  onChange={(e) =>
                    void persistSpec(
                      updateScene(spec, selectedScene.id, { headline: e.target.value }),
                    )
                  }
                />
              </div>

              <div className="field">
                <label>Subtítulo / texto de apoyo</label>
                <input
                  className="input"
                  value={selectedScene.subheadline ?? ''}
                  onChange={(e) =>
                    void persistSpec(
                      updateScene(spec, selectedScene.id, { subheadline: e.target.value }),
                    )
                  }
                />
              </div>

              <div className="field">
                <label>Narración de escena (actualiza subtítulos sincronizados en vivo)</label>
                <textarea
                  className="textarea"
                  value={selectedScene.narration.text}
                  onChange={(e) =>
                    void persistSpec(
                      updateScene(spec, selectedScene.id, { narrationText: e.target.value }),
                    )
                  }
                />
              </div>

              <div className="field">
                <label>Descripción visual de la escena</label>
                <textarea
                  className="textarea"
                  value={selectedScene.visualDescription}
                  onChange={(e) =>
                    void persistSpec(
                      updateScene(spec, selectedScene.id, { visualDescription: e.target.value }),
                    )
                  }
                />
              </div>

              <div className="two-col">
                <div className="field">
                  <label>Plantilla de escena</label>
                  <select
                    className="select"
                    value={selectedScene.template}
                    onChange={(e) =>
                      void persistSpec(
                        updateScene(spec, selectedScene.id, {
                          template: e.target.value as SceneTemplate,
                        }),
                      )
                    }
                  >
                    <option value="hook">Hook (Apertura)</option>
                    <option value="explainer">Explainer (Mentor + Datos)</option>
                    <option value="steps_list">Steps List (Pasos)</option>
                    <option value="comparison">Comparison (Antes/Después)</option>
                    <option value="image_spotlight">Image Spotlight (Visor)</option>
                    <option value="cta_outro">CTA Outro (Cierre)</option>
                  </select>
                </div>

                <div className="field">
                  <label>Duración (segundos)</label>
                  <input
                    type="number"
                    min={2}
                    max={25}
                    step={0.5}
                    className="input"
                    value={selectedScene.durationSec}
                    onChange={(e) =>
                      void persistSpec(
                        updateScene(spec, selectedScene.id, {
                          durationSec: Math.max(2, Number(e.target.value)),
                        }),
                      )
                    }
                  />
                </div>
              </div>

              <div className="two-col">
                <div className="field">
                  <label>Movimiento de Cámara (CameraRig)</label>
                  <select
                    className="select"
                    value={selectedScene.camera.preset}
                    onChange={(e) =>
                      void persistSpec(
                        updateScene(spec, selectedScene.id, {
                          camera: { preset: e.target.value as CameraPreset },
                        }),
                      )
                    }
                  >
                    <option value="zoomIn">Zoom In</option>
                    <option value="zoomOut">Zoom Out</option>
                    <option value="panLeft">Paneo Izquierda</option>
                    <option value="panRight">Paneo Derecha</option>
                    <option value="panUp">Paneo Vertical Arriba</option>
                    <option value="panDown">Paneo Vertical Abajo</option>
                    <option value="kenBurns">Ken Burns</option>
                    <option value="focusPoint">Enfoque por Punto</option>
                    <option value="microShake">Impacto Micro-Shake</option>
                    <option value="static">Estática</option>
                  </select>
                </div>

                <div className="field">
                  <label>Transición de salida</label>
                  <select
                    className="select"
                    value={selectedScene.transitionOut.type}
                    onChange={(e) =>
                      void persistSpec(
                        updateScene(spec, selectedScene.id, {
                          transitionOut: { type: e.target.value as TransitionType },
                        }),
                      )
                    }
                  >
                    <option value="slide">Slide</option>
                    <option value="wipe">Wipe</option>
                    <option value="fade">Fade</option>
                    <option value="flip">Flip 3D</option>
                    <option value="clockWipe">Clock Wipe</option>
                    <option value="none">Sin transición</option>
                  </select>
                </div>
              </div>

              <div className="two-col">
                <div className="field">
                  <label>Animación de entrada</label>
                  <select
                    className="select"
                    value={selectedScene.animations.entrance}
                    onChange={(e) =>
                      void persistSpec(
                        updateScene(spec, selectedScene.id, {
                          animations: { entrance: e.target.value as SceneEntrance },
                        }),
                      )
                    }
                  >
                    <option value="maskSweep">Máscara Barrido</option>
                    <option value="kineticPop">Kinetic Pop</option>
                    <option value="parallaxRise">Parallax Rise</option>
                    <option value="irisReveal">Máscara Iris</option>
                    <option value="cinematicFade">Fade Cinematográfico</option>
                  </select>
                </div>

                <div className="field">
                  <label>Animación de salida</label>
                  <select
                    className="select"
                    value={selectedScene.animations.exit}
                    onChange={(e) =>
                      void persistSpec(
                        updateScene(spec, selectedScene.id, {
                          animations: { exit: e.target.value as SceneExit },
                        }),
                      )
                    }
                  >
                    <option value="fadeOut">Fade Out</option>
                    <option value="slideLeftOut">Slide Out</option>
                    <option value="zoomOutFade">Zoom Out</option>
                    <option value="maskClose">Cierre de Máscara</option>
                    <option value="none">Ninguna</option>
                  </select>
                </div>
              </div>

              {selectedScene.character ? (
                <div className="field">
                  <label>Expresión del personaje ({selectedScene.character.characterId})</label>
                  <select
                    className="select"
                    value={selectedScene.character.expression}
                    onChange={(e) =>
                      void persistSpec(
                        updateScene(spec, selectedScene.id, {
                          character: {
                            ...selectedScene.character!,
                            expression: e.target.value as CharacterExpression,
                          },
                        }),
                      )
                    }
                  >
                    <option value="explaining">Explicando</option>
                    <option value="happy">Sonriente</option>
                    <option value="excited">Entusiasmado</option>
                    <option value="thinking">Analizando</option>
                    <option value="neutral">Neutral</option>
                  </select>
                </div>
              ) : null}
            </div>
          ) : null}

          {activeTab === 'script' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="scene-card">
                <div style={{ fontSize: 12, color: '#38bdf8', fontWeight: 700 }}>TÍTULO</div>
                <div style={{ fontSize: 17, fontWeight: 800 }}>{timeline.spec.meta.title}</div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>
                  Objetivo: {timeline.spec.meta.objective} · Público: {timeline.spec.meta.audience}
                </div>
              </div>
              {timeline.spec.scenes.map((sc) => (
                <div key={sc.id} className="scene-card">
                  <div className="scene-card-head">
                    <strong>
                      Escena {sc.order} — {sc.headline}
                    </strong>
                    <span className="badge-mini">{sc.durationSec.toFixed(1)}s</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#e2e8f0' }}>
                    {sc.narration.text}
                  </p>
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === 'assets' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="notice-box">
                Generación de imágenes por IA: <strong>DESACTIVADA</strong> (modo local gratuito). Todos los personajes, diagramas y fondos se construyen mediante recursos vectoriales y archivos locales reutilizables por identificador.
              </div>
              <div className="scene-card">
                <strong>Personajes registrados ({spec.characters.length})</strong>
                {spec.characters.map((ch) => (
                  <div key={ch.id} style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.45 }}>
                    <span className="badge-mini">{ch.id}</span> <strong>{ch.name}</strong> — {ch.role}
                  </div>
                ))}
              </div>
              <div className="scene-card">
                <strong>Objetos y recursos gráficos ({spec.assetRegistry.objects.length + spec.assetRegistry.graphics.length})</strong>
                {spec.assetRegistry.objects.map((obj) => (
                  <div key={obj.id} style={{ fontSize: 12, color: '#cbd5e1' }}>
                    <span className="badge-mini">{obj.id}</span> {obj.name} — {obj.description}
                  </div>
                ))}
                {spec.assetRegistry.graphics.map((gfx) => (
                  <div key={gfx.id} style={{ fontSize: 12, color: '#cbd5e1' }}>
                    <span className="badge-mini">{gfx.id}</span> {gfx.name} — {gfx.description}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* RIGHT PANEL: Live 9:16 Remotion Player (Animatic / Production) & MP4 Export */}
        <aside className="panel preview-panel">
          <h2 className="panel-title">
            <Film size={16} color="#f59e0b" /> Vista Previa 9:16 en Vivo
          </h2>

          <div className="preview-mode-switch">
            <button
              type="button"
              className={`chip-btn ${previewMode === 'animatic' ? 'active' : ''}`}
              onClick={() => setPreviewMode('animatic')}
            >
              Modo Animatic (15 FPS)
            </button>
            <button
              type="button"
              className={`chip-btn ${previewMode === 'production' ? 'active' : ''}`}
              onClick={() => setPreviewMode('production')}
            >
              Modo Producción (30 FPS)
            </button>
          </div>

          <div className="phone-frame">
            {previewMode === 'animatic' ? (
              <Player
                ref={playerRef}
                component={AnimaticReel}
                inputProps={{
                  spec: timeline.spec,
                  preprod: syncedPreprod,
                  brand: brandConfig,
                  showDirectorGuides: true,
                }}
                durationInFrames={animaticTimeline.totalDurationFrames}
                fps={15}
                compositionWidth={540}
                compositionHeight={960}
                style={{ width: '100%', aspectRatio: '9 / 16', borderRadius: 18 }}
                controls
                loop
              />
            ) : (
              <Player
                ref={playerRef}
                component={StoryboardReel}
                inputProps={{
                  spec: timeline.spec,
                  brand: brandConfig,
                  preprod: syncedPreprod,
                }}
                durationInFrames={timeline.totalDurationFrames}
                fps={timeline.fps}
                compositionWidth={1080}
                compositionHeight={1920}
                style={{ width: '100%', aspectRatio: '9 / 16', borderRadius: 18 }}
                controls
                loop
              />
            )}
          </div>

          <div className="export-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>Exportación MP4 (9:16)</strong>
              <span className="badge-mini">1080×1920 · yuv420p</span>
            </div>
            <div style={{ color: '#cbd5e1' }}>{exportState.message}</div>
            {exportState.status === 'running' ? (
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${exportState.percent}%` }} />
              </div>
            ) : null}
            {exportState.mp4Url ? (
              <a
                href={exportState.mp4Url}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary"
                style={{ textDecoration: 'none' }}
              >
                <Download size={14} /> Abrir / Descargar MP4
              </a>
            ) : null}
            <div style={{ fontSize: 11, color: '#94a3b8' }}>
              Preproducción: <strong>{gateEval.gateProgress.completed}/5 compuertas</strong> · Score continuidad:{' '}
              <strong>{gateEval.audit.score}/100</strong>. Formatos preparados a futuro: 16:9 y 1:1.
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
};

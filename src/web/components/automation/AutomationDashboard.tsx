import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Film,
  Play,
  RefreshCw,
  Save,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  type ContentCategory,
  type EditorialConfig,
  type EditorialQueueFile,
  type InstagramInsightsSnapshot,
  type PublicationHistoryFile,
  type ScheduledPostItem,
} from '../../../automation/schema/automation.schema';

const DAY_NAMES_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;

const CATEGORY_COLORS: Record<ContentCategory, string> = {
  camaras: '#38BDF8',
  'fotografia-escolar': '#F59E0B',
  retoque: '#A855F7',
  cultura: '#10B981',
  consejos: '#FB7185',
};

interface InsightRow extends InstagramInsightsSnapshot {
  mediaId: string;
}

interface SavedProjectOption {
  slug: string;
  title: string;
  hasMp4: boolean;
}

interface AutomationStatePayload {
  config: EditorialConfig;
  queue: EditorialQueueFile;
  history: PublicationHistoryFile;
  topicCount: number;
  liveCredentialsConfigured: boolean;
  projects: SavedProjectOption[];
}

interface AutomationDashboardProps {
  onOpenProjectSlug?: (slug: string) => void;
}

const STATUS_LABEL: Record<ScheduledPostItem['status'], string> = {
  draft: 'Borrador',
  ready: 'Listo (sin MP4)',
  scheduled: 'Programado',
  publishing: 'Publicando...',
  published: 'Publicado (Simulado/Live)',
  failed: 'Error',
  cancelled: 'Cancelado',
};

export const AutomationDashboard: React.FC<AutomationDashboardProps> = ({
  onOpenProjectSlug,
}) => {
  const [state, setState] = useState<AutomationStatePayload | null>(null);
  const [insights, setInsights] = useState<InsightRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>(
    'Panel de Automatización Etapa 4 en Modo Pruebas (DRY-RUN). Ningún video se publicará en tu cuenta real de Instagram.',
  );
  const [copyDrafts, setCopyDrafts] = useState<Record<string, string>>({});
  const [swapSlugs, setSwapSlugs] = useState<Record<string, string>>({});
  const [slotsDraft, setSlotsDraft] = useState<EditorialConfig['slots']>([]);
  const [noRepeatWeeks, setNoRepeatWeeks] = useState<number>(6);
  const [subTab, setSubTab] = useState<'calendar' | 'history' | 'insights' | 'config'>('calendar');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [stRes, insRes] = await Promise.all([
        fetch('/api/automation/state'),
        fetch('/api/automation/insights'),
      ]);
      const stData = (await stRes.json()) as AutomationStatePayload;
      if (stRes.ok) {
        setState(stData);
        setSlotsDraft(stData.config.slots);
        setNoRepeatWeeks(stData.config.noRepeatWeeks);
        const drafts: Record<string, string> = {};
        const swaps: Record<string, string> = {};
        for (const item of stData.queue.items) {
          drafts[item.id] = item.copy.fullCaption;
          swaps[item.id] = item.projectSlug;
        }
        setCopyDrafts(drafts);
        setSwapSlugs(swaps);
      }
      if (insRes.ok) {
        const insData = (await insRes.json()) as { snapshots?: InsightRow[] };
        setInsights(insData.snapshots ?? []);
      }
    } catch (err) {
      setNotice(
        err instanceof Error
          ? `No se pudo conectar con la API local: ${err.message}`
          : 'No se pudo cargar el estado de automatización.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  async function handleSaveConfig(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusyAction('config');
    try {
      const res = await fetch('/api/automation/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slots: slotsDraft,
          noRepeatWeeks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando configuración.');
      setNotice('Calendario editorial (hora República Dominicana UTC-4) guardado.');
      await fetchAll();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error guardando configuración.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleGenerateWeekly(renderVideos: boolean): Promise<void> {
    setBusyAction(renderVideos ? 'weekly-render' : 'weekly-plan');
    setNotice(
      renderVideos
        ? 'Generando lote semanal con render 1080×1920 (puede tomar varios minutos en CPU)...'
        : 'Generando lote semanal de 3 guiones, storyboards y copys de Instagram ($0)...',
    );
    try {
      const res = await fetch('/api/automation/run-weekly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ renderVideos }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error generando lote semanal.');
      setNotice(
        `Lote semanal ${data.weekId}: ${data.createdItems?.length ?? 0} publicaciones creadas (${data.skippedDuplicates ?? 0} duplicados omitidos).`,
      );
      await fetchAll();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error ejecutando lote semanal.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSimulatePublish(): Promise<void> {
    setBusyAction('publish-dry-run');
    setNotice('Ejecutando simulación DRY-RUN (validación ffprobe + flujo Meta sin llamadas externas)...');
    try {
      const res = await fetch('/api/automation/publish-dry-run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ includeFutureInDryRun: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error en simulación dry-run.');
      setNotice(
        `Simulación completada: ${data.processed?.length ?? 0} procesados · ${data.skippedAlreadyPublished ?? 0} omitidos por anti-duplicados.`,
      );
      await fetchAll();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error ejecutando simulación.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveCopy(postId: string): Promise<void> {
    setBusyAction(`copy-${postId}`);
    try {
      const res = await fetch(`/api/automation/posts/${encodeURIComponent(postId)}/copy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullCaption: copyDrafts[postId] ?? '' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error actualizando copy.');
      setNotice(`Copy actualizado para ${postId} (${data.item?.copy?.characterCount ?? 0}/2200 caracteres).`);
      await fetchAll();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error guardando copy.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSwapVideo(postId: string): Promise<void> {
    const newSlug = swapSlugs[postId];
    if (!newSlug) return;
    setBusyAction(`swap-${postId}`);
    try {
      const res = await fetch(`/api/automation/posts/${encodeURIComponent(postId)}/video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectSlug: newSlug }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cambiando video.');
      setNotice(`Video de ${postId} actualizado al proyecto "${newSlug}".`);
      await fetchAll();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error reemplazando video.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCancelPost(postId: string): Promise<void> {
    setBusyAction(`cancel-${postId}`);
    try {
      const res = await fetch(`/api/automation/posts/${encodeURIComponent(postId)}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Cancelada manualmente desde Panel de Control' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cancelando publicación.');
      setNotice(`Publicación ${postId} cancelada correctamente.`);
      await fetchAll();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Error cancelando publicación.');
    } finally {
      setBusyAction(null);
    }
  }

  const queueItems = state?.queue.items ?? [];
  const historyEntries = state?.history.entries ?? [];
  const pendingCount = queueItems.filter((i) => i.status === 'scheduled' || i.status === 'ready').length;
  const errorCount =
    queueItems.filter((i) => i.status === 'failed').length +
    historyEntries.filter((h) => h.status === 'failed').length;

  return (
    <div className="auto-wrap">
      {/* Safety lock banner */}
      <div className="auto-lock-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ShieldAlert size={18} color="#f59e0b" />
          <div>
            <div style={{ fontWeight: 800, fontSize: 13, color: '#fde68a' }}>
              MODO PRUEBAS (DRY-RUN) · PUBLICACIÓN REAL DESACTIVADA
            </div>
            <div style={{ fontSize: 11.5, color: '#cbd5e1' }}>
              Zona horaria: <strong>America/Santo_Domingo (UTC-4)</strong> · Cuenta objetivo:{' '}
              <strong>{state?.config.igHandle ?? '@fotoaprendizaje'}</strong> · Banco verificado:{' '}
              <strong>{state?.topicCount ?? 15} temas (5 categorías A–E)</strong> · Costo APIs:{' '}
              <strong>US$0.00</strong>
            </div>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ padding: '6px 10px', fontSize: 12 }}
          onClick={() => void fetchAll()}
          disabled={loading}
        >
          <RefreshCw size={13} /> Actualizar
        </button>
      </div>

      {/* KPI Strip */}
      <div className="auto-kpi-grid">
        <div className="auto-kpi">
          <span className="auto-kpi-label">Pendientes / Programados</span>
          <strong className="auto-kpi-val">{pendingCount}</strong>
        </div>
        <div className="auto-kpi">
          <span className="auto-kpi-label">Historial (Dry-Run / Live)</span>
          <strong className="auto-kpi-val">{historyEntries.length}</strong>
        </div>
        <div className="auto-kpi">
          <span className="auto-kpi-label">Errores detectados</span>
          <strong className="auto-kpi-val" style={{ color: errorCount > 0 ? '#f87171' : '#34d399' }}>
            {errorCount}
          </strong>
        </div>
        <div className="auto-kpi">
          <span className="auto-kpi-label">Conexión Meta Live</span>
          <strong className="auto-kpi-val" style={{ fontSize: 13, color: '#fbbf24' }}>
            {state?.liveCredentialsConfigured ? 'Lista (Bloqueada)' : 'No conectada'}
          </strong>
        </div>
      </div>

      {/* Quick Actions */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busyAction !== null}
          onClick={() => void handleGenerateWeekly(false)}
        >
          <Sparkles size={14} />
          {busyAction === 'weekly-plan' ? 'Generando lote...' : 'Generar 3 Temas + Copys (Plan $0)'}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busyAction !== null}
          onClick={() => void handleSimulatePublish()}
        >
          <Play size={14} />
          {busyAction === 'publish-dry-run' ? 'Simulando...' : 'Simular Publicación (Dry-Run)'}
        </button>
      </div>

      <div style={{ fontSize: 12, color: '#94a3b8' }}>{notice}</div>

      {/* Sub-navigation */}
      <div className="preprod-subtabs">
        <button
          type="button"
          className={`chip-btn ${subTab === 'calendar' ? 'active' : ''}`}
          onClick={() => setSubTab('calendar')}
        >
          <Calendar size={12} /> Calendario y Cola ({queueItems.length})
        </button>
        <button
          type="button"
          className={`chip-btn ${subTab === 'history' ? 'active' : ''}`}
          onClick={() => setSubTab('history')}
        >
          <CheckCircle2 size={12} /> Historial y Errores ({historyEntries.length})
        </button>
        <button
          type="button"
          className={`chip-btn ${subTab === 'insights' ? 'active' : ''}`}
          onClick={() => setSubTab('insights')}
        >
          <BarChart3 size={12} /> Estadísticas IG ({insights.length})
        </button>
        <button
          type="button"
          className={`chip-btn ${subTab === 'config' ? 'active' : ''}`}
          onClick={() => setSubTab('config')}
        >
          <Clock size={12} /> Horarios RD (UTC-4)
        </button>
      </div>

      {/* SUBTAB 1: CALENDAR & QUEUE */}
      {subTab === 'calendar' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {queueItems.length === 0 ? (
            <div className="scene-card" style={{ color: '#94a3b8', fontSize: 13 }}>
              Aún no hay publicaciones programadas. Pulsa{' '}
              <strong>«Generar 3 Temas + Copys (Plan $0)»</strong> o ejecuta{' '}
              <code>pnpm motion:weekly --render --dry-run</code>.
            </div>
          ) : (
            queueItems.map((item) => {
              const cat = CATEGORY_LABELS[item.category];
              const catColor = CATEGORY_COLORS[item.category];
              const captionText = copyDrafts[item.id] ?? item.copy.fullCaption;
              const isPublished = item.status === 'published';
              const isCancelled = item.status === 'cancelled';

              return (
                <div key={item.id} className="auto-post-card">
                  <div className="scene-card-head">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                      <span
                        className="badge-mini"
                        style={{
                          background: `${catColor}22`,
                          color: catColor,
                          border: `1px solid ${catColor}55`,
                        }}
                      >
                        Cat {cat.code} · {cat.name}
                      </span>
                      <span className={`auto-status-pill ${item.status}`}>
                        {STATUS_LABEL[item.status]}
                      </span>
                      <span className="badge-mini">{item.weekId}</span>
                      <span className="badge-mini">{item.publishMode.toUpperCase()}</span>
                    </div>
                    <span style={{ fontSize: 11.5, color: '#cbd5e1', fontWeight: 600 }}>
                      <Clock size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                      {item.scheduledLocalLabel}
                    </span>
                  </div>

                  <div style={{ fontWeight: 800, fontSize: 14.5, color: '#f8fafc' }}>
                    {item.topicTitle}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 8,
                      fontSize: 11.5,
                      color: '#94a3b8',
                    }}
                  >
                    <span>Proyecto: <code>{item.projectSlug}</code></span>
                    <span>
                      QA Continuidad: <strong>{item.qualityCheck.continuityScore}/100</strong>
                    </span>
                    <span>
                      MP4 ffprobe:{' '}
                      <strong style={{ color: item.qualityCheck.ffprobeValid ? '#34d399' : '#fbbf24' }}>
                        {item.qualityCheck.ffprobeValid
                          ? `OK (${item.qualityCheck.width}×${item.qualityCheck.height} · ${item.qualityCheck.durationSec}s · ${item.qualityCheck.fileSizeMb} MB)`
                          : 'Pendiente de render'}
                      </strong>
                    </span>
                  </div>

                  {item.lastError ? (
                    <div className="audit-issue warning" style={{ fontSize: 11.5 }}>
                      <AlertTriangle size={13} /> {item.lastError}
                    </div>
                  ) : null}

                  {/* Editable Instagram Copy */}
                  <div className="field">
                    <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Copy para Instagram Reels</span>
                      <span>{captionText.length} / 2200 caracteres</span>
                    </label>
                    <textarea
                      className="textarea"
                      style={{ minHeight: 112, fontSize: 12 }}
                      disabled={isPublished}
                      value={captionText}
                      onChange={(e) =>
                        setCopyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                    />
                  </div>

                  {/* Controls: Save copy, Swap video, Preview, Cancel */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 8,
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '6px 10px', fontSize: 11.5 }}
                        disabled={isPublished || busyAction !== null}
                        onClick={() => void handleSaveCopy(item.id)}
                      >
                        <Save size={12} /> Guardar Copy
                      </button>

                      {state?.projects && state.projects.length > 0 && !isPublished ? (
                        <>
                          <select
                            className="select"
                            style={{ width: 'auto', padding: '5px 8px', fontSize: 11.5 }}
                            value={swapSlugs[item.id] ?? item.projectSlug}
                            onChange={(e) =>
                              setSwapSlugs((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                          >
                            {state.projects.map((p) => (
                              <option key={p.slug} value={p.slug}>
                                {p.slug} {p.hasMp4 ? '(MP4)' : '(sin MP4)'}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '6px 10px', fontSize: 11.5 }}
                            disabled={busyAction !== null}
                            onClick={() => void handleSwapVideo(item.id)}
                          >
                            <Film size={12} /> Cambiar Video
                          </button>
                        </>
                      ) : null}

                      {onOpenProjectSlug ? (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '6px 10px', fontSize: 11.5 }}
                          onClick={() => onOpenProjectSlug(item.projectSlug)}
                        >
                          Abrir en Estudio
                        </button>
                      ) : null}
                    </div>

                    <div style={{ display: 'flex', gap: 6 }}>
                      {item.mp4Path ? (
                        <a
                          href={`/api/projects/${item.projectSlug}/video`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary"
                          style={{ padding: '6px 10px', fontSize: 11.5, textDecoration: 'none' }}
                        >
                          Ver MP4
                        </a>
                      ) : null}
                      {!isPublished && !isCancelled ? (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{
                            padding: '6px 10px',
                            fontSize: 11.5,
                            color: '#fca5a5',
                            borderColor: 'rgba(248,113,113,0.45)',
                          }}
                          disabled={busyAction !== null}
                          onClick={() => void handleCancelPost(item.id)}
                        >
                          <XCircle size={12} /> Cancelar
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {/* SUBTAB 2: HISTORY & ERRORS */}
      {subTab === 'history' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {historyEntries.length === 0 ? (
            <div className="scene-card" style={{ color: '#94a3b8', fontSize: 13 }}>
              Sin registros en el historial todavía. Ejecuta una simulación Dry-Run para registrar el flujo completo.
            </div>
          ) : (
            historyEntries.map((entry) => {
              const cat = CATEGORY_LABELS[entry.category];
              return (
                <div key={entry.id} className="scene-card">
                  <div className="scene-card-head">
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span className="badge-mini">Cat {cat.code}</span>
                      <span className={`auto-status-pill ${entry.status === 'failed' ? 'failed' : 'published'}`}>
                        {entry.status}
                      </span>
                      <span className="badge-mini">{entry.publishMode.toUpperCase()}</span>
                    </div>
                    <span style={{ fontSize: 11, color: '#94a3b8' }}>
                      {new Date(entry.publishedAt).toLocaleString('es-DO')}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{entry.topicTitle}</div>
                  <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                    Idempotencia: <code>{entry.idempotencyKey}</code> · Media ID:{' '}
                    <code>{entry.mediaId ?? 'n/a'}</code>
                  </div>
                  {entry.permalink ? (
                    <div style={{ fontSize: 11.5, color: '#7dd3fc' }}>Enlace: {entry.permalink}</div>
                  ) : null}
                  {entry.error ? (
                    <div className="audit-issue error" style={{ fontSize: 11.5 }}>
                      {entry.error}
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {/* SUBTAB 3: INSTAGRAM INSIGHTS */}
      {subTab === 'insights' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>
            Métricas oficiales de Meta Graph API (<code>views, reach, likes, comments, shares, saved</code>).
            En Modo Pruebas se muestran en 0 sin consumir red ni APIs externas.
          </div>
          {insights.length === 0 ? (
            <div className="scene-card" style={{ color: '#94a3b8', fontSize: 13 }}>
              Aún no hay Reels publicados para consultar estadísticas.
            </div>
          ) : (
            insights.map((snap) => (
              <div key={snap.mediaId} className="scene-card">
                <div className="scene-card-head">
                  <strong>{snap.mediaId}</strong>
                  <span className="badge-mini">{snap.source.toUpperCase()}</span>
                </div>
                <div className="auto-kpi-grid">
                  <div className="auto-kpi">
                    <span className="auto-kpi-label">Views</span>
                    <strong>{snap.views}</strong>
                  </div>
                  <div className="auto-kpi">
                    <span className="auto-kpi-label">Reach</span>
                    <strong>{snap.reach}</strong>
                  </div>
                  <div className="auto-kpi">
                    <span className="auto-kpi-label">Likes</span>
                    <strong>{snap.likes}</strong>
                  </div>
                  <div className="auto-kpi">
                    <span className="auto-kpi-label">Guardados</span>
                    <strong>{snap.saved}</strong>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* SUBTAB 4: DOMINICAN REPUBLIC SCHEDULE CONFIG */}
      {subTab === 'config' ? (
        <form onSubmit={handleSaveConfig} className="scene-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontWeight: 800, fontSize: 13.5 }}>
            Configuración de Días y Horarios (República Dominicana · America/Santo_Domingo · UTC-4)
          </div>
          {slotsDraft.map((slot, idx) => (
            <div key={idx} className="two-col" style={{ alignItems: 'end' }}>
              <div className="field">
                <label>Publicación #{idx + 1} — Día</label>
                <select
                  className="select"
                  value={slot.dayOfWeek}
                  onChange={(e) => {
                    const next = [...slotsDraft];
                    next[idx] = { ...slot, dayOfWeek: Number(e.target.value) };
                    setSlotsDraft(next);
                  }}
                >
                  {DAY_NAMES_ES.map((name, dayNum) => (
                    <option key={dayNum} value={dayNum}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Hora local RD (HH:mm)</label>
                <input
                  type="time"
                  className="input"
                  value={slot.timeHHmm}
                  onChange={(e) => {
                    const next = [...slotsDraft];
                    next[idx] = { ...slot, timeHHmm: e.target.value };
                    setSlotsDraft(next);
                  }}
                />
              </div>
            </div>
          ))}

          <div className="field">
            <label>Semanas mínimas antes de repetir un tema ({noRepeatWeeks} semanas)</label>
            <input
              type="number"
              min={1}
              max={52}
              className="input"
              value={noRepeatWeeks}
              onChange={(e) => setNoRepeatWeeks(Math.max(1, Math.min(52, Number(e.target.value) || 6)))}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={busyAction !== null}>
            <Save size={14} /> Guardar Calendario Semanal
          </button>
        </form>
      ) : null}
    </div>
  );
};

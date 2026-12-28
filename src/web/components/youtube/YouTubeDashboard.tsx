import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Film,
  History,
  Lock,
  Play,
  Power,
  RefreshCw,
  ShieldCheck,
  Upload,
  PlaySquare,
} from 'lucide-react';
import '../intelligence/intelligence.css';

interface YouTubeConfigDto {
  channelHandle: string;
  adapterMode: 'mock' | 'youtube-api';
  defaultPrivacyStatus: 'private' | 'unlisted' | 'public';
  allowPublicPublishing: boolean;
  killSwitch: boolean;
  maxRetries: number;
  maxUploadsPerDay: number;
}

interface ReusableVideoDto {
  sourceType: string;
  projectSlug: string;
  category: string;
  topicTitle: string;
  mp4Path?: string;
  mp4ExistsOnDisk: boolean;
  fallbackVideoUrl?: string;
  instagramStatus?: string;
  instagramPublishedAt?: string;
}

interface YouTubeQueueItemDto {
  id: string;
  sourceProjectSlug: string;
  sourceCategory: string;
  sourceTitle: string;
  eligibility: {
    isEligibleShort: boolean;
    width: number;
    height: number;
    aspectRatio: string;
    durationSec: number;
    fileSizeMb: number;
    warnings: string[];
  };
  metadata: {
    title: string;
    description: string;
    tags: string[];
    hashtags: string[];
    categoryId: string;
  };
  privacyStatus: 'private' | 'unlisted' | 'public';
  scheduledPublishAt?: string;
  status: string;
  processingStatus: string;
  youtubeVideoId?: string;
  youtubeUrl?: string;
  attempts: number;
  lastError?: string;
  publishedAt?: string;
}

interface YouTubeHistoryDto {
  id: string;
  sourceProjectSlug: string;
  title: string;
  adapterMode: string;
  privacyStatus: string;
  isShort: boolean;
  status: string;
  processingStatus: string;
  youtubeVideoId?: string;
  youtubeUrl?: string;
  publishedAt: string;
  error?: string;
}

interface CrossPlatformRowDto {
  projectSlug: string;
  topicTitle: string;
  category: string;
  instagram: {
    published: boolean;
    permalink?: string;
    views: number | null;
    reach: number | null;
    likes: number | null;
    comments: number | null;
    saved: number | null;
    shares: number | null;
    engagementRateByReachPct: number | null;
  } | null;
  youtube: {
    published: boolean;
    youtubeVideoId?: string;
    youtubeUrl?: string;
    privacyStatus?: string;
    processingStatus?: string;
    views: number | null;
    likes: number | null;
    comments: number | null;
    subscribersGained: number | null;
    averageViewDurationSec: number | null;
    averageViewPercentage: number | null;
  } | null;
}

interface YouTubeOverviewPayload {
  config: YouTubeConfigDto;
  credentialsStatus: {
    clientIdConfigured: boolean;
    clientSecretConfigured: boolean;
    refreshTokenConfigured: boolean;
    readyForLiveOAuth: boolean;
  };
  summary: {
    reusableAvailable: number;
    queuedTotal: number;
    publishedCount: number;
    pendingCount: number;
    failedCount: number;
    totalViews: number;
    totalLikes: number;
    totalComments: number;
  };
  reusableVideos: ReusableVideoDto[];
  queue: YouTubeQueueItemDto[];
  history: YouTubeHistoryDto[];
  comparison: {
    rows: CrossPlatformRowDto[];
    methodologyNotes: string[];
  };
  audit: Array<{ ts: string; event: string; level: string; detail: Record<string, unknown> }>;
}

type YtSubTab = 'reusable' | 'queue' | 'comparison' | 'history';

const PRIVACY_LABELS: Record<'private' | 'unlisted' | 'public', string> = {
  private: 'Privado (Prueba segura)',
  unlisted: 'No listado (Revisión con enlace)',
  public: 'Público',
};

export const YouTubeDashboard: React.FC = () => {
  const [data, setData] = useState<YouTubeOverviewPayload | null>(null);
  const [subTab, setSubTab] = useState<YtSubTab>('reusable');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Inline editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editPrivacy, setEditPrivacy] = useState<'private' | 'unlisted' | 'public'>('private');
  const [editSchedule, setEditSchedule] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/youtube/overview');
      const json = (await res.json()) as YouTubeOverviewPayload & { error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando módulo YouTube.');
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const runAction = async (
    url: string,
    body: Record<string, unknown>,
    successText: string,
    after?: (json: Record<string, unknown>) => void,
  ) => {
    setBusy(true);
    setErrorMsg('');
    setNotice('');
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as Record<string, unknown> & {
        overview?: YouTubeOverviewPayload;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.overview) setData(json.overview);
      setNotice(successText);
      after?.(json);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error ejecutando operación en YouTube.');
    } finally {
      setBusy(false);
    }
  };

  const openEditor = (item: YouTubeQueueItemDto) => {
    setEditingId(item.id);
    setEditTitle(item.metadata.title);
    setEditDesc(item.metadata.description);
    setEditTags(item.metadata.tags.join(', '));
    setEditPrivacy(item.privacyStatus);
    setEditSchedule(item.scheduledPublishAt ?? '');
  };

  const handleSaveEdit = async (itemId: string) => {
    const tags = editTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    await runAction(
      `/api/youtube/queue/${itemId}/update`,
      {
        title: editTitle,
        description: editDesc,
        tags,
        privacyStatus: editPrivacy,
        scheduledPublishAt: editSchedule.trim() ? editSchedule.trim() : null,
      },
      'Metadatos y privacidad de YouTube guardados correctamente.',
      () => setEditingId(null),
    );
  };

  if (!data) {
    return (
      <div className="intel-root">
        <div className="intel-card">
          {errorMsg ? (
            <div className="intel-banner danger">
              <AlertTriangle size={15} />
              <span>{errorMsg}</span>
            </div>
          ) : (
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Cargando módulo YouTube Shorts (Etapa 6)...
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="intel-root">
      {/* Header */}
      <div className="intel-header">
        <div>
          <div className="intel-title">
            <PlaySquare size={18} color="#ef4444" /> DISTRIBUCIÓN AUTOMÁTICA EN YOUTUBE SHORTS
          </div>
          <div className="intel-subtitle">
            Reutiliza los MP4 de Etapa 4 sin re-renderizar · YouTube Data API v3 + OAuth 2.0 ·
            Etapas 4 y 5 intactas
          </div>
        </div>
        <div className="intel-actions">
          <span className={`intel-badge ${data.config.adapterMode === 'mock' ? 'mock' : 'live'}`}>
            {data.config.adapterMode === 'mock'
              ? 'Modo Simulado (US$0)'
              : 'YouTube Data API v3'}
          </span>
          <span className={`intel-badge ${data.config.allowPublicPublishing ? 'live' : 'paused'}`}>
            <Lock size={11} />{' '}
            {data.config.allowPublicPublishing
              ? 'Público habilitado'
              : 'Solo Privado / No listado'}
          </span>
          <span
            className={`intel-badge ${data.credentialsStatus.readyForLiveOAuth ? 'live' : 'mock'}`}
          >
            OAuth 2.0: {data.credentialsStatus.readyForLiveOAuth ? 'Listo' : 'Pendiente'}
          </span>
          <button
            type="button"
            className="intel-btn"
            disabled={busy || data.config.killSwitch}
            onClick={() =>
              void runAction(
                '/api/youtube/stats/sync',
                {},
                'Estadísticas y estado de procesamiento de YouTube actualizados.',
              )
            }
          >
            <RefreshCw size={13} /> Sincronizar estadísticas YT
          </button>
          <button
            type="button"
            className={`intel-btn ${data.config.killSwitch ? 'primary' : 'danger'}`}
            disabled={busy}
            onClick={() =>
              void runAction(
                '/api/youtube/config',
                { killSwitch: !data.config.killSwitch },
                data.config.killSwitch
                  ? 'Kill Switch de YouTube desactivado.'
                  : 'Kill Switch de YouTube ACTIVADO (Instagram Etapa 4 y 5 siguen operando normal).',
              )
            }
          >
            <Power size={13} /> {data.config.killSwitch ? 'Reanudar YT' : 'Detener YT'}
          </button>
        </div>
      </div>

      {notice ? (
        <div className="intel-banner info">
          <CheckCircle2 size={14} />
          <span>{notice}</span>
        </div>
      ) : null}

      {errorMsg ? (
        <div className="intel-banner danger">
          <AlertTriangle size={14} />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* KPI Cards */}
      <div className="intel-kpi-grid">
        <div className="intel-kpi-card">
          <div className="intel-kpi-label">MP4 reutilizables (Etapa 4)</div>
          <div className="intel-kpi-value">{data.summary.reusableAvailable}</div>
          <div className="intel-kpi-sub">Sin volver a renderizar</div>
        </div>
        <div className="intel-kpi-card">
          <div className="intel-kpi-label">En cola YouTube</div>
          <div className="intel-kpi-value">{data.summary.pendingCount}</div>
          <div className="intel-kpi-sub">Total preparados: {data.summary.queuedTotal}</div>
        </div>
        <div className="intel-kpi-card">
          <div className="intel-kpi-label">Subidos a YouTube</div>
          <div className="intel-kpi-value" style={{ color: '#34d399' }}>
            {data.summary.publishedCount}
          </div>
          <div className="intel-kpi-sub">Fallidos: {data.summary.failedCount}</div>
        </div>
        <div className="intel-kpi-card">
          <div className="intel-kpi-label">Vistas YouTube Shorts</div>
          <div className="intel-kpi-value">{data.summary.totalViews.toLocaleString('es-DO')}</div>
          <div className="intel-kpi-sub">
            {data.summary.totalLikes} likes · {data.summary.totalComments} com.
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="intel-subtabs">
        <button
          type="button"
          className={`intel-subtab ${subTab === 'reusable' ? 'active' : ''}`}
          onClick={() => setSubTab('reusable')}
        >
          <Film size={13} /> Reutilizar Videos ({data.summary.reusableAvailable})
        </button>
        <button
          type="button"
          className={`intel-subtab ${subTab === 'queue' ? 'active' : ''}`}
          onClick={() => setSubTab('queue')}
        >
          <Upload size={13} /> Cola YouTube ({data.queue.length})
        </button>
        <button
          type="button"
          className={`intel-subtab ${subTab === 'comparison' ? 'active' : ''}`}
          onClick={() => setSubTab('comparison')}
        >
          <BarChart3 size={13} /> Comparativa IG vs. YouTube ({data.comparison.rows.length})
        </button>
        <button
          type="button"
          className={`intel-subtab ${subTab === 'history' ? 'active' : ''}`}
          onClick={() => setSubTab('history')}
        >
          <History size={13} /> Historial y Seguridad ({data.history.length})
        </button>
      </div>

      {/* SUBTAB 1: Reusable Stage 4 videos */}
      {subTab === 'reusable' ? (
        <div className="intel-card">
          <h3>
            <Film size={15} color="#38bdf8" /> Videos MP4 existentes listos para YouTube Shorts
            (solo lectura de Etapa 4)
          </h3>
          <div style={{ fontSize: 11.5, color: '#94a3b8', marginBottom: 10 }}>
            Selecciona cualquier video ya renderizado para validar elegibilidad de YouTube Shorts
            con <code>ffprobe</code> y generar título, descripción SEO, etiquetas y hashtags sin
            volver a renderizar el archivo.
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {data.reusableVideos.map((v) => {
              const alreadyQueued = data.queue.some((q) => q.sourceProjectSlug === v.projectSlug);
              return (
                <div
                  key={v.projectSlug}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    padding: 12,
                    borderRadius: 10,
                    background: 'rgba(15, 23, 42, 0.72)',
                    border: '1px solid rgba(148, 163, 184, 0.18)',
                  }}
                >
                  <div style={{ flex: '1 1 320px' }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: '#f8fafc' }}>
                      {v.topicTitle}
                    </div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>
                      Slug: <code>{v.projectSlug}</code> · Categoría: {v.category} ·{' '}
                      {v.mp4ExistsOnDisk ? 'MP4 local listo ✓' : 'Solo URL Cloudinary'} · Estado IG:{' '}
                      {v.instagramStatus ?? 'sin publicar'}
                    </div>
                  </div>
                  <div className="intel-actions">
                    {alreadyQueued ? (
                      <button
                        type="button"
                        className="intel-btn"
                        onClick={() => setSubTab('queue')}
                      >
                        <CheckCircle2 size={13} color="#34d399" /> Ver en cola YouTube
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="intel-btn primary"
                        disabled={busy || (!v.mp4ExistsOnDisk && !v.fallbackVideoUrl)}
                        onClick={() =>
                          void runAction(
                            '/api/youtube/prepare',
                            { projectSlug: v.projectSlug, privacyStatus: 'private' },
                            `Video "${v.topicTitle}" preparado para YouTube Shorts en modo Privado (sin re-renderizar).`,
                            () => setSubTab('queue'),
                          )
                        }
                      >
                        <Upload size={13} /> Preparar Short (Privado)
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* SUBTAB 2: YouTube Queue & Publishing */}
      {subTab === 'queue' ? (
        <div className="intel-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 10,
            }}
          >
            <h3>
              <Upload size={15} color="#ef4444" /> Cola de YouTube Shorts (Independiente de
              Instagram)
            </h3>
            <button
              type="button"
              className="intel-btn"
              disabled={busy || data.config.killSwitch}
              onClick={() =>
                void runAction(
                  '/api/youtube/dispatch',
                  { includeFutureInMock: true },
                  'Despacho programado de YouTube ejecutado.',
                )
              }
            >
              <Play size={13} /> Ejecutar programados YouTube
            </button>
          </div>

          {data.queue.length === 0 ? (
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Aún no hay videos preparados en la cola de YouTube. Ve a &ldquo;Reutilizar
              Videos&rdquo; para preparar cualquier MP4 de Etapa 4 sin volver a renderizarlo.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {data.queue.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <div
                    key={item.id}
                    style={{
                      padding: 14,
                      borderRadius: 10,
                      background: 'rgba(15, 23, 42, 0.78)',
                      border: `1px solid ${
                        item.status === 'failed'
                          ? 'rgba(248, 113, 113, 0.45)'
                          : item.youtubeVideoId
                            ? 'rgba(52, 211, 153, 0.35)'
                            : 'rgba(148, 163, 184, 0.2)'
                      }`,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <strong style={{ fontSize: 13.5, color: '#f8fafc' }}>
                          {item.metadata.title}
                        </strong>
                        <span
                          className={`intel-badge ${item.eligibility.isEligibleShort ? 'live' : 'paused'}`}
                        >
                          {item.eligibility.isEligibleShort
                            ? `Short ${item.eligibility.aspectRatio} · ${item.eligibility.durationSec}s`
                            : 'Video estándar'}
                        </span>
                        <span className="intel-badge stage4">
                          {PRIVACY_LABELS[item.privacyStatus]}
                        </span>
                        <span
                          className={`intel-badge ${
                            item.status === 'published'
                              ? 'live'
                              : item.status === 'failed'
                                ? 'paused'
                                : 'mock'
                          }`}
                        >
                          Estado: {item.status} · Procesamiento: {item.processingStatus}
                        </span>
                      </div>
                    </div>

                    {item.lastError ? (
                      <div className="intel-banner danger" style={{ marginBottom: 8 }}>
                        <AlertTriangle size={14} />
                        <span>Error YouTube (Instagram no afectado): {item.lastError}</span>
                      </div>
                    ) : null}

                    {item.youtubeUrl ? (
                      <div className="intel-banner info" style={{ marginBottom: 8 }}>
                        <CheckCircle2 size={14} />
                        <span>
                          Video ID: <code>{item.youtubeVideoId}</code> ·{' '}
                          <a
                            href={item.youtubeUrl}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#93c5fd' }}
                          >
                            {item.youtubeUrl} <ExternalLink size={11} />
                          </a>
                        </span>
                      </div>
                    ) : null}

                    {isEditing ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                        <label style={{ fontSize: 11, color: '#94a3b8' }}>
                          Título YouTube (máx. 100 caracteres — actual: {editTitle.length})
                          <input
                            type="text"
                            maxLength={100}
                            className="intel-input"
                            style={{ width: '100%', marginTop: 4 }}
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                          />
                        </label>
                        <label style={{ fontSize: 11, color: '#94a3b8' }}>
                          Descripción educativa + llamada a suscribirse + hashtags
                          <textarea
                            rows={5}
                            className="intel-input"
                            style={{ width: '100%', marginTop: 4 }}
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                          />
                        </label>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                          <label style={{ fontSize: 11, color: '#94a3b8' }}>
                            Etiquetas (separadas por coma)
                            <input
                              type="text"
                              className="intel-input"
                              style={{ width: '100%', marginTop: 4 }}
                              value={editTags}
                              onChange={(e) => setEditTags(e.target.value)}
                            />
                          </label>
                          <label style={{ fontSize: 11, color: '#94a3b8' }}>
                            Visibilidad
                            <select
                              className="intel-input"
                              style={{ width: '100%', marginTop: 4 }}
                              value={editPrivacy}
                              onChange={(e) =>
                                setEditPrivacy(
                                  e.target.value as 'private' | 'unlisted' | 'public',
                                )
                              }
                            >
                              <option value="private">Privado (Prueba segura)</option>
                              <option value="unlisted">No listado (Solo enlace)</option>
                              <option value="public" disabled={!data.config.allowPublicPublishing}>
                                Público{' '}
                                {!data.config.allowPublicPublishing ? '(Bloqueado por candado)' : ''}
                              </option>
                            </select>
                          </label>
                          <label style={{ fontSize: 11, color: '#94a3b8' }}>
                            Programar ISO (opcional)
                            <input
                              type="text"
                              placeholder="2026-12-30T16:00:00-04:00"
                              className="intel-input"
                              style={{ width: '100%', marginTop: 4 }}
                              value={editSchedule}
                              onChange={(e) => setEditSchedule(e.target.value)}
                            />
                          </label>
                        </div>
                        <div className="intel-actions">
                          <button
                            type="button"
                            className="intel-btn primary"
                            disabled={busy}
                            onClick={() => void handleSaveEdit(item.id)}
                          >
                            Guardar cambios
                          </button>
                          <button
                            type="button"
                            className="intel-btn"
                            onClick={() => setEditingId(null)}
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: '#cbd5e1',
                            whiteSpace: 'pre-line',
                            background: 'rgba(2, 6, 23, 0.55)',
                            padding: 10,
                            borderRadius: 8,
                            marginBottom: 8,
                          }}
                        >
                          {item.metadata.description}
                        </div>
                        <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 10 }}>
                          <strong>Etiquetas:</strong> {item.metadata.tags.join(', ')} ·{' '}
                          <strong>Archivo:</strong> {item.eligibility.width}×
                          {item.eligibility.height} ({item.eligibility.fileSizeMb} MB)
                          {item.scheduledPublishAt ? (
                            <>
                              {' '}
                              · <Clock size={11} /> Programado: {item.scheduledPublishAt}
                            </>
                          ) : null}
                        </div>
                        <div className="intel-actions">
                          {!item.youtubeVideoId ? (
                            <>
                              <button
                                type="button"
                                className="intel-btn primary"
                                disabled={busy || data.config.killSwitch}
                                onClick={() =>
                                  void runAction(
                                    `/api/youtube/queue/${item.id}/publish`,
                                    {},
                                    `Short enviado a YouTube (${data.config.adapterMode} · ${item.privacyStatus}).`,
                                  )
                                }
                              >
                                <Upload size={13} /> Subir a YouTube ({item.privacyStatus})
                              </button>
                              <button
                                type="button"
                                className="intel-btn"
                                disabled={busy}
                                onClick={() => openEditor(item)}
                              >
                                <Edit3 size={13} /> Editar SEO / Privacidad
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="intel-btn"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  `/api/youtube/queue/${item.id}/verify-processing`,
                                  {},
                                  'Estado de procesamiento verificado vía videos.list.',
                                )
                              }
                            >
                              <ShieldCheck size={13} /> Verificar procesamiento
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* SUBTAB 3: Cross-Platform Comparison (Instagram vs YouTube without mixing definitions) */}
      {subTab === 'comparison' ? (
        <div className="intel-card">
          <h3>
            <BarChart3 size={15} color="#a78bfa" /> Comparativa Multiplataforma: Instagram Reels vs.
            YouTube Shorts
          </h3>
          <div className="intel-banner warn" style={{ marginBottom: 12 }}>
            <AlertTriangle size={15} />
            <div>
              <strong>Sin mezclar definiciones distintas:</strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                {data.comparison.methodologyNotes.map((n, idx) => (
                  <li key={idx}>{n}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="intel-table-wrap">
            <table className="intel-table">
              <thead>
                <tr>
                  <th>Video / Tema</th>
                  <th>IG Alcance</th>
                  <th>IG Vistas</th>
                  <th>IG Guard./Comp.</th>
                  <th>YT Estado</th>
                  <th>YT Vistas</th>
                  <th>YT Likes / Com.</th>
                  <th>YT Retención / Subs</th>
                </tr>
              </thead>
              <tbody>
                {data.comparison.rows.map((r) => (
                  <tr key={r.projectSlug}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.topicTitle}</div>
                      <div style={{ fontSize: 10.5, color: '#94a3b8' }}>{r.projectSlug}</div>
                    </td>
                    <td>{r.instagram?.reach?.toLocaleString('es-DO') ?? '—'}</td>
                    <td>{r.instagram?.views?.toLocaleString('es-DO') ?? '—'}</td>
                    <td>
                      {r.instagram
                        ? `${r.instagram.saved ?? '—'} / ${r.instagram.shares ?? '—'}`
                        : '—'}
                    </td>
                    <td>
                      {r.youtube?.published
                        ? `${r.youtube.privacyStatus} (${r.youtube.processingStatus})`
                        : r.youtube
                          ? 'En cola'
                          : 'No preparado'}
                    </td>
                    <td>{r.youtube?.views?.toLocaleString('es-DO') ?? '—'}</td>
                    <td>
                      {r.youtube?.views !== null && r.youtube
                        ? `${r.youtube.likes ?? 0} / ${r.youtube.comments ?? 0}`
                        : '—'}
                    </td>
                    <td>
                      {r.youtube?.averageViewDurationSec !== null && r.youtube
                        ? `${r.youtube.averageViewDurationSec}s (${r.youtube.averageViewPercentage ?? '—'}%) · +${r.youtube.subscribersGained ?? 0} subs`
                        : 'Pendiente YT Analytics'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* SUBTAB 4: History, Safety Settings & Audit */}
      {subTab === 'history' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="intel-card">
            <h3>
              <ShieldCheck size={15} color="#34d399" /> Configuración y Candados de Seguridad YouTube
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', marginTop: 8 }}>
              <label style={{ fontSize: 12, color: '#e2e8f0' }}>
                Adaptador:{' '}
                <select
                  className="intel-input"
                  value={data.config.adapterMode}
                  onChange={(e) =>
                    void runAction(
                      '/api/youtube/config',
                      { adapterMode: e.target.value },
                      `Modo de adaptador actualizado a ${e.target.value}.`,
                    )
                  }
                >
                  <option value="mock">Mock Simulado (US$0 — Pruebas locales)</option>
                  <option value="youtube-api">YouTube Data API v3 (OAuth 2.0 real)</option>
                </select>
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  color: '#fbbf24',
                }}
              >
                <input
                  type="checkbox"
                  checked={data.config.allowPublicPublishing}
                  onChange={(e) =>
                    void runAction(
                      '/api/youtube/config',
                      { allowPublicPublishing: e.target.checked },
                      e.target.checked
                        ? 'Publicación pública desbloqueada (solo usar tras verificar pruebas en privado/no listado).'
                        : 'Candado activado: únicamente privado o no listado.',
                    )
                  }
                />
                Permitir visibilidad pública (desactivar para mantener solo privado/no listado)
              </label>
            </div>
          </div>

          <div className="intel-card">
            <h3>
              <History size={15} color="#38bdf8" /> Historial de Publicaciones YouTube
            </h3>
            {data.history.length === 0 ? (
              <div style={{ fontSize: 12, color: '#94a3b8' }}>Sin publicaciones registradas aún.</div>
            ) : (
              <div className="intel-table-wrap">
                <table className="intel-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Título</th>
                      <th>Modo / Privacidad</th>
                      <th>Estado</th>
                      <th>Enlace</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.history.map((h) => (
                      <tr key={h.id}>
                        <td>{new Date(h.publishedAt).toLocaleString('es-DO')}</td>
                        <td>{h.title}</td>
                        <td>
                          {h.adapterMode} · {h.privacyStatus}
                        </td>
                        <td>
                          {h.status} ({h.processingStatus})
                          {h.error ? ` — ${h.error}` : ''}
                        </td>
                        <td>
                          {h.youtubeUrl ? (
                            <a href={h.youtubeUrl} target="_blank" rel="noreferrer" style={{ color: '#93c5fd' }}>
                              {h.youtubeVideoId}
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};

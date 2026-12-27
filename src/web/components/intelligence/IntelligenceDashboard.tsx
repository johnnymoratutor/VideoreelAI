import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  Bookmark,
  Clock,
  Eye,
  Heart,
  History,
  Info,
  Lightbulb,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Share2,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import './intelligence.css';

interface DerivedKpis {
  replayRatio: number | null;
  completionProxyPct: number | null;
  saveRateByReachPct: number | null;
  shareRateByReachPct: number | null;
  commentRateByReachPct: number | null;
  engagementRateByReachPct: number | null;
  engagementRateByViewsPct: number | null;
}

interface MediaSnapshot {
  snapshotId: string;
  igMediaId: string;
  capturedAt: string;
  source: 'mock' | 'meta-direct' | 'make-bridge';
  lifecycleTier: 'new' | 'recent' | 'archive';
  views: number | null;
  reach: number | null;
  likes: number;
  comments: number;
  shares: number | null;
  saved: number | null;
  totalInteractions: number | null;
  avgWatchTimeMs: number | null;
  totalWatchTimeMs: number | null;
  skipRatePct: number | null;
  unavailableMetrics: string[];
  derived: DerivedKpis;
}

interface SnapshotDelta {
  fromCapturedAt: string;
  toCapturedAt: string;
  hoursElapsed: number;
  viewsDelta: number | null;
  reachDelta: number | null;
  likesDelta: number;
  commentsDelta: number;
  sharesDelta: number | null;
  savedDelta: number | null;
}

interface TrackedMedia {
  igMediaId: string;
  mediaType: string;
  mediaProductType: string;
  permalink?: string;
  thumbnailUrl?: string;
  publishedAt: string;
  durationSec?: number;
  topicTitle: string;
  category?: string;
  caption: string;
  hashtags: string[];
  localPostId?: string;
  reconciledFromStage4: boolean;
  lastSyncedAt?: string;
  lastError?: string;
}

interface EnrichedPost {
  media: TrackedMedia;
  categoryLabel: string;
  latest: MediaSnapshot | null;
  delta: SnapshotDelta | null;
  snapshotCount: number;
  history: MediaSnapshot[];
}

interface AccountPoint {
  snapshotId: string;
  capturedAt: string;
  followersCount: number | null;
  reach24h: number | null;
  views24h: number | null;
  profileViews24h: number | null;
  netFollowers24h: number | null;
  below100FollowersLimitation: boolean;
}

interface AuditItem {
  ts: string;
  event: string;
  level: 'info' | 'warn' | 'error';
  details: Record<string, unknown>;
}

interface IntelligenceOverviewPayload {
  config: {
    igHandle: string;
    timezone: string;
    adapterMode: 'mock' | 'meta-direct' | 'make-bridge';
    killSwitch: boolean;
    autoReplyEnabled: boolean;
  };
  credentialsStatus: {
    metaTokenConfigured: boolean;
    makeBridgeConfigured: boolean;
    geminiConfigured: boolean;
  };
  summary: {
    totalPosts: number;
    reconciledStage4Count: number;
    totalSnapshots: number;
    totalViews: number;
    totalReach: number;
    totalInteractions: number;
    totalLikes: number;
    totalComments: number;
    totalShares: number;
    totalSaved: number;
    avgEngagementRateByReachPct: number | null;
    avgSaveRateByReachPct: number | null;
    avgCompletionProxyPct: number | null;
    avgWatchTimeMs: number | null;
    followersCount: number | null;
    netFollowers24h: number | null;
    follows24h: number | null;
    profileViews24h: number | null;
    followersDeltaPeriod: number | null;
    below100FollowersLimitation: boolean;
    lastSyncAt: string;
  };
  accountEvolution: AccountPoint[];
  posts: EnrichedPost[];
  categories: Record<string, string>;
  audit: AuditItem[];
}

type SubView = 'overview' | 'posts' | 'reports' | 'comments' | 'recommendations';
type SortKey =
  | 'publishedAt'
  | 'views'
  | 'reach'
  | 'likes'
  | 'comments'
  | 'shares'
  | 'saved'
  | 'avgWatchTimeMs'
  | 'saveRate';

const RD_FMT = new Intl.DateTimeFormat('es-DO', {
  timeZone: 'America/Santo_Domingo',
  dateStyle: 'medium',
  timeStyle: 'short',
});

function fmtNum(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return n.toLocaleString('es-DO');
}

function fmtPct(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return `${n.toFixed(1)}%`;
}

function fmtWatchMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || ms <= 0) return '—';
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`;
}

function fmtDateRd(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : RD_FMT.format(d);
}

const AccountEvolutionChart: React.FC<{ points: AccountPoint[] }> = ({ points }) => {
  if (points.length === 0) {
    return (
      <div className="intel-banner info">
        <Info size={15} />
        <span>
          Aún no hay mediciones de cuenta registradas. Pulsa <strong>Sincronizar ahora</strong> para
          iniciar la serie histórica.
        </span>
      </div>
    );
  }

  const width = 540;
  const height = 140;
  const padX = 28;
  const padY = 18;
  const reachVals = points.map((p) => p.reach24h ?? 0);
  const viewVals = points.map((p) => p.views24h ?? 0);
  const maxVal = Math.max(10, ...reachVals, ...viewVals);

  const toCoords = (vals: number[]) =>
    vals
      .map((v, idx) => {
        const x =
          points.length === 1
            ? width / 2
            : padX + (idx / (points.length - 1)) * (width - padX * 2);
        const y = height - padY - (v / maxVal) * (height - padY * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', minWidth: 320, height: 145, display: 'block' }}
        role="img"
        aria-label="Evolución histórica de alcance y reproducciones de la cuenta"
      >
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="rgba(148,163,184,0.25)"
          strokeWidth="1"
        />
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="rgba(148,163,184,0.12)"
          strokeDasharray="4 4"
        />
        {points.length > 1 ? (
          <>
            <polyline
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2.5"
              points={toCoords(viewVals)}
            />
            <polyline
              fill="none"
              stroke="#10b981"
              strokeWidth="2.5"
              points={toCoords(reachVals)}
            />
          </>
        ) : null}
        {points.map((p, idx) => {
          const x =
            points.length === 1
              ? width / 2
              : padX + (idx / (points.length - 1)) * (width - padX * 2);
          const yV = height - padY - ((p.views24h ?? 0) / maxVal) * (height - padY * 2);
          const yR = height - padY - ((p.reach24h ?? 0) / maxVal) * (height - padY * 2);
          return (
            <g key={p.snapshotId}>
              <circle cx={x} cy={yV} r="4" fill="#38bdf8" />
              <circle cx={x} cy={yR} r="4" fill="#10b981" />
            </g>
          );
        })}
        <text x={padX} y={12} fill="#94a3b8" fontSize="10">
          Máx: {fmtNum(maxVal)} · Azul: Vistas 24h · Verde: Alcance 24h ({points.length}{' '}
          {points.length === 1 ? 'medición' : 'mediciones'})
        </text>
      </svg>
    </div>
  );
};

export const IntelligenceDashboard: React.FC = () => {
  const [data, setData] = useState<IntelligenceOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [subView, setSubView] = useState<SubView>('overview');

  // Table filter & sort states
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortKey, setSortKey] = useState<SortKey>('publishedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedMediaId, setExpandedMediaId] = useState<string | null>(null);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/intelligence/overview');
      const json = (await res.json()) as IntelligenceOverviewPayload & { error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el panel de analítica de Instagram.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleSync = async (force: boolean) => {
    setBusy(true);
    setErrorMsg('');
    setNotice('');
    try {
      const res = await fetch('/api/intelligence/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force }),
      });
      const json = (await res.json()) as {
        summary?: {
          skippedByKillSwitch: boolean;
          snapshotsAppended: number;
          skippedByCooldown: number;
          skippedDuplicateSnapshots: number;
          errors: string[];
        };
        overview?: IntelligenceOverviewPayload;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.overview) setData(json.overview);
      if (json.summary?.skippedByKillSwitch) {
        setNotice('Sincronización detenida: el interruptor Kill Switch está activado.');
      } else if (json.summary) {
        setNotice(
          `Sincronización completada: +${json.summary.snapshotsAppended} mediciones guardadas · ${json.summary.skippedByCooldown} omitidas por enfriamiento · ${json.summary.skippedDuplicateSnapshots} duplicados evitados.`,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error ejecutando sincronización.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleKillSwitch = async () => {
    if (!data) return;
    setBusy(true);
    setErrorMsg('');
    setNotice('');
    try {
      const nextValue = !data.config.killSwitch;
      const res = await fetch('/api/intelligence/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ killSwitch: nextValue }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setNotice(
        nextValue
          ? 'Kill Switch ACTIVADO: se pausaron todas las consultas y automatizaciones de Etapa 5.'
          : 'Kill Switch desactivado: la analítica de Etapa 5 vuelve a estar operativa.',
      );
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo actualizar Kill Switch.');
    } finally {
      setBusy(false);
    }
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const filteredAndSortedPosts = useMemo(() => {
    const list = data?.posts ?? [];
    const q = searchQuery.trim().toLowerCase();
    const filtered = list.filter((p) => {
      if (categoryFilter !== 'all' && (p.media.category ?? 'none') !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        p.media.topicTitle,
        p.categoryLabel,
        p.media.caption,
        p.media.hashtags.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    const getVal = (p: EnrichedPost, key: SortKey): number => {
      const s = p.latest;
      switch (key) {
        case 'publishedAt':
          return new Date(p.media.publishedAt).getTime();
        case 'views':
          return s?.views ?? -1;
        case 'reach':
          return s?.reach ?? -1;
        case 'likes':
          return s?.likes ?? -1;
        case 'comments':
          return s?.comments ?? -1;
        case 'shares':
          return s?.shares ?? -1;
        case 'saved':
          return s?.saved ?? -1;
        case 'avgWatchTimeMs':
          return s?.avgWatchTimeMs ?? -1;
        case 'saveRate':
          return s?.derived.saveRateByReachPct ?? -1;
      }
    };

    return [...filtered].sort((a, b) => {
      const diff = getVal(a, sortKey) - getVal(b, sortKey);
      return sortDir === 'desc' ? -diff : diff;
    });
  }, [data?.posts, searchQuery, categoryFilter, sortKey, sortDir]);

  const leaders = useMemo(() => {
    const posts = (data?.posts ?? []).filter((p) => p.latest !== null);
    if (posts.length === 0) return null;
    const byMetric = (fn: (p: EnrichedPost) => number) =>
      [...posts].sort((a, b) => fn(b) - fn(a))[0];

    return {
      topReach: byMetric((p) => p.latest?.reach ?? 0),
      topSavedRate: byMetric((p) => p.latest?.derived.saveRateByReachPct ?? 0),
      topComments: byMetric((p) => p.latest?.comments ?? 0),
      topCompletion: byMetric((p) => p.latest?.derived.completionProxyPct ?? 0),
    };
  }, [data?.posts]);

  if (loading && !data) {
    return (
      <div className="intel-card">
        <div style={{ fontSize: 13, color: '#94a3b8' }}>
          Cargando panel de Analítica e Inteligencia de Instagram...
        </div>
      </div>
    );
  }

  const summary = data?.summary;
  const config = data?.config;

  return (
    <div className="intel-wrap" data-testid="intelligence-dashboard">
      {/* Header & Global Controls */}
      <div className="intel-header">
        <div className="intel-title-group">
          <h2>
            <BarChart3 size={18} color="#38bdf8" />
            ANALÍTICA E INTELIGENCIA DE INSTAGRAM
          </h2>
          <div className="intel-subtitle">
            <span>Cuenta: {config?.igHandle ?? '@fotoaprendizaje'}</span>
            <span>·</span>
            <span>Zona: RD (UTC-4)</span>
            <span>·</span>
            <span>Última actualización: {fmtDateRd(summary?.lastSyncAt)}</span>
            {config?.killSwitch ? (
              <span className="intel-badge paused">
                <PauseCircle size={12} /> PAUSADO (Kill Switch)
              </span>
            ) : config?.adapterMode === 'mock' ? (
              <span className="intel-badge mock">Modo Simulado (US$0)</span>
            ) : (
              <span className="intel-badge live">Conectado ({config?.adapterMode})</span>
            )}
          </div>
        </div>

        <div className="intel-actions">
          <button
            type="button"
            className="intel-btn primary"
            disabled={busy || Boolean(config?.killSwitch)}
            onClick={() => void handleSync(false)}
          >
            <RefreshCw size={13} /> Sincronizar
          </button>
          <button
            type="button"
            className="intel-btn"
            disabled={busy || Boolean(config?.killSwitch)}
            onClick={() => void handleSync(true)}
            title="Ignora enfriamiento (respetando deduplicación por minuto)"
          >
            <History size={13} /> Forzar medición
          </button>
          <button
            type="button"
            className={`intel-btn ${config?.killSwitch ? 'danger-active' : 'danger'}`}
            disabled={busy}
            onClick={() => void handleToggleKillSwitch()}
          >
            {config?.killSwitch ? <PlayCircle size={13} /> : <PauseCircle size={13} />}
            {config?.killSwitch ? 'Reanudar Etapa 5' : 'Kill Switch'}
          </button>
        </div>
      </div>

      {config?.killSwitch ? (
        <div className="intel-banner danger">
          <ShieldAlert size={16} />
          <span>
            <strong>Protección activa (Kill Switch):</strong> Todas las consultas de estadísticas y
            automatizaciones de Etapa 5 están detenidas. La Etapa 4 de publicación sigue operando
            de forma completamente independiente.
          </span>
        </div>
      ) : null}

      {notice ? (
        <div className="intel-banner info">
          <Info size={15} />
          <span>{notice}</span>
        </div>
      ) : null}

      {errorMsg ? (
        <div className="intel-banner danger">
          <AlertTriangle size={15} />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* Independent Stage 5 Sub-Navigation */}
      <div className="intel-subtabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'overview'}
          className={`intel-subtab ${subView === 'overview' ? 'active' : ''}`}
          onClick={() => setSubView('overview')}
        >
          <TrendingUp size={13} /> Resumen general
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'posts'}
          className={`intel-subtab ${subView === 'posts' ? 'active' : ''}`}
          onClick={() => setSubView('posts')}
        >
          <BarChart3 size={13} /> Rendimiento de publicaciones ({summary?.totalPosts ?? 0})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'reports'}
          className={`intel-subtab ${subView === 'reports' ? 'active' : ''}`}
          onClick={() => setSubView('reports')}
        >
          <Sparkles size={13} /> Informes inteligentes
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'comments'}
          className={`intel-subtab ${subView === 'comments' ? 'active' : ''}`}
          onClick={() => setSubView('comments')}
        >
          <MessageCircle size={13} /> Centro de comentarios
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'recommendations'}
          className={`intel-subtab ${subView === 'recommendations' ? 'active' : ''}`}
          onClick={() => setSubView('recommendations')}
        >
          <Lightbulb size={13} /> Recomendaciones
        </button>
      </div>

      {/* SUBVIEW 1: RESUMEN GENERAL */}
      {subView === 'overview' && summary ? (
        <>
          <div className="intel-kpi-grid">
            <div className="intel-kpi-card">
              <div className="intel-kpi-label">
                <BarChart3 size={13} color="#38bdf8" /> Publicaciones rastreadas
              </div>
              <div className="intel-kpi-value">{fmtNum(summary.totalPosts)}</div>
              <div className="intel-kpi-sub">
                {summary.reconciledStage4Count} vinculadas con Etapa 4 · {summary.totalSnapshots}{' '}
                mediciones históricas
              </div>
            </div>

            <div className="intel-kpi-card">
              <div className="intel-kpi-label">
                <Users size={13} color="#10b981" /> Alcance acumulado
              </div>
              <div className="intel-kpi-value">{fmtNum(summary.totalReach)}</div>
              <div className="intel-kpi-sub">Cuentas únicas estimadas (API Meta)</div>
            </div>

            <div className="intel-kpi-card">
              <div className="intel-kpi-label">
                <Eye size={13} color="#818cf8" /> Reproducciones
              </div>
              <div className="intel-kpi-value">{fmtNum(summary.totalViews)}</div>
              <div className="intel-kpi-sub">
                Incluye repeticiones (no confundir con alcance único)
              </div>
            </div>

            <div className="intel-kpi-card">
              <div className="intel-kpi-label">
                <Heart size={13} color="#fb7185" /> Interacciones
              </div>
              <div className="intel-kpi-value">{fmtNum(summary.totalInteractions)}</div>
              <div className="intel-kpi-sub">
                {fmtNum(summary.totalLikes)} likes · {fmtNum(summary.totalComments)} com ·{' '}
                {fmtNum(summary.totalSaved)} guard · {fmtNum(summary.totalShares)} comp
              </div>
            </div>

            <div className="intel-kpi-card">
              <div className="intel-kpi-label">
                <TrendingUp size={13} color="#f59e0b" /> Seguidores (cuenta)
              </div>
              <div className="intel-kpi-value">{fmtNum(summary.followersCount)}</div>
              <div className="intel-kpi-sub">
                {summary.below100FollowersLimitation
                  ? 'Meta oculta nuevos seguidores con <100 seguidores'
                  : summary.netFollowers24h !== null
                    ? `Neto 24h: ${summary.netFollowers24h >= 0 ? '+' : ''}${summary.netFollowers24h} · Visitas perfil: ${fmtNum(summary.profileViews24h)}`
                    : `Visitas perfil 24h: ${fmtNum(summary.profileViews24h)}`}
              </div>
            </div>

            <div className="intel-kpi-card">
              <div className="intel-kpi-label">
                <Bookmark size={13} color="#34d399" /> Rendimiento promedio
              </div>
              <div className="intel-kpi-value">
                {fmtPct(summary.avgEngagementRateByReachPct)}
              </div>
              <div className="intel-kpi-sub">
                Guardados/alcance: {fmtPct(summary.avgSaveRateByReachPct)} · Retención aprox.:{' '}
                {fmtPct(summary.avgCompletionProxyPct)}
              </div>
            </div>
          </div>

          <div className="intel-two-col">
            <div className="intel-card">
              <h3>
                <TrendingUp size={15} color="#38bdf8" /> Evolución de la cuenta (histórico
                append-only)
              </h3>
              <AccountEvolutionChart points={data?.accountEvolution ?? []} />
            </div>

            <div className="intel-card">
              <h3>
                <Sparkles size={15} color="#f59e0b" /> Señales reales por dimensión (no solo
                vistas)
              </h3>
              {leaders ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="intel-leader-row">
                    <span>
                      <strong>Mayor alcance único:</strong> {leaders.topReach?.media.topicTitle}
                    </span>
                    <span className="intel-badge stage4">
                      {fmtNum(leaders.topReach?.latest?.reach)} alcance
                    </span>
                  </div>
                  <div className="intel-leader-row">
                    <span>
                      <strong>Mayor valor educativo (guardados):</strong>{' '}
                      {leaders.topSavedRate?.media.topicTitle}
                    </span>
                    <span className="intel-badge live">
                      {fmtPct(leaders.topSavedRate?.latest?.derived.saveRateByReachPct)}
                    </span>
                  </div>
                  <div className="intel-leader-row">
                    <span>
                      <strong>Mayor conversación (comentarios):</strong>{' '}
                      {leaders.topComments?.media.topicTitle}
                    </span>
                    <span className="intel-badge mock">
                      {fmtNum(leaders.topComments?.latest?.comments)} com.
                    </span>
                  </div>
                  <div className="intel-leader-row">
                    <span>
                      <strong>Mejor retención aproximada:</strong>{' '}
                      {leaders.topCompletion?.media.topicTitle}
                    </span>
                    <span className="intel-badge stage4">
                      {fmtPct(leaders.topCompletion?.latest?.derived.completionProxyPct)}
                    </span>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 12, color: '#94a3b8' }}>
                  Sincroniza al menos una publicación para comparar dimensiones.
                </div>
              )}
            </div>
          </div>

          <div className="intel-banner warn">
            <Info size={15} />
            <span>
              <strong>Transparencia de API oficial de Meta:</strong> Los datos de Insights pueden
              tardar hasta 48 h en estabilizarse. La API de Meta no expone la curva de retención
              segundo a segundo ni visitas al perfil por Reel individual; aquí se calcula la
              retención aproximada (<code>tiempo promedio / duración</code>) y las visitas/seguidores
              a nivel de cuenta diaria.
            </span>
          </div>

          <div className="intel-card">
            <h3>
              <History size={15} color="#94a3b8" /> Registro de auditoría reciente (Etapa 5)
            </h3>
            <div className="intel-audit-list">
              {(data?.audit ?? []).slice(0, 12).map((ev, i) => (
                <div className="intel-audit-row" key={`${ev.ts}-${i}`}>
                  <span>
                    [{ev.level.toUpperCase()}] <strong>{ev.event}</strong>
                  </span>
                  <span style={{ color: '#94a3b8' }}>{fmtDateRd(ev.ts)}</span>
                </div>
              ))}
              {(data?.audit ?? []).length === 0 ? (
                <div style={{ fontSize: 12, color: '#64748b' }}>Sin eventos registrados aún.</div>
              ) : null}
            </div>
          </div>
        </>
      ) : null}

      {/* SUBVIEW 2: RENDIMIENTO DE PUBLICACIONES */}
      {subView === 'posts' ? (
        <div className="intel-card">
          <div className="intel-filters">
            <input
              type="search"
              className="intel-input"
              placeholder="Buscar por tema, copy o #hashtag..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <select
              className="intel-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filtrar por categoría"
            >
              <option value="all">Todas las categorías (8)</option>
              {Object.entries(data?.categories ?? {}).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <select
              className="intel-select"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              aria-label="Ordenar por métrica"
            >
              <option value="publishedAt">Ordenar: Fecha</option>
              <option value="reach">Ordenar: Alcance</option>
              <option value="views">Ordenar: Reproducciones</option>
              <option value="saved">Ordenar: Guardados</option>
              <option value="saveRate">Ordenar: Tasa de guardados (%)</option>
              <option value="shares">Ordenar: Compartidos</option>
              <option value="comments">Ordenar: Comentarios</option>
              <option value="likes">Ordenar: Me gusta</option>
              <option value="avgWatchTimeMs">Ordenar: Tiempo promedio</option>
            </select>
          </div>

          <div className="intel-table-scroll">
            <table className="intel-table">
              <thead>
                <tr>
                  <th>Reel</th>
                  <th>
                    <button type="button" onClick={() => toggleSort('publishedAt')}>
                      Fecha <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>Tema y categoría</th>
                  <th className="intel-num">
                    <button type="button" onClick={() => toggleSort('views')}>
                      <Eye size={11} /> Vistas <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th className="intel-num">
                    <button type="button" onClick={() => toggleSort('reach')}>
                      <Users size={11} /> Alcance <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th className="intel-num">
                    <button type="button" onClick={() => toggleSort('likes')}>
                      <Heart size={11} /> Me gusta <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th className="intel-num">
                    <button type="button" onClick={() => toggleSort('comments')}>
                      <MessageCircle size={11} /> Com. <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th className="intel-num">
                    <button type="button" onClick={() => toggleSort('shares')}>
                      <Share2 size={11} /> Comp. <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th className="intel-num">
                    <button type="button" onClick={() => toggleSort('saved')}>
                      <Bookmark size={11} /> Guard. <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th className="intel-num">
                    <button type="button" onClick={() => toggleSort('avgWatchTimeMs')}>
                      <Clock size={11} /> Tiempo prom. <ArrowUpDown size={11} />
                    </button>
                  </th>
                  <th>Historial</th>
                </tr>
              </thead>
              <tbody>
                {filteredAndSortedPosts.map((row) => {
                  const s = row.latest;
                  const isExpanded = expandedMediaId === row.media.igMediaId;
                  return (
                    <React.Fragment key={row.media.igMediaId}>
                      <tr>
                        <td>
                          {row.media.thumbnailUrl && !brokenThumbs[row.media.igMediaId] ? (
                            <img
                              src={row.media.thumbnailUrl}
                              alt={row.media.topicTitle}
                              className="intel-thumb"
                              onError={() =>
                                setBrokenThumbs((prev) => ({
                                  ...prev,
                                  [row.media.igMediaId]: true,
                                }))
                              }
                            />
                          ) : (
                            <div className="intel-thumb-fallback">REEL</div>
                          )}
                        </td>
                        <td style={{ whiteSpace: 'nowrap', color: '#cbd5e1' }}>
                          {fmtDateRd(row.media.publishedAt)}
                        </td>
                        <td className="intel-topic-cell">
                          <div className="intel-topic-title">{row.media.topicTitle}</div>
                          <div className="intel-topic-meta">
                            <span>{row.categoryLabel}</span>
                            {row.media.durationSec ? (
                              <span>· {Math.round(row.media.durationSec)}s</span>
                            ) : null}
                            {row.media.reconciledFromStage4 ? (
                              <span className="intel-badge stage4">Etapa 4</span>
                            ) : null}
                          </div>
                        </td>
                        <td className="intel-num">
                          <strong>{fmtNum(s?.views)}</strong>
                          {row.delta?.viewsDelta ? (
                            <span className="intel-delta">+{fmtNum(row.delta.viewsDelta)}</span>
                          ) : null}
                        </td>
                        <td className="intel-num">
                          <strong>{fmtNum(s?.reach)}</strong>
                          {row.delta?.reachDelta ? (
                            <span className="intel-delta">+{fmtNum(row.delta.reachDelta)}</span>
                          ) : null}
                        </td>
                        <td className="intel-num">{fmtNum(s?.likes)}</td>
                        <td className="intel-num">{fmtNum(s?.comments)}</td>
                        <td className="intel-num">{fmtNum(s?.shares)}</td>
                        <td className="intel-num">
                          <strong>{fmtNum(s?.saved)}</strong>
                          {s?.derived.saveRateByReachPct !== null &&
                          s?.derived.saveRateByReachPct !== undefined ? (
                            <span className="intel-delta">
                              {fmtPct(s.derived.saveRateByReachPct)}
                            </span>
                          ) : null}
                        </td>
                        <td className="intel-num">
                          {fmtWatchMs(s?.avgWatchTimeMs)}
                          {s?.derived.completionProxyPct !== null &&
                          s?.derived.completionProxyPct !== undefined ? (
                            <span className="intel-delta">
                              {fmtPct(s.derived.completionProxyPct)}
                            </span>
                          ) : null}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="intel-btn"
                            onClick={() =>
                              setExpandedMediaId(isExpanded ? null : row.media.igMediaId)
                            }
                          >
                            <History size={12} /> {row.snapshotCount}
                          </button>
                        </td>
                      </tr>
                      {isExpanded ? (
                        <tr>
                          <td colSpan={11}>
                            <div className="intel-history-panel">
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  flexWrap: 'wrap',
                                  gap: 8,
                                }}
                              >
                                <strong>
                                  Evolución histórica ({row.history.length} mediciones sin
                                  sobrescribir)
                                </strong>
                                <span style={{ fontSize: 11, color: '#94a3b8' }}>
                                  IG Media ID: {row.media.igMediaId} · Hashtags:{' '}
                                  {row.media.hashtags.join(' ') || 'ninguno'}
                                </span>
                              </div>
                              <div className="intel-audit-list">
                                {row.history.map((snap) => (
                                  <div className="intel-audit-row" key={snap.snapshotId}>
                                    <span>{fmtDateRd(snap.capturedAt)}</span>
                                    <span>
                                      Vistas: {fmtNum(snap.views)} · Alcance: {fmtNum(snap.reach)} ·
                                      Guardados: {fmtNum(snap.saved)} · Compartidos:{' '}
                                      {fmtNum(snap.shares)} · Prom: {fmtWatchMs(snap.avgWatchTimeMs)}{' '}
                                      · Skip 3s: {fmtPct(snap.skipRatePct)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              {s && s.unavailableMetrics.length > 0 ? (
                                <div style={{ fontSize: 11, color: '#94a3b8' }}>
                                  Métricas no expuestas por la API en este Reel:{' '}
                                  <code>{s.unavailableMetrics.join(', ')}</code>
                                </div>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </React.Fragment>
                  );
                })}
                {filteredAndSortedPosts.length === 0 ? (
                  <tr>
                    <td colSpan={11} style={{ textAlign: 'center', color: '#94a3b8', padding: 24 }}>
                      No hay publicaciones que coincidan con el filtro actual.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* SUBVIEW 3: INFORMES INTELIGENTES (ETAPA 5D) */}
      {subView === 'reports' ? (
        <div className="intel-placeholder">
          <Sparkles size={28} color="#38bdf8" />
          <h3 style={{ margin: 0 }}>Informes Inteligentes con Gemini — Etapa 5D</h3>
          <p style={{ margin: 0, maxWidth: 540, fontSize: 12, color: '#94a3b8' }}>
            Aquí aparecerán los informes semanales, mensuales y comparativos generados a partir de
            tus mediciones reales en <code>data/stage5/snapshots.jsonl</code> (con las 7 secciones
            obligatorias y verificación anti-alucinación). Se habilitará al aprobar la{' '}
            <strong>Etapa 5D</strong>.
          </p>
        </div>
      ) : null}

      {/* SUBVIEW 4: CENTRO DE COMENTARIOS (ETAPAS 5F-5H) */}
      {subView === 'comments' ? (
        <div className="intel-placeholder">
          <MessageCircle size={28} color="#10b981" />
          <h3 style={{ margin: 0 }}>Centro de Comentarios con Aprobación Humana — Etapas 5F–5H</h3>
          <p style={{ margin: 0, maxWidth: 540, fontSize: 12, color: '#94a3b8' }}>
            Aquí se mostrarán los comentarios clasificados (categorías A–I), las respuestas
            sugeridas por IA con botones <strong>Aprobar y responder</strong>,{' '}
            <strong>Editar</strong> y <strong>Rechazar</strong>, y las alertas de intervención
            humana obligatoria. Actualmente las respuestas automáticas están bloqueadas (
            <code>autoReplyEnabled: false</code>).
          </p>
        </div>
      ) : null}

      {/* SUBVIEW 5: RECOMENDACIONES EDITORIALES (ETAPA 5E) */}
      {subView === 'recommendations' ? (
        <div className="intel-placeholder">
          <Lightbulb size={28} color="#f59e0b" />
          <h3 style={{ margin: 0 }}>Recomendaciones de Contenido (8 Categorías) — Etapa 5E</h3>
          <p style={{ margin: 0, maxWidth: 540, fontSize: 12, color: '#94a3b8' }}>
            Aquí se presentarán propuestas de nuevos temas basadas en rendimiento histórico,
            detección de temas repetidos y preguntas frecuentes de tu audiencia, listas para tu
            revisión sin alterar automáticamente la cola de la Etapa 4.
          </p>
        </div>
      ) : null}
    </div>
  );
};

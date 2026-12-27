import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileBarChart2,
  Info,
  Lightbulb,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';

interface CitedPost {
  igMediaId: string;
  topicTitle: string;
  category: string;
  views: number | null;
  reach: number | null;
  likes: number;
  comments: number;
  shares: number | null;
  saved: number | null;
  saveRateByReachPct: number | null;
  completionProxyPct: number | null;
  reason: string;
}

interface Proposal {
  title: string;
  category: string;
  rationale: string;
  targetDurationSec: number;
  hookIdea: string;
}

interface IntelligenceReportItem {
  reportId: string;
  generatedAt: string;
  periodType: 'weekly' | 'monthly' | 'comparative';
  periodLabel: string;
  provider: 'google-gemini' | 'local-statistical';
  modelUsed: string;
  estimatedCostUsd: number;
  postsAnalyzed: number;
  snapshotsAnalyzed: number;
  performanceSummary: string;
  metricLimitations: string[];
  topPosts: CitedPost[];
  underperformingPosts: CitedPost[];
  detectedPatterns: string[];
  possibleCauses: string[];
  concreteRecommendations: string[];
  newContentProposals: Proposal[];
  periodComparison?: {
    hasComparableData: boolean;
    previousPostCount: number;
    reachChangePct: number | null;
    viewsChangePct: number | null;
    interactionsChangePct: number | null;
    summaryNote: string;
  };
  grounding: {
    verified: boolean;
    checkedPostIds: string[];
    violations: string[];
  };
}

interface ReportsPanelProps {
  geminiConfigured: boolean;
  categories: Record<string, string>;
}

const RD_FMT = new Intl.DateTimeFormat('es-DO', {
  timeZone: 'America/Santo_Domingo',
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const ReportsPanel: React.FC<ReportsPanelProps> = ({ geminiConfigured, categories }) => {
  const [reports, setReports] = useState<IntelligenceReportItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [periodType, setPeriodType] = useState<'weekly' | 'monthly' | 'comparative'>('weekly');
  const [provider, setProvider] = useState<'auto' | 'local' | 'gemini'>('auto');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadReports = useCallback(async () => {
    try {
      const res = await fetch('/api/intelligence/reports');
      const json = (await res.json()) as { reports?: IntelligenceReportItem[]; error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      const list = json.reports ?? [];
      setReports(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0]!.reportId);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando informes.');
    }
  }, [selectedId]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleGenerate = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/intelligence/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periodType, provider }),
      });
      const json = (await res.json()) as {
        report?: IntelligenceReportItem;
        reports?: IntelligenceReportItem[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.reports) setReports(json.reports);
      if (json.report) setSelectedId(json.report.reportId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo generar el informe.');
    } finally {
      setBusy(false);
    }
  };

  const activeReport = reports.find((r) => r.reportId === selectedId) ?? reports[0] ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="intel-card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div>
            <h3>
              <Sparkles size={15} color="#38bdf8" /> Motor de Análisis Inteligente (Gemini + Local
              US$0)
            </h3>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
              Genera informes semanales, mensuales y comparativos con las 7 secciones obligatorias y
              verificación estricta anti-alucinación sobre tus datos reales.
            </div>
          </div>

          <div className="intel-filters">
            <select
              className="intel-select"
              value={periodType}
              onChange={(e) =>
                setPeriodType(e.target.value as 'weekly' | 'monthly' | 'comparative')
              }
              aria-label="Tipo de informe"
            >
              <option value="weekly">Semanal (7 días)</option>
              <option value="monthly">Mensual (30 días)</option>
              <option value="comparative">Comparativo entre períodos</option>
            </select>

            <select
              className="intel-select"
              value={provider}
              onChange={(e) => setProvider(e.target.value as 'auto' | 'local' | 'gemini')}
              aria-label="Motor de análisis"
            >
              <option value="auto">
                Automático ({geminiConfigured ? 'Gemini si autorizado / Local $0' : 'Local $0'})
              </option>
              <option value="local">Motor Estadístico Local (US$0)</option>
              <option value="gemini" disabled={!geminiConfigured}>
                Gemini ({geminiConfigured ? 'Configurado' : 'Sin GEMINI_API_KEY'})
              </option>
            </select>

            <button
              type="button"
              className="intel-btn primary"
              disabled={busy}
              onClick={() => void handleGenerate()}
            >
              <FileBarChart2 size={13} /> {busy ? 'Analizando...' : 'Generar informe'}
            </button>
          </div>
        </div>

        {errorMsg ? (
          <div className="intel-banner danger">
            <AlertTriangle size={14} />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {reports.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {reports.map((r) => (
              <button
                key={r.reportId}
                type="button"
                className={`intel-subtab ${activeReport?.reportId === r.reportId ? 'active' : ''}`}
                onClick={() => setSelectedId(r.reportId)}
              >
                {r.periodType === 'weekly'
                  ? 'Semanal'
                  : r.periodType === 'monthly'
                    ? 'Mensual'
                    : 'Comparativo'}{' '}
                · {RD_FMT.format(new Date(r.generatedAt))}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {!activeReport ? (
        <div className="intel-placeholder">
          <FileBarChart2 size={26} color="#38bdf8" />
          <div style={{ fontSize: 13, fontWeight: 700 }}>Aún no hay informes generados</div>
          <div style={{ fontSize: 12, color: '#94a3b8', maxWidth: 460 }}>
            Selecciona un período (Semanal, Mensual o Comparativo) y pulsa{' '}
            <strong>Generar informe</strong> para analizar las publicaciones sincronizadas.
          </div>
        </div>
      ) : (
        <div className="intel-card" data-testid="active-intelligence-report">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div>
              <h3 style={{ fontSize: 15 }}>{activeReport.periodLabel}</h3>
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                Generado: {RD_FMT.format(new Date(activeReport.generatedAt))} · Motor:{' '}
                <code>{activeReport.modelUsed}</code> · {activeReport.postsAnalyzed} publicaciones ·{' '}
                {activeReport.snapshotsAnalyzed} mediciones
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {activeReport.grounding.verified ? (
                <span className="intel-badge live">
                  <CheckCircle2 size={12} /> Datos 100% verificados
                </span>
              ) : (
                <span className="intel-badge paused">Revisar verificación</span>
              )}
              <span className="intel-badge mock">
                Costo: US${activeReport.estimatedCostUsd.toFixed(2)}
              </span>
            </div>
          </div>

          {/* 1. Resumen del rendimiento */}
          <div className="intel-history-panel">
            <strong>1. Resumen del rendimiento</strong>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: '#e2e8f0' }}>
              {activeReport.performanceSummary}
            </p>
            {activeReport.periodComparison ? (
              <div className="intel-banner info">
                <Info size={14} />
                <span>{activeReport.periodComparison.summaryNote}</span>
              </div>
            ) : null}
          </div>

          {/* 2 y 3. Destacadas y Bajo rendimiento */}
          <div className="intel-two-col">
            <div className="intel-history-panel">
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#34d399' }}>
                <TrendingUp size={14} /> 2. Publicaciones destacadas
              </strong>
              {activeReport.topPosts.map((p) => (
                <div
                  key={p.igMediaId}
                  style={{
                    padding: 10,
                    borderRadius: 8,
                    background: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.25)',
                    fontSize: 12,
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{p.topicTitle}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8', margin: '4px 0' }}>
                    Alcance: {p.reach ?? '—'} · Vistas: {p.views ?? '—'} · Guardados:{' '}
                    {p.saved ?? '—'} ({p.saveRateByReachPct ?? '—'}%) · Com.: {p.comments}
                  </div>
                  <div style={{ color: '#cbd5e1' }}>{p.reason}</div>
                </div>
              ))}
              {activeReport.topPosts.length === 0 ? (
                <div style={{ fontSize: 12, color: '#94a3b8' }}>Sin publicaciones en el período.</div>
              ) : null}
            </div>

            <div className="intel-history-panel">
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#fbbf24' }}>
                <TrendingDown size={14} /> 3. Publicaciones con bajo rendimiento relativo
              </strong>
              {activeReport.underperformingPosts.map((p) => (
                <div
                  key={p.igMediaId}
                  style={{
                    padding: 10,
                    borderRadius: 8,
                    background: 'rgba(245, 158, 11, 0.08)',
                    border: '1px solid rgba(245, 158, 11, 0.25)',
                    fontSize: 12,
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{p.topicTitle}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8', margin: '4px 0' }}>
                    Alcance: {p.reach ?? '—'} · Vistas: {p.views ?? '—'} · Guardados:{' '}
                    {p.saved ?? '—'} ({p.saveRateByReachPct ?? '—'}%) · Com.: {p.comments}
                  </div>
                  <div style={{ color: '#cbd5e1' }}>{p.reason}</div>
                </div>
              ))}
              {activeReport.underperformingPosts.length === 0 ? (
                <div style={{ fontSize: 12, color: '#94a3b8' }}>
                  Se requieren al menos 3 publicaciones para contrastar bajo rendimiento relativo.
                </div>
              ) : null}
            </div>
          </div>

          {/* 4 y 5. Patrones y Causas */}
          <div className="intel-two-col">
            <div className="intel-history-panel">
              <strong>4. Patrones detectados</strong>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.55 }}>
                {activeReport.detectedPatterns.map((pat, i) => (
                  <li key={i}>{pat}</li>
                ))}
              </ul>
            </div>
            <div className="intel-history-panel">
              <strong>5. Explicación de posibles causas</strong>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.55 }}>
                {activeReport.possibleCauses.map((cause, i) => (
                  <li key={i}>{cause}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* 6. Recomendaciones concretas */}
          <div className="intel-history-panel">
            <strong>6. Recomendaciones concretas</strong>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.55 }}>
              {activeReport.concreteRecommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
          </div>

          {/* 7. Propuestas de nuevos contenidos */}
          <div className="intel-history-panel">
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Lightbulb size={14} color="#f59e0b" /> 7. Propuestas de nuevos contenidos (solo
              sugerencias, sin alterar Etapa 4)
            </strong>
            <div className="intel-two-col">
              {activeReport.newContentProposals.map((prop, i) => (
                <div
                  key={i}
                  style={{
                    padding: 10,
                    borderRadius: 8,
                    background: 'rgba(30, 41, 59, 0.6)',
                    border: '1px solid rgba(148, 163, 184, 0.2)',
                    fontSize: 12,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#f8fafc' }}>{prop.title}</div>
                  <div style={{ fontSize: 11, color: '#38bdf8', margin: '4px 0' }}>
                    {categories[prop.category] ?? prop.category} · ~{prop.targetDurationSec}s
                  </div>
                  <div style={{ color: '#cbd5e1', marginBottom: 4 }}>{prop.rationale}</div>
                  <div style={{ fontSize: 11, color: '#fde68a' }}>
                    Gancho sugerido: &ldquo;{prop.hookIdea}&rdquo;
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Limitaciones honestas de métricas */}
          <div className="intel-banner warn">
            <Info size={15} />
            <div>
              <strong>Limitaciones de los indicadores evaluados:</strong>
              <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                {activeReport.metricLimitations.map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

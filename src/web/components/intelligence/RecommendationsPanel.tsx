import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lightbulb,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';

interface CategoryCoverage {
  category: string;
  label: string;
  publishedCount: number;
  avgReach: number | null;
  avgSaveRatePct: number | null;
  status: 'lider' | 'equilibrada' | 'subrepresentada' | 'sin-cobertura';
}

interface RepetitionAlert {
  kind: 'similar-topic' | 'category-saturation';
  category?: string;
  message: string;
  relatedTitles: string[];
  similarityScore?: number;
}

interface RecommendationItem {
  id: string;
  title: string;
  category: string;
  categoryLabel: string;
  objective: 'educativo' | 'comercial' | 'hibrido';
  priorityScore: number;
  targetDurationSec: number;
  suggestedFormat: string;
  hookIdea: string;
  keyPoints: string[];
  ctaIdea: string;
  rationale: string;
  dataSignals: string[];
  matchedAudienceQuestions: string[];
  maxSimilarityToRecent: number;
  status: 'pending' | 'accepted' | 'dismissed';
  reviewerNote?: string;
}

interface RecommendationsPayload {
  generatedAt: string;
  autoApplyToStage4: false;
  categoryCoverage: CategoryCoverage[];
  repetitionAlerts: RepetitionAlert[];
  excludedDuplicatesCount: number;
  audienceQuestionsAnalyzed: string[];
  items: RecommendationItem[];
}

interface RecommendationsPanelProps {
  categories: Record<string, string>;
}

const COVERAGE_LABEL: Record<CategoryCoverage['status'], { text: string; cls: string }> = {
  lider: { text: 'Líder', cls: 'live' },
  equilibrada: { text: 'Equilibrada', cls: 'stage4' },
  subrepresentada: { text: 'Poca presencia', cls: 'mock' },
  'sin-cobertura': { text: 'Sin cobertura', cls: 'paused' },
};

export const RecommendationsPanel: React.FC<RecommendationsPanelProps> = ({ categories }) => {
  const [data, setData] = useState<RecommendationsPayload | null>(null);
  const [focusObjective, setFocusObjective] = useState<'all' | 'educativo' | 'comercial' | 'hibrido'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [faqText, setFaqText] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadRecommendations = useCallback(async () => {
    try {
      const res = await fetch('/api/intelligence/recommendations');
      const json = (await res.json()) as { recommendations?: RecommendationsPayload; error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.recommendations) setData(json.recommendations);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando recomendaciones.');
    }
  }, []);

  useEffect(() => {
    void loadRecommendations();
  }, [loadRecommendations]);

  const handleGenerate = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const audienceQuestions = faqText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const res = await fetch('/api/intelligence/recommendations/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          count: 8,
          focusObjective,
          audienceQuestions,
        }),
      });
      const json = (await res.json()) as { recommendations?: RecommendationsPayload; error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.recommendations) setData(json.recommendations);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error generando recomendaciones.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (
    id: string,
    status: 'pending' | 'accepted' | 'dismissed',
  ) => {
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/intelligence/recommendations/${id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as { recommendations?: RecommendationsPayload; error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.recommendations) setData(json.recommendations);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo actualizar el estado.');
    } finally {
      setBusy(false);
    }
  };

  const visibleItems = useMemo(() => {
    const items = data?.items ?? [];
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [data?.items, categoryFilter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="intel-card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 10,
          }}
        >
          <div>
            <h3>
              <Lightbulb size={15} color="#f59e0b" /> Aprendizaje y Recomendación de Contenido (8
              Categorías)
            </h3>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
              Aprende del rendimiento histórico, evita repetir temas recientes de Etapa 4/5 y cruza
              preguntas frecuentes de la audiencia.
            </div>
          </div>
          <span className="intel-badge stage4">
            <ShieldCheck size={12} /> Solo revisión humana · No altera Etapa 4
          </span>
        </div>

        <div className="intel-filters">
          <select
            className="intel-select"
            value={focusObjective}
            onChange={(e) =>
              setFocusObjective(e.target.value as 'all' | 'educativo' | 'comercial' | 'hibrido')
            }
            aria-label="Objetivo editorial"
          >
            <option value="all">Objetivo: Todos (Educativo + Comercial)</option>
            <option value="educativo">Solo Educativo</option>
            <option value="comercial">Solo Comercial / Negocio</option>
            <option value="hibrido">Solo Híbrido</option>
          </select>

          <select
            className="intel-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrar recomendaciones por categoría"
          >
            <option value="all">Mostrar las 8 categorías</option>
            {Object.entries(categories).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="intel-btn primary"
            disabled={busy}
            onClick={() => void handleGenerate()}
          >
            <Sparkles size={13} /> {busy ? 'Calculando...' : 'Generar recomendaciones'}
          </button>
        </div>

        <textarea
          className="intel-input"
          rows={2}
          style={{ width: '100%', resize: 'vertical', fontFamily: 'inherit' }}
          placeholder="Opcional: pega aquí preguntas frecuentes o dudas recibidas (una por línea) para priorizar temas que respondan a tu audiencia..."
          value={faqText}
          onChange={(e) => setFaqText(e.target.value)}
        />

        {errorMsg ? (
          <div className="intel-banner danger">
            <AlertTriangle size={14} />
            <span>{errorMsg}</span>
          </div>
        ) : null}
      </div>

      {/* Cobertura de las 8 categorías */}
      {data && data.categoryCoverage.length > 0 ? (
        <div className="intel-card">
          <h3>Cobertura editorial actual en las 8 categorías</h3>
          <div className="intel-kpi-grid">
            {data.categoryCoverage.map((cat) => {
              const badge = COVERAGE_LABEL[cat.status];
              return (
                <div className="intel-kpi-card" key={cat.category}>
                  <div className="intel-kpi-label" style={{ justifyContent: 'space-between' }}>
                    <span>{cat.publishedCount} pub.</span>
                    <span className={`intel-badge ${badge.cls}`}>{badge.text}</span>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#f8fafc' }}>{cat.label}</div>
                  <div className="intel-kpi-sub">
                    {cat.avgSaveRatePct !== null
                      ? `Guardados/alcance: ${cat.avgSaveRatePct}%`
                      : 'Oportunidad de diversificación'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Alertas anti-repetición */}
      {data && data.repetitionAlerts.length > 0 ? (
        <div className="intel-banner warn">
          <AlertTriangle size={15} />
          <div>
            <strong>
              Control anti-repetición ({data.excludedDuplicatesCount} ideas similares excluidas):
            </strong>
            <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
              {data.repetitionAlerts.slice(0, 4).map((alert, i) => (
                <li key={i}>{alert.message}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {/* Lista de propuestas para revisión humana */}
      {visibleItems.length === 0 ? (
        <div className="intel-placeholder">
          <Lightbulb size={26} color="#f59e0b" />
          <div style={{ fontSize: 13, fontWeight: 700 }}>
            Pulsa &ldquo;Generar recomendaciones&rdquo; para evaluar las 8 categorías
          </div>
          <div style={{ fontSize: 12, color: '#94a3b8', maxWidth: 480 }}>
            El motor cruza tu rendimiento histórico, detecta temas repetidos en Etapa 4 y propone
            ideas priorizadas para que tú decidas cuáles producir.
          </div>
        </div>
      ) : (
        <div className="intel-two-col" data-testid="recommendations-grid">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="intel-card"
              style={{
                borderColor:
                  item.status === 'accepted'
                    ? 'rgba(16, 185, 129, 0.55)'
                    : item.status === 'dismissed'
                      ? 'rgba(148, 163, 184, 0.2)'
                      : 'rgba(56, 189, 248, 0.28)',
                opacity: item.status === 'dismissed' ? 0.6 : 1,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 6,
                  flexWrap: 'wrap',
                }}
              >
                <span className="intel-badge stage4">{item.categoryLabel}</span>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span className="intel-badge mock">Prioridad {item.priorityScore}/100</span>
                  <span className="intel-badge live" style={{ textTransform: 'capitalize' }}>
                    {item.objective}
                  </span>
                </div>
              </div>

              <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.35 }}>{item.title}</div>

              <div style={{ fontSize: 11, color: '#94a3b8', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <span>
                  <Clock size={11} /> ~{item.targetDurationSec}s
                </span>
                <span>· {item.suggestedFormat}</span>
              </div>

              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.25)',
                  fontSize: 12,
                  color: '#fde68a',
                }}
              >
                <strong>Gancho (3 s):</strong> &ldquo;{item.hookIdea}&rdquo;
              </div>

              <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.45 }}>{item.rationale}</div>

              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 11, color: '#94a3b8' }}>
                {item.keyPoints.map((kp, i) => (
                  <li key={i}>{kp}</li>
                ))}
              </ul>

              {item.matchedAudienceQuestions.length > 0 ? (
                <div
                  style={{
                    fontSize: 11,
                    color: '#a7f3d0',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <MessageSquare size={12} /> Responde a pregunta de audiencia:{' '}
                  <em>&ldquo;{item.matchedAudienceQuestions[0]}&rdquo;</em>
                </div>
              ) : null}

              <div style={{ fontSize: 11, color: '#64748b' }}>
                CTA sugerido: <strong>{item.ctaIdea}</strong>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 'auto' }}>
                <button
                  type="button"
                  className={`intel-btn ${item.status === 'accepted' ? 'primary' : ''}`}
                  disabled={busy}
                  onClick={() => void handleStatusChange(item.id, 'accepted')}
                >
                  <CheckCircle2 size={12} />{' '}
                  {item.status === 'accepted' ? 'Aprobada en lista' : 'Aprobar idea'}
                </button>
                <button
                  type="button"
                  className="intel-btn"
                  disabled={busy}
                  onClick={() =>
                    void handleStatusChange(
                      item.id,
                      item.status === 'dismissed' ? 'pending' : 'dismissed',
                    )
                  }
                >
                  <XCircle size={12} />{' '}
                  {item.status === 'dismissed' ? 'Restaurar' : 'Descartar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

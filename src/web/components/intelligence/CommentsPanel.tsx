import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface CommentCategoryMeta {
  code: string;
  label: string;
  alwaysRequiresHuman: boolean;
  autoReplyEligible: boolean;
  riskLevel: 'bajo' | 'medio' | 'alto';
}

interface CommentClassification {
  category: string;
  categoryLabel: string;
  intent: string;
  sentiment: 'positivo' | 'neutro' | 'negativo' | 'riesgo';
  confidence: number;
  requiresHumanAttention: boolean;
  autoReplyEligible: boolean;
  riskLevel: 'bajo' | 'medio' | 'alto';
  reasons: string[];
}

interface StoredCommentItem {
  igCommentId: string;
  igMediaId: string;
  postTitle: string;
  username: string;
  text: string;
  timestamp: string;
  likeCount: number;
  alreadyRepliedByAccount: boolean;
  workflowStatus: string;
  classification: CommentClassification;
}

interface CommentsApiPayload {
  items: StoredCommentItem[];
  countsByCategory: Record<string, number>;
  summary: {
    total: number;
    pending: number;
    replied: number;
    requiresHuman: number;
  };
  categoryMeta: Record<string, CommentCategoryMeta>;
}

const RD_FMT = new Intl.DateTimeFormat('es-DO', {
  timeZone: 'America/Santo_Domingo',
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const CommentsPanel: React.FC<{ killSwitch: boolean }> = ({ killSwitch }) => {
  const [data, setData] = useState<CommentsApiPayload | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [onlyHuman, setOnlyHuman] = useState(false);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Live classification tester (read-only, zero posts)
  const [testText, setTestText] = useState('');
  const [testResult, setTestResult] = useState<CommentClassification | null>(null);

  const loadComments = useCallback(async () => {
    try {
      const res = await fetch('/api/intelligence/comments');
      const json = (await res.json()) as CommentsApiPayload & { error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setData(json);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando comentarios.');
    }
  }, []);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  const handleSyncComments = async () => {
    setBusy(true);
    setErrorMsg('');
    setNotice('');
    try {
      const res = await fetch('/api/intelligence/comments/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as {
        summary?: {
          skippedByKillSwitch: boolean;
          newCommentsAdded: number;
          duplicatesSkipped: number;
          flaggedForHumanAttention: number;
        };
        comments?: CommentsApiPayload;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.comments) setData(json.comments);
      if (json.summary?.skippedByKillSwitch) {
        setNotice('Lectura detenida por Kill Switch activo.');
      } else if (json.summary) {
        setNotice(
          `Comentarios sincronizados: +${json.summary.newCommentsAdded} nuevos · ${json.summary.duplicatesSkipped} duplicados omitidos · ${json.summary.flaggedForHumanAttention} marcados para atención humana.`,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error sincronizando comentarios.');
    } finally {
      setBusy(false);
    }
  };

  const handleClassifyTest = async () => {
    if (!testText.trim()) return;
    setErrorMsg('');
    try {
      const res = await fetch('/api/intelligence/comments/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: testText }),
      });
      const json = (await res.json()) as { classification?: CommentClassification; error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.classification) setTestResult(json.classification);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error probando clasificación.');
    }
  };

  const visibleComments = useMemo(() => {
    const items = data?.items ?? [];
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.classification.category !== categoryFilter) return false;
      if (onlyHuman && !item.classification.requiresHumanAttention) return false;
      if (!q) return true;
      return (
        item.text.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q) ||
        item.postTitle.toLowerCase().includes(q)
      );
    });
  }, [data?.items, categoryFilter, onlyHuman, search]);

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
              <MessageCircle size={15} color="#10b981" /> Lectura y Clasificación de Comentarios
              (Categorías A–I)
            </h3>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
              Etapa 5F (solo lectura y clasificación segura): nunca borra comentarios, nunca bloquea
              usuarios y aún no publica respuestas hasta la aprobación humana de Etapa 5G.
            </div>
          </div>

          <div className="intel-actions">
            <span className="intel-badge stage4">
              <ShieldCheck size={12} /> 0 respuestas enviadas (Modo lectura)
            </span>
            <button
              type="button"
              className="intel-btn primary"
              disabled={busy || killSwitch}
              onClick={() => void handleSyncComments()}
            >
              <RefreshCw size={13} /> {busy ? 'Leyendo...' : 'Sincronizar comentarios'}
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

        {/* KPI summary */}
        {data ? (
          <div className="intel-kpi-grid">
            <div className="intel-kpi-card">
              <div className="intel-kpi-label">Comentarios recopilados</div>
              <div className="intel-kpi-value">{data.summary.total}</div>
              <div className="intel-kpi-sub">Deduplicados por igCommentId</div>
            </div>
            <div className="intel-kpi-card">
              <div className="intel-kpi-label">Atención humana obligatoria</div>
              <div className="intel-kpi-value" style={{ color: '#f87171' }}>
                {data.summary.requiresHuman}
              </div>
              <div className="intel-kpi-sub">Categorías F, G, H, I bloqueadas para auto-reply</div>
            </div>
            <div className="intel-kpi-card">
              <div className="intel-kpi-label">Pendientes de revisión</div>
              <div className="intel-kpi-value">{data.summary.pending}</div>
              <div className="intel-kpi-sub">Listos para redactar respuesta en Etapa 5G</div>
            </div>
            <div className="intel-kpi-card">
              <div className="intel-kpi-label">Ya respondidos por la cuenta</div>
              <div className="intel-kpi-value" style={{ color: '#34d399' }}>
                {data.summary.replied}
              </div>
              <div className="intel-kpi-sub">Protegidos contra doble respuesta</div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Interactive classifier tester */}
      <div className="intel-card">
        <h3>
          <Sparkles size={14} color="#38bdf8" /> Probador de clasificación A–I (sin publicar nada)
        </h3>
        <div className="intel-filters">
          <input
            type="text"
            className="intel-input"
            placeholder="Escribe cualquier comentario de prueba (p. ej. queja, consulta de precio, duda de Photoshop)..."
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
          />
          <button type="button" className="intel-btn" onClick={() => void handleClassifyTest()}>
            Clasificar prueba
          </button>
        </div>
        {testResult ? (
          <div
            className={`intel-banner ${testResult.requiresHumanAttention ? 'danger' : 'info'}`}
          >
            {testResult.requiresHumanAttention ? (
              <ShieldAlert size={15} />
            ) : (
              <CheckCircle2 size={15} />
            )}
            <span>
              <strong>
                Categoría {testResult.category}: {testResult.categoryLabel}
              </strong>{' '}
              · Intención: <code>{testResult.intent}</code> · Confianza:{' '}
              {Math.round(testResult.confidence * 100)}% ·{' '}
              {testResult.requiresHumanAttention
                ? 'INTERVENCIÓN HUMANA OBLIGATORIA'
                : 'Riesgo bajo/medio'}{' '}
              — {testResult.reasons[0]}
            </span>
          </div>
        ) : null}
      </div>

      {/* Filters & Category Pills */}
      <div className="intel-card">
        <div className="intel-filters">
          <input
            type="search"
            className="intel-input"
            placeholder="Buscar por usuario, comentario o Reel..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="intel-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrar por categoría A-I"
          >
            <option value="all">Todas las categorías (A–I)</option>
            {Object.values(data?.categoryMeta ?? {}).map((meta) => (
              <option key={meta.code} value={meta.code}>
                {meta.code} — {meta.label} ({data?.countsByCategory[meta.code] ?? 0})
              </option>
            ))}
          </select>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              color: '#fecaca',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={onlyHuman}
              onChange={(e) => setOnlyHuman(e.target.checked)}
            />
            Solo atención humana obligatoria
          </label>
        </div>

        {visibleComments.length === 0 ? (
          <div className="intel-placeholder">
            <MessageCircle size={24} color="#10b981" />
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              {data && data.items.length === 0
                ? 'Pulsa "Sincronizar comentarios" para leer y clasificar los comentarios'
                : 'No hay comentarios que coincidan con el filtro actual'}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="comments-list">
            {visibleComments.map((c) => (
              <div
                key={c.igCommentId}
                className="intel-history-panel"
                style={{
                  borderColor: c.classification.requiresHumanAttention
                    ? 'rgba(248, 113, 113, 0.55)'
                    : 'rgba(56, 189, 248, 0.25)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    gap: 8,
                    alignItems: 'center',
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <strong>@{c.username}</strong>
                    <span className="intel-badge stage4">
                      {c.classification.category} · {c.classification.categoryLabel}
                    </span>
                    {c.classification.requiresHumanAttention ? (
                      <span className="intel-badge paused">
                        <ShieldAlert size={11} /> Atención humana obligatoria
                      </span>
                    ) : (
                      <span className="intel-badge live">Riesgo {c.classification.riskLevel}</span>
                    )}
                  </div>
                  <span style={{ fontSize: 11, color: '#94a3b8' }}>
                    {RD_FMT.format(new Date(c.timestamp))}
                  </span>
                </div>

                <div style={{ fontSize: 13, color: '#f8fafc', lineHeight: 1.5 }}>
                  &ldquo;{c.text}&rdquo;
                </div>

                <div style={{ fontSize: 11, color: '#94a3b8' }}>
                  Reel: <strong>{c.postTitle}</strong> · Intención:{' '}
                  <code>{c.classification.intent}</code> · Sentimiento: {c.classification.sentiment}{' '}
                  · Motivo: {c.classification.reasons[0]}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

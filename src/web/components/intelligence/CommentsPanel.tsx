import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { AutoReplyPolicyCard } from './AutoReplyPolicyCard';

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
  suggestedReply?: string;
  approvedReplyText?: string;
  publishedReplyId?: string;
  repliedAt?: string;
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
    rejected?: number;
  };
  categoryMeta: Record<string, CommentCategoryMeta>;
}

const RD_FMT = new Intl.DateTimeFormat('es-DO', {
  timeZone: 'America/Santo_Domingo',
  dateStyle: 'medium',
  timeStyle: 'short',
});

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  unreviewed: { label: 'Sin borrador', cls: 'mock' },
  draft_ready: { label: 'Borrador listo', cls: 'stage4' },
  edited: { label: 'Editado (pendiente aprobar)', cls: 'stage4' },
  replied: { label: 'Respondido', cls: 'live' },
  rejected: { label: 'Rechazado', cls: 'paused' },
  ignored_spam: { label: 'Spam archivado', cls: 'paused' },
  human_escalated: { label: 'Revisión humana obligatoria', cls: 'paused' },
};

export const CommentsPanel: React.FC<{ killSwitch: boolean }> = ({ killSwitch }) => {
  const [data, setData] = useState<CommentsApiPayload | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'replied' | 'rejected'>('all');
  const [onlyHuman, setOnlyHuman] = useState(false);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Inline edit state per comment
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraftText, setEditDraftText] = useState('');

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

  const handleDraftAll = async () => {
    setBusy(true);
    setErrorMsg('');
    setNotice('');
    try {
      const res = await fetch('/api/intelligence/comments/draft-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as {
        draftedCount?: number;
        comments?: CommentsApiPayload;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.comments) setData(json.comments);
      setNotice(
        `Borradores generados para ${json.draftedCount ?? 0} comentarios (0 respuestas enviadas sin tu aprobación).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error generando borradores.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (igCommentId: string) => {
    setBusy(true);
    setErrorMsg('');
    setNotice('');
    try {
      const res = await fetch(`/api/intelligence/comments/${igCommentId}/edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: editDraftText }),
      });
      const json = (await res.json()) as { comments?: CommentsApiPayload; error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.comments) setData(json.comments);
      setEditingId(null);
      setEditDraftText('');
      setNotice('Edición guardada. Pulsa "Aprobar y responder" cuando quieras publicarla.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error guardando edición.');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveAndReply = async (igCommentId: string, overrideText?: string) => {
    setBusy(true);
    setErrorMsg('');
    setNotice('');
    try {
      const res = await fetch(`/api/intelligence/comments/${igCommentId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(overrideText ? { text: overrideText } : {}),
      });
      const json = (await res.json()) as {
        publishResult?: { publishedReplyId: string; simulated: boolean };
        comments?: CommentsApiPayload;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.comments) setData(json.comments);
      if (editingId === igCommentId) {
        setEditingId(null);
        setEditDraftText('');
      }
      setNotice(
        `Respuesta aprobada y publicada (${json.publishResult?.simulated ? 'Modo Simulado US$0' : 'En vivo'} · ID: ${json.publishResult?.publishedReplyId ?? 'ok'}).`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo aprobar la respuesta.');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (igCommentId: string) => {
    setBusy(true);
    setErrorMsg('');
    setNotice('');
    try {
      const res = await fetch(`/api/intelligence/comments/${igCommentId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Rechazada por el administrador desde el panel' }),
      });
      const json = (await res.json()) as { comments?: CommentsApiPayload; error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.comments) setData(json.comments);
      if (editingId === igCommentId) setEditingId(null);
      setNotice('Respuesta rechazada y archivada (no se publicó nada en Instagram).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error rechazando respuesta.');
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
      if (statusFilter === 'replied' && !item.alreadyRepliedByAccount && item.workflowStatus !== 'replied') {
        return false;
      }
      if (
        statusFilter === 'rejected' &&
        item.workflowStatus !== 'rejected' &&
        item.workflowStatus !== 'ignored_spam'
      ) {
        return false;
      }
      if (
        statusFilter === 'pending' &&
        (item.alreadyRepliedByAccount ||
          item.workflowStatus === 'replied' ||
          item.workflowStatus === 'rejected' ||
          item.workflowStatus === 'ignored_spam')
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.text.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q) ||
        item.postTitle.toLowerCase().includes(q)
      );
    });
  }, [data?.items, categoryFilter, statusFilter, onlyHuman, search]);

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
              <MessageCircle size={15} color="#10b981" /> Centro de Comentarios y Aprobación Humana
              (Categorías A–I)
            </h3>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
              Etapa 5G: ninguna respuesta se publica sin tu aprobación explícita (Aprobar y
              responder / Editar / Rechazar). Nunca elimina comentarios ni bloquea usuarios.
            </div>
          </div>

          <div className="intel-actions">
            <span className="intel-badge stage4">
              <ShieldCheck size={12} /> Aprobación humana obligatoria
            </span>
            <button
              type="button"
              className="intel-btn"
              disabled={busy || killSwitch}
              onClick={() => void handleSyncComments()}
            >
              <RefreshCw size={13} /> Sincronizar
            </button>
            <button
              type="button"
              className="intel-btn primary"
              disabled={busy}
              onClick={() => void handleDraftAll()}
            >
              <Sparkles size={13} /> Generar borradores IA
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
              <div className="intel-kpi-label">Pendientes de aprobación</div>
              <div className="intel-kpi-value">{data.summary.pending}</div>
              <div className="intel-kpi-sub">Esperando Aprobar, Editar o Rechazar</div>
            </div>
            <div className="intel-kpi-card">
              <div className="intel-kpi-label">Respondidos</div>
              <div className="intel-kpi-value" style={{ color: '#34d399' }}>
                {data.summary.replied}
              </div>
              <div className="intel-kpi-sub">Protegidos contra doble respuesta</div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Stage 5H Controlled Auto-Reply Policy Card */}
      <AutoReplyPolicyCard
        killSwitch={killSwitch}
        onCommentsChanged={() => {
          void loadComments();
        }}
      />

      {/* Interactive classifier tester */}
      <div className="intel-card">
        <h3>
          <Sparkles size={14} color="#38bdf8" /> Probador de clasificación A–I (sin publicar nada)
        </h3>
        <div className="intel-filters">
          <input
            type="text"
            className="intel-input"
            placeholder="Escribe cualquier comentario de prueba..."
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
          />
          <button type="button" className="intel-btn" onClick={() => void handleClassifyTest()}>
            Clasificar prueba
          </button>
        </div>
        {testResult ? (
          <div className={`intel-banner ${testResult.requiresHumanAttention ? 'danger' : 'info'}`}>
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
              {Math.round(testResult.confidence * 100)}% — {testResult.reasons[0]}
            </span>
          </div>
        ) : null}
      </div>

      {/* Filters & Comment Queue */}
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
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'pending' | 'replied' | 'rejected')
            }
            aria-label="Filtrar por estado de aprobación"
          >
            <option value="all">Estado: Todos</option>
            <option value="pending">Pendientes de aprobación</option>
            <option value="replied">Respondidos</option>
            <option value="rejected">Rechazados / Spam</option>
          </select>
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
            Solo atención humana
          </label>
        </div>

        {visibleComments.length === 0 ? (
          <div className="intel-placeholder">
            <MessageCircle size={24} color="#10b981" />
            <div style={{ fontSize: 13, fontWeight: 700 }}>
              No hay comentarios en esta vista. Pulsa &ldquo;Sincronizar&rdquo; si aún no cargaste
              comentarios.
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="comments-list">
            {visibleComments.map((c) => {
              const badge = STATUS_BADGE[c.workflowStatus] ?? {
                label: c.workflowStatus,
                cls: 'mock',
              };
              const isReplied = c.alreadyRepliedByAccount || c.workflowStatus === 'replied';
              const isRejected =
                c.workflowStatus === 'rejected' || c.workflowStatus === 'ignored_spam';
              const isEditing = editingId === c.igCommentId;
              const isSpamGuidance =
                c.suggestedReply?.startsWith('Recomendación de seguridad: NO responder') ?? false;

              return (
                <div
                  key={c.igCommentId}
                  className="intel-history-panel"
                  style={{
                    borderColor: isReplied
                      ? 'rgba(16, 185, 129, 0.5)'
                      : c.classification.requiresHumanAttention
                        ? 'rgba(248, 113, 113, 0.55)'
                        : 'rgba(56, 189, 248, 0.28)',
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
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      <strong>@{c.username}</strong>
                      <span className="intel-badge stage4">
                        {c.classification.category} · {c.classification.categoryLabel}
                      </span>
                      <span className={`intel-badge ${badge.cls}`}>{badge.label}</span>
                      {c.classification.requiresHumanAttention ? (
                        <span className="intel-badge paused">
                          <ShieldAlert size={11} /> Atención humana
                        </span>
                      ) : null}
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
                    <code>{c.classification.intent}</code>
                  </div>

                  {/* Reply box / Inline editor */}
                  {isReplied ? (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: 'rgba(16, 185, 129, 0.1)',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                        fontSize: 12,
                      }}
                    >
                      <div style={{ color: '#34d399', fontWeight: 700, marginBottom: 4 }}>
                        Respuesta publicada ({c.publishedReplyId ?? 'confirmada'}) ·{' '}
                        {c.repliedAt ? RD_FMT.format(new Date(c.repliedAt)) : ''}
                      </div>
                      <div style={{ color: '#e2e8f0' }}>
                        {c.approvedReplyText ?? c.suggestedReply ?? 'Respondido previamente.'}
                      </div>
                    </div>
                  ) : isEditing ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <textarea
                        className="intel-input"
                        rows={3}
                        style={{ width: '100%', fontFamily: 'inherit', resize: 'vertical' }}
                        value={editDraftText}
                        onChange={(e) => setEditDraftText(e.target.value)}
                      />
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        <button
                          type="button"
                          className="intel-btn primary"
                          disabled={busy}
                          onClick={() => void handleSaveEdit(c.igCommentId)}
                        >
                          <CheckCircle2 size={12} /> Guardar edición
                        </button>
                        <button
                          type="button"
                          className="intel-btn"
                          disabled={busy}
                          onClick={() => {
                            setEditingId(null);
                            setEditDraftText('');
                          }}
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : c.suggestedReply ? (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: isSpamGuidance
                          ? 'rgba(239, 68, 68, 0.12)'
                          : 'rgba(30, 41, 59, 0.7)',
                        border: isSpamGuidance
                          ? '1px solid rgba(248, 113, 113, 0.4)'
                          : '1px solid rgba(56, 189, 248, 0.25)',
                        fontSize: 12,
                      }}
                    >
                      <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 4 }}>
                        <strong>Respuesta sugerida (personalidad FotoAprendizaje):</strong>
                      </div>
                      <div style={{ color: '#f1f5f9', lineHeight: 1.5 }}>{c.suggestedReply}</div>
                    </div>
                  ) : null}

                  {/* 3 Mandatory Human Approval Actions */}
                  {!isReplied && !isRejected && !isEditing ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <button
                        type="button"
                        className="intel-btn primary"
                        disabled={busy || killSwitch || !c.suggestedReply || isSpamGuidance}
                        onClick={() => void handleApproveAndReply(c.igCommentId)}
                      >
                        <Send size={12} /> Aprobar y responder
                      </button>
                      <button
                        type="button"
                        className="intel-btn"
                        disabled={busy}
                        onClick={() => {
                          setEditingId(c.igCommentId);
                          setEditDraftText(isSpamGuidance ? '' : (c.suggestedReply ?? ''));
                        }}
                      >
                        <Edit3 size={12} /> Editar respuesta
                      </button>
                      <button
                        type="button"
                        className="intel-btn danger"
                        disabled={busy}
                        onClick={() => void handleReject(c.igCommentId)}
                      >
                        <XCircle size={12} /> Rechazar respuesta
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

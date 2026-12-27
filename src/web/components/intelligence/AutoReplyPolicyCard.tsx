import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from 'lucide-react';

interface AutoReplyPolicyDto {
  enabledCategories: Array<'A' | 'B' | 'C' | 'E'>;
  minConfidence: number;
  maxAutoRepliesPerHour: number;
  maxAutoRepliesPerDay: number;
  minCooldownSecondsBetweenReplies: number;
  requirePreApprovedTemplateOnly: boolean;
}

interface AutoReplyEvaluationDto {
  igCommentId: string;
  username: string;
  category: string;
  eligible: boolean;
  decision: string;
  reason: string;
  candidateReply?: string;
}

interface AutoReplyStatusPayload {
  autoReplyEnabled: boolean;
  killSwitch: boolean;
  adapterMode: string;
  policy: AutoReplyPolicyDto;
  allowedCandidateCategories: Array<'A' | 'B' | 'C' | 'E'>;
  hardBlockedCategories: string[];
  usage: {
    repliedLastHour: number;
    repliedLast24h: number;
    lastAutoReplyAt: string | null;
    secondsSinceLastAutoReply: number | null;
  };
  eligibleNowCount: number;
  eligibleIfEnabledCount: number;
  preview: AutoReplyEvaluationDto[];
}

const SAFE_LABELS: Record<'A' | 'B' | 'C' | 'E', string> = {
  E: 'E · Agradecimientos y comentarios positivos',
  A: 'A · Preguntas frecuentes de fotografía',
  B: 'B · Orientación general de cámaras y equipos',
  C: 'C · Conceptos básicos de Photoshop y edición',
};

const LOCKED_LABELS: Record<string, string> = {
  D: 'D · Cursos/Servicios (requiere info validada)',
  F: 'F · Consultas comerciales',
  G: 'G · Quejas o reclamos',
  H: 'H · Ofensivos o spam',
  I: 'I · Intervención humana obligatoria',
};

export const AutoReplyPolicyCard: React.FC<{
  killSwitch: boolean;
  onCommentsChanged: () => void;
}> = ({ killSwitch, onCommentsChanged }) => {
  const [status, setStatus] = useState<AutoReplyStatusPayload | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [categories, setCategories] = useState<Array<'A' | 'B' | 'C' | 'E'>>(['E']);
  const [maxHour, setMaxHour] = useState(5);
  const [maxDay, setMaxDay] = useState(20);
  const [cooldownSec, setCooldownSec] = useState(60);
  const [templatesOnly, setTemplatesOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [lastEval, setLastEval] = useState<AutoReplyEvaluationDto[] | null>(null);

  const loadPolicy = useCallback(async () => {
    try {
      const res = await fetch('/api/intelligence/auto-reply/policy');
      const json = (await res.json()) as AutoReplyStatusPayload & { error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setStatus(json);
      setEnabled(json.autoReplyEnabled);
      setCategories(json.policy.enabledCategories);
      setMaxHour(json.policy.maxAutoRepliesPerHour);
      setMaxDay(json.policy.maxAutoRepliesPerDay);
      setCooldownSec(json.policy.minCooldownSecondsBetweenReplies);
      setTemplatesOnly(json.policy.requirePreApprovedTemplateOnly);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando política de Etapa 5H.');
    }
  }, []);

  useEffect(() => {
    void loadPolicy();
  }, [loadPolicy, killSwitch]);

  const toggleCategory = (cat: 'A' | 'B' | 'C' | 'E') => {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const handleSavePolicy = async (nextEnabled?: boolean) => {
    setBusy(true);
    setErrorMsg('');
    setNotice('');
    try {
      const targetEnabled = nextEnabled !== undefined ? nextEnabled : enabled;
      const res = await fetch('/api/intelligence/auto-reply/policy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          autoReplyEnabled: targetEnabled,
          policy: {
            enabledCategories: categories,
            maxAutoRepliesPerHour: maxHour,
            maxAutoRepliesPerDay: maxDay,
            minCooldownSecondsBetweenReplies: cooldownSec,
            requirePreApprovedTemplateOnly: templatesOnly,
          },
        }),
      });
      const json = (await res.json()) as {
        status?: AutoReplyStatusPayload;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.status) {
        setStatus(json.status);
        setEnabled(json.status.autoReplyEnabled);
      }
      setNotice(
        targetEnabled
          ? 'Política guardada: respuestas automáticas controladas ACTIVAS únicamente para las categorías seguras autorizadas.'
          : 'Política guardada: respuestas automáticas DESACTIVADAS (solo aprobación humana manual).',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error guardando política.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunCycle = async (dryRun: boolean) => {
    setBusy(true);
    setErrorMsg('');
    setNotice('');
    try {
      const res = await fetch('/api/intelligence/auto-reply/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun }),
      });
      const json = (await res.json()) as {
        result?: {
          dryRun: boolean;
          evaluatedCount: number;
          eligibleCount: number;
          repliedCount: number;
          blockedCount: number;
          evaluations: AutoReplyEvaluationDto[];
        };
        status?: AutoReplyStatusPayload;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      if (json.status) setStatus(json.status);
      if (json.result) {
        setLastEval(json.result.evaluations);
        setNotice(
          json.result.dryRun
            ? `Simulación Dry-Run completada: ${json.result.eligibleCount} elegibles · ${json.result.blockedCount} bloqueados (0 respuestas enviadas).`
            : `Ciclo controlado completado (${status?.adapterMode ?? 'mock'}): ${json.result.repliedCount} respondidos · ${json.result.blockedCount} protegidos/bloqueados.`,
        );
      }
      if (!dryRun) {
        onCommentsChanged();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error ejecutando ciclo de Etapa 5H.');
    } finally {
      setBusy(false);
    }
  };

  return (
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
            <Bot size={15} color="#a78bfa" /> Respuestas Automáticas Controladas (Etapa 5H)
          </h3>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
            Desactivado por defecto. Solo permite automatizar categorías seguras autorizadas con
            límites por hora/día, enfriamiento, validación de seguridad y bloqueo duro en código
            para D, F, G, H e I.
          </div>
        </div>
        <div className="intel-actions">
          <span className={`intel-badge ${enabled && !killSwitch ? 'live' : 'paused'}`}>
            {enabled && !killSwitch ? (
              <>
                <ShieldCheck size={12} /> Auto-reply ACTIVO ({status?.adapterMode ?? 'mock'})
              </>
            ) : (
              <>
                <Lock size={12} /> Auto-reply DESACTIVADO
              </>
            )}
          </span>
          {status ? (
            <span className="intel-badge mock">
              Uso: {status.usage.repliedLastHour}/{status.policy.maxAutoRepliesPerHour} hora ·{' '}
              {status.usage.repliedLast24h}/{status.policy.maxAutoRepliesPerDay} día
            </span>
          ) : null}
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

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 12,
          marginTop: 10,
        }}
      >
        {/* Safe allowlist */}
        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: 'rgba(15, 23, 42, 0.7)',
            border: '1px solid rgba(52, 211, 153, 0.25)',
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, color: '#6ee7b7', marginBottom: 8 }}>
            Categorías seguras autorizables (lista blanca)
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(['E', 'A', 'B', 'C'] as const).map((code) => (
              <label
                key={code}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12,
                  color: '#e2e8f0',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={categories.includes(code)}
                  onChange={() => toggleCategory(code)}
                />
                <span>{SAFE_LABELS[code]}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Hard-blocked categories */}
        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: 'rgba(127, 29, 29, 0.16)',
            border: '1px solid rgba(248, 113, 113, 0.3)',
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, color: '#fca5a5', marginBottom: 8 }}>
            <ShieldAlert size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Bloqueo duro en código (siempre requieren humano)
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {Object.entries(LOCKED_LABELS).map(([code, label]) => (
              <div
                key={code}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 11.5,
                  color: '#fecaca',
                }}
              >
                <Lock size={11} color="#f87171" />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Limits & master toggle */}
        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: 'rgba(15, 23, 42, 0.7)',
            border: '1px solid rgba(148, 163, 184, 0.2)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, color: '#c4b5fd' }}>
            <Sliders size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Límites de frecuencia y seguridad
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <label style={{ fontSize: 11, color: '#94a3b8' }}>
              Máx / hora
              <input
                type="number"
                min={1}
                max={30}
                className="intel-input"
                style={{ width: '100%', marginTop: 4 }}
                value={maxHour}
                onChange={(e) => setMaxHour(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
              />
            </label>
            <label style={{ fontSize: 11, color: '#94a3b8' }}>
              Máx / 24h
              <input
                type="number"
                min={1}
                max={100}
                className="intel-input"
                style={{ width: '100%', marginTop: 4 }}
                value={maxDay}
                onChange={(e) =>
                  setMaxDay(Math.max(1, Math.min(100, Number(e.target.value) || 1)))
                }
              />
            </label>
            <label style={{ fontSize: 11, color: '#94a3b8' }}>
              Pausa (seg)
              <input
                type="number"
                min={0}
                max={3600}
                className="intel-input"
                style={{ width: '100%', marginTop: 4 }}
                value={cooldownSec}
                onChange={(e) =>
                  setCooldownSec(Math.max(0, Math.min(3600, Number(e.target.value) || 0)))
                }
              />
            </label>
          </div>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 11.5,
              color: '#cbd5e1',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={templatesOnly}
              onChange={(e) => setTemplatesOnly(e.target.checked)}
            />
            Solo respuestas de plantillas pre-aprobadas
          </label>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              fontWeight: 700,
              color: enabled ? '#6ee7b7' : '#fbbf24',
              cursor: killSwitch ? 'not-allowed' : 'pointer',
            }}
          >
            <input
              type="checkbox"
              disabled={killSwitch || busy}
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
            Habilitar respuestas automáticas controladas
          </label>
        </div>
      </div>

      <div className="intel-actions" style={{ marginTop: 12 }}>
        <button
          type="button"
          className="intel-btn primary"
          disabled={busy}
          onClick={() => void handleSavePolicy()}
        >
          <ShieldCheck size={13} /> Guardar política 5H
        </button>
        <button
          type="button"
          className="intel-btn"
          disabled={busy}
          onClick={() => void handleRunCycle(true)}
        >
          <Play size={13} /> Simular ciclo (Dry-Run)
        </button>
        <button
          type="button"
          className="intel-btn"
          disabled={busy || !status?.autoReplyEnabled || killSwitch}
          onClick={() => void handleRunCycle(false)}
          title="Solo disponible cuando autoReplyEnabled está guardado como activo y Kill Switch está apagado"
        >
          <Bot size={13} /> Ejecutar ciclo controlado
        </button>
      </div>

      {lastEval && lastEval.length > 0 ? (
        <div
          style={{
            marginTop: 12,
            padding: 10,
            borderRadius: 10,
            background: 'rgba(2, 6, 23, 0.72)',
            border: '1px solid rgba(148, 163, 184, 0.2)',
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 6 }}>
            Resultado del último análisis de política ({lastEval.length} comentarios evaluados):
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {lastEval.map((ev) => (
              <div
                key={ev.igCommentId}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: 6,
                  fontSize: 11.5,
                  padding: '5px 8px',
                  borderRadius: 6,
                  background: ev.eligible
                    ? 'rgba(16, 185, 129, 0.1)'
                    : 'rgba(148, 163, 184, 0.08)',
                }}
              >
                <span>
                  <strong>@{ev.username}</strong> ({ev.category}) —{' '}
                  <span style={{ color: ev.eligible ? '#6ee7b7' : '#cbd5e1' }}>{ev.reason}</span>
                </span>
                <span className={`intel-badge ${ev.eligible ? 'live' : 'paused'}`}>
                  {ev.eligible ? 'Elegible' : 'Bloqueado'}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
};

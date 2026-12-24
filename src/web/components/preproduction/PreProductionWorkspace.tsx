import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clapperboard,
  Eye,
  Film,
  Image as ImageIcon,
  Lock,
  Palette,
  Play,
  ShieldCheck,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import { type VideoProjectSpec } from '../../../core/schema/storyboard.schema';
import {
  type ApprovalStatus,
  type CameraAngle,
  type CharacterRepresentationMode,
  type EmotionalBeat,
  type FramingRule,
  type GazeDirection,
  type LightDirection,
  type LightingMood,
  type MotivatedTransition,
  type PreProductionPackage,
  type RenderMode,
  type ShotDirectionSpec,
  type ShotType,
} from '../../../core/preproduction/preproduction.schema';
import { type GateEvaluationResult } from '../../../core/preproduction/gate';

export type PreProdSubTab =
  | 'graphic-board'
  | 'visual-script'
  | 'characters'
  | 'environments'
  | 'continuity-gate';

export interface AnimaticExportState {
  status: 'idle' | 'running' | 'done' | 'error';
  percent: number;
  message: string;
  animaticUrl?: string;
  contactSheetUrl?: string;
  renderElapsedSec?: number;
}

export interface PreProductionWorkspaceProps {
  spec: VideoProjectSpec;
  preprod: PreProductionPackage;
  gateEval: GateEvaluationResult;
  selectedSceneId: string;
  animaticState: AnimaticExportState;
  onSelectScene: (sceneId: string) => void;
  onUpdatePreprod: (next: PreProductionPackage) => void;
  onApproveAll: () => void;
  onRunAnimatic: () => void;
  onUploadReference: (
    targetKind: 'character' | 'env-bg' | 'env-mid' | 'env-fg' | 'shot-plate',
    targetId: string,
    file: File,
  ) => Promise<void>;
}

const ShotBlueprintCardSvg: React.FC<{
  shot: ShotDirectionSpec;
  cameraPreset: string;
  headline: string;
  durationSec: number;
  showGuides: boolean;
}> = ({ shot, cameraPreset, headline, durationSec, showGuides }) => {
  const cx =
    shot.framingRule === 'rule-of-thirds-left'
      ? 95
      : shot.framingRule === 'rule-of-thirds-right'
        ? 175
        : 135;

  return (
    <svg viewBox="0 0 270 480" style={{ width: '100%', display: 'block', borderRadius: 10 }}>
      <defs>
        <linearGradient id={`sb-${shot.shotCode}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={shot.colorSwatch.shadow} />
          <stop offset="60%" stopColor="#111827" />
          <stop offset="100%" stopColor={shot.colorSwatch.key} stopOpacity="0.45" />
        </linearGradient>
      </defs>
      <rect width="270" height="480" fill={`url(#sb-${shot.shotCode})`} />
      {showGuides ? (
        <g stroke="#94A3B8" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="4 4">
          <line x1="90" y1="0" x2="90" y2="480" />
          <line x1="180" y1="0" x2="180" y2="480" />
          <line x1="0" y1="160" x2="270" y2="160" />
          <line x1="0" y1="320" x2="270" y2="320" />
          <rect x="18" y="46" width="222" height="364" rx="10" fill="none" stroke="#38BDF8" strokeOpacity="0.4" />
        </g>
      ) : null}

      {/* Subject framing silhouette */}
      <circle
        cx={cx}
        cy={shot.shotType === 'wide' ? 215 : 198}
        r={shot.shotType === 'close-up' ? 42 : shot.shotType === 'wide' ? 22 : 31}
        fill={`${shot.colorSwatch.key}33`}
        stroke={shot.colorSwatch.accent}
        strokeWidth="2.2"
      />
      <path
        d={`M${cx - 52} 312 C${cx - 46} 252 ${cx - 24} 238 ${cx} 238 C${cx + 24} 238 ${cx + 46} 252 ${cx + 52} 312 Z`}
        fill={`${shot.colorSwatch.key}22`}
        stroke={shot.colorSwatch.accent}
        strokeWidth="2.2"
      />

      {/* Camera arrow indicator */}
      {showGuides ? (
        <g stroke={shot.colorSwatch.accent} strokeWidth="2" fill="none" strokeLinecap="round">
          {cameraPreset === 'zoomIn' || cameraPreset === 'focusPoint' ? (
            <>
              <path d="M46 112 L74 140 M74 140 L74 126 M74 140 L60 140" />
              <path d="M224 112 L196 140 M196 140 L196 126 M196 140 L210 140" />
            </>
          ) : (
            <path d="M72 332 L198 332 M186 324 L198 332 L186 340" />
          )}
        </g>
      ) : null}

      {/* Top shot label */}
      <rect x="12" y="12" width="246" height="28" rx="8" fill="rgba(9,13,22,0.86)" />
      <text x="22" y="30" fill={shot.colorSwatch.accent} fontSize="12" fontFamily="monospace" fontWeight="800">
        {shot.shotCode}
      </text>
      <text x="74" y="30" fill="#F8FAFC" fontSize="10.5" fontFamily="sans-serif" fontWeight="700">
        {shot.shotType.toUpperCase()} · {durationSec.toFixed(1)}s
      </text>

      {/* Headline placement box */}
      <rect x="18" y="60" width="234" height="40" rx="8" fill="rgba(9,13,22,0.72)" />
      <text x="26" y="84" fill="#FFFFFF" fontSize="11" fontFamily="sans-serif" fontWeight="700">
        {headline.length > 30 ? `${headline.slice(0, 29)}…` : headline}
      </text>

      {/* Caption safe marker */}
      <rect x="26" y="408" width="218" height="28" rx="8" fill="rgba(9,13,22,0.88)" stroke={shot.colorSwatch.accent} strokeOpacity="0.5" />
      <text x="135" y="426" textAnchor="middle" fill="#CBD5E1" fontSize="10" fontFamily="monospace">
        SUBTÍTULOS · {cameraPreset}
      </text>

      {/* Color Script swatches */}
      <rect x="14" y="448" width="76" height="18" rx="4" fill={shot.colorSwatch.shadow} stroke="#475569" />
      <rect x="97" y="448" width="76" height="18" rx="4" fill={shot.colorSwatch.key} />
      <rect x="180" y="448" width="76" height="18" rx="4" fill={shot.colorSwatch.accent} />
    </svg>
  );
};

export const PreProductionWorkspace: React.FC<PreProductionWorkspaceProps> = ({
  spec,
  preprod,
  gateEval,
  selectedSceneId,
  animaticState,
  onSelectScene,
  onUpdatePreprod,
  onApproveAll,
  onRunAnimatic,
  onUploadReference,
}) => {
  const [subTab, setSubTab] = useState<PreProdSubTab>('graphic-board');
  const [showGuides, setShowGuides] = useState(true);

  const sceneMap = new Map(spec.scenes.map((s) => [s.id, s]));
  const selectedShot =
    preprod.visualScript.find((s) => s.sceneId === selectedSceneId) ?? preprod.visualScript[0];

  function patchShot(sceneId: string, patch: Partial<ShotDirectionSpec>): void {
    onUpdatePreprod({
      ...preprod,
      visualScript: preprod.visualScript.map((sh) =>
        sh.sceneId === sceneId ? { ...sh, ...patch } : sh,
      ),
    });
  }

  function patchCharacter(charId: string, patch: Partial<PreProductionPackage['characters'][number]>): void {
    onUpdatePreprod({
      ...preprod,
      characters: preprod.characters.map((c) =>
        c.id === charId
          ? {
              ...c,
              ...patch,
              approvedAt: patch.status === 'approved' ? new Date().toISOString() : c.approvedAt,
            }
          : c,
      ),
    });
  }

  function patchEnvironment(envId: string, patch: Partial<PreProductionPackage['environments'][number]>): void {
    onUpdatePreprod({
      ...preprod,
      environments: preprod.environments.map((e) =>
        e.id === envId
          ? {
              ...e,
              ...patch,
              approvedAt: patch.status === 'approved' ? new Date().toISOString() : e.approvedAt,
            }
          : e,
      ),
    });
  }

  function toggleGateFlag(
    key:
      | 'visualScriptApproved'
      | 'charactersApproved'
      | 'environmentsApproved'
      | 'storyboardApproved'
      | 'animaticApproved',
  ): void {
    onUpdatePreprod({
      ...preprod,
      gate: {
        ...preprod.gate,
        [key]: !preprod.gate[key],
      },
    });
  }

  return (
    <div className="preprod-wrap">
      {/* Sub-navigation for the 7 Stage 3 pillars */}
      <div className="preprod-subtabs">
        <button
          type="button"
          className={`chip-btn ${subTab === 'graphic-board' ? 'active' : ''}`}
          onClick={() => setSubTab('graphic-board')}
        >
          <Clapperboard size={13} /> Storyboard Gráfico
        </button>
        <button
          type="button"
          className={`chip-btn ${subTab === 'visual-script' ? 'active' : ''}`}
          onClick={() => setSubTab('visual-script')}
        >
          <Eye size={13} /> Guion Visual ({preprod.visualScript.length})
        </button>
        <button
          type="button"
          className={`chip-btn ${subTab === 'characters' ? 'active' : ''}`}
          onClick={() => setSubTab('characters')}
        >
          <Users size={13} /> Personajes ({preprod.characters.length})
        </button>
        <button
          type="button"
          className={`chip-btn ${subTab === 'environments' ? 'active' : ''}`}
          onClick={() => setSubTab('environments')}
        >
          <Palette size={13} /> Escenarios y Color Script
        </button>
        <button
          type="button"
          className={`chip-btn ${subTab === 'continuity-gate' ? 'active' : ''}`}
          onClick={() => setSubTab('continuity-gate')}
        >
          <ShieldCheck size={13} /> Animatic y Aprobación ({gateEval.gateProgress.completed}/5)
        </button>
      </div>

      {/* 1. GRAPHIC STORYBOARD 9:16 */}
      {subTab === 'graphic-board' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Viñetas 9:16 pre-render con encuadre, flechas de cámara, zonas seguras y Color Script.
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowGuides((v) => !v)}
              >
                {showGuides ? 'Ocultar Guías' : 'Ver Guías'}
              </button>
              <a
                href={`/api/projects/${spec.meta.slug}/contact-sheet`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary"
                style={{ textDecoration: 'none' }}
              >
                <ImageIcon size={13} /> Hoja de Contacto HTML
              </a>
            </div>
          </div>

          <div className="graphic-board-grid">
            {preprod.visualScript.map((shot) => {
              const scene = sceneMap.get(shot.sceneId);
              if (!scene) return null;
              const plate = shot.layeredPlate?.backgroundPath ?? shot.referencePlatePath;
              return (
                <div
                  key={shot.sceneId}
                  className={`graphic-shot-card ${shot.sceneId === selectedSceneId ? 'selected' : ''}`}
                  onClick={() => onSelectScene(shot.sceneId)}
                >
                  <div className="graphic-shot-visual">
                    {plate ? (
                      <div style={{ position: 'relative', aspectRatio: '9 / 16', overflow: 'hidden', borderRadius: 10 }}>
                        <img
                          src={plate.startsWith('/') ? plate : `/${plate}`}
                          alt={shot.shotCode}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                        {showGuides ? (
                          <div className="plate-guides-overlay">
                            <span className="plate-shot-pill">
                              {shot.shotCode} · {shot.shotType} · {scene.durationSec.toFixed(1)}s
                            </span>
                            <span className="plate-cam-pill">
                              {scene.camera.preset} → {shot.motivatedTransitionOut}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <ShotBlueprintCardSvg
                        shot={shot}
                        cameraPreset={scene.camera.preset}
                        headline={scene.headline}
                        durationSec={scene.durationSec}
                        showGuides={showGuides}
                      />
                    )}
                  </div>

                  <div className="graphic-shot-meta">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong>{shot.shotCode}</strong>
                      <button
                        type="button"
                        className={`status-pill ${shot.approvalStatus}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          patchShot(shot.sceneId, {
                            approvalStatus: shot.approvalStatus === 'approved' ? 'draft' : 'approved',
                          });
                        }}
                      >
                        {shot.approvalStatus === 'approved' ? 'Aprobado' : 'Aprobar plano'}
                      </button>
                    </div>
                    <div style={{ fontSize: 11, color: '#cbd5e1', lineHeight: 1.35 }}>
                      {shot.subjectAction}
                    </div>
                    <label
                      className="upload-mini"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Upload size={11} /> Cargar placa local
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void onUploadReference('shot-plate', shot.sceneId, f);
                        }}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* 2. VISUAL SCRIPT (SHOT LIST) */}
      {subTab === 'visual-script' && selectedShot ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {preprod.visualScript.map((sh) => (
              <button
                key={sh.sceneId}
                type="button"
                className={`chip-btn ${sh.sceneId === selectedShot.sceneId ? 'active' : ''}`}
                onClick={() => onSelectScene(sh.sceneId)}
              >
                {sh.shotCode} ({sh.approvalStatus === 'approved' ? '✓' : '•'})
              </button>
            ))}
          </div>

          <div className="scene-card">
            <div className="scene-card-head">
              <strong>
                Dirección Visual · {selectedShot.shotCode} ({selectedShot.sceneId})
              </strong>
              <select
                className="select"
                style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                value={selectedShot.approvalStatus}
                onChange={(e) =>
                  patchShot(selectedShot.sceneId, {
                    approvalStatus: e.target.value as ApprovalStatus,
                  })
                }
              >
                <option value="draft">Borrador</option>
                <option value="needs-changes">Requiere ajustes</option>
                <option value="approved">Aprobado</option>
              </select>
            </div>

            <div className="two-col">
              <div className="field">
                <label>Tipo de plano</label>
                <select
                  className="select"
                  value={selectedShot.shotType}
                  onChange={(e) =>
                    patchShot(selectedShot.sceneId, { shotType: e.target.value as ShotType })
                  }
                >
                  <option value="extreme-wide">Gran plano general</option>
                  <option value="wide">Plano general</option>
                  <option value="medium">Plano medio</option>
                  <option value="medium-close">Plano medio corto</option>
                  <option value="close-up">Primer plano</option>
                  <option value="detail">Plano detalle</option>
                  <option value="collage">Collage / Cierre</option>
                </select>
              </div>
              <div className="field">
                <label>Ángulo de cámara</label>
                <select
                  className="select"
                  value={selectedShot.cameraAngle}
                  onChange={(e) =>
                    patchShot(selectedShot.sceneId, { cameraAngle: e.target.value as CameraAngle })
                  }
                >
                  <option value="eye-level">Nivel de ojos</option>
                  <option value="slightly-low">Contrapicado suave</option>
                  <option value="high-angle">Picado</option>
                  <option value="over-shoulder">Sobre el hombro</option>
                </select>
              </div>
            </div>

            <div className="two-col">
              <div className="field">
                <label>Regla de encuadre</label>
                <select
                  className="select"
                  value={selectedShot.framingRule}
                  onChange={(e) =>
                    patchShot(selectedShot.sceneId, { framingRule: e.target.value as FramingRule })
                  }
                >
                  <option value="centered-portrait">Retrato centrado</option>
                  <option value="rule-of-thirds-left">Tercio izquierdo</option>
                  <option value="rule-of-thirds-right">Tercio derecho</option>
                  <option value="leading-lines">Líneas guía</option>
                </select>
              </div>
              <div className="field">
                <label>Dirección de mirada (raccord)</label>
                <select
                  className="select"
                  value={selectedShot.gazeDirection}
                  onChange={(e) =>
                    patchShot(selectedShot.sceneId, {
                      gazeDirection: e.target.value as GazeDirection,
                    })
                  }
                >
                  <option value="camera">Directo a cámara</option>
                  <option value="left">Hacia izquierda</option>
                  <option value="right">Hacia derecha</option>
                  <option value="down">Hacia abajo (objeto/foto)</option>
                  <option value="off-screen">Fuera de campo</option>
                </select>
              </div>
            </div>

            <div className="two-col">
              <div className="field">
                <label>Intención emocional (Beat)</label>
                <select
                  className="select"
                  value={selectedShot.emotionalBeat}
                  onChange={(e) =>
                    patchShot(selectedShot.sceneId, {
                      emotionalBeat: e.target.value as EmotionalBeat,
                    })
                  }
                >
                  <option value="nostalgia">Nostalgia</option>
                  <option value="joy">Alegría</option>
                  <option value="anticipation">Expectativa</option>
                  <option value="wonder">Asombro</option>
                  <option value="warmth">Calidez</option>
                  <option value="pride">Orgullo familiar</option>
                  <option value="call-to-action">Cierre / CTA</option>
                </select>
              </div>
              <div className="field">
                <label>Modo de render</label>
                <select
                  className="select"
                  value={selectedShot.renderMode}
                  onChange={(e) =>
                    patchShot(selectedShot.sceneId, { renderMode: e.target.value as RenderMode })
                  }
                >
                  <option value="full-bleed-cinema">Cine Full-Bleed (sin tarjetas UI)</option>
                  <option value="layered-25d">Escenario 2.5D Multicapa (bg/mid/fg)</option>
                  <option value="motion-template">Plantilla Motion Graphics (CodeArt)</option>
                </select>
              </div>
            </div>

            <div className="two-col">
              <div className="field">
                <label>Transición motivada de salida</label>
                <select
                  className="select"
                  value={selectedShot.motivatedTransitionOut}
                  onChange={(e) =>
                    patchShot(selectedShot.sceneId, {
                      motivatedTransitionOut: e.target.value as MotivatedTransition,
                    })
                  }
                >
                  <option value="cross-dissolve">Cross-dissolve suave</option>
                  <option value="light-leak">Light-leak cálido</option>
                  <option value="shutter-flash">Flash de obturador</option>
                  <option value="match-zoom">Match zoom</option>
                  <option value="whip-pan">Whip-pan rápido</option>
                  <option value="cut">Corte directo</option>
                </select>
              </div>
              <div className="field">
                <label>Margen libre sobre subtítulos ({selectedShot.captionSafeBottomPx}px)</label>
                <input
                  type="range"
                  min={220}
                  max={460}
                  step={5}
                  value={selectedShot.captionSafeBottomPx}
                  onChange={(e) =>
                    patchShot(selectedShot.sceneId, {
                      captionSafeBottomPx: Number(e.target.value),
                    })
                  }
                />
              </div>
            </div>

            <div className="field">
              <label>Acción física del sujeto en el plano</label>
              <textarea
                className="textarea"
                value={selectedShot.subjectAction}
                onChange={(e) =>
                  patchShot(selectedShot.sceneId, { subjectAction: e.target.value })
                }
              />
            </div>

            <div className="field">
              <label>Notas de dirección y vestuario</label>
              <input
                className="input"
                value={selectedShot.directorNotes}
                onChange={(e) =>
                  patchShot(selectedShot.sceneId, { directorNotes: e.target.value })
                }
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* 3. CHARACTER BIBLE & APPROVAL */}
      {subTab === 'characters' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="notice-box">
            <strong>Biblia de Personajes ($0 local):</strong> Aprueba la apariencia, paleta y vestuario por escena antes de renderizar. Puedes cargar fotos reales, ilustraciones PNG o referencias locales (la generación por IA externa permanece desactivada).
          </div>
          {preprod.characters.length === 0 ? (
            <div className="scene-card">No hay personajes registrados en este proyecto.</div>
          ) : (
            preprod.characters.map((ch) => (
              <div key={ch.id} className="scene-card">
                <div className="scene-card-head">
                  <div>
                    <strong>{ch.name}</strong> <span className="badge-mini">{ch.id}</span>
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>{ch.role}</div>
                  </div>
                  <button
                    type="button"
                    className={`status-pill ${ch.status}`}
                    onClick={() =>
                      patchCharacter(ch.id, {
                        status: ch.status === 'approved' ? 'draft' : 'approved',
                      })
                    }
                  >
                    {ch.status === 'approved' ? '✓ Aprobado' : 'Aprobar Personaje'}
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  {ch.referenceImagePath ? (
                    <img
                      src={ch.referenceImagePath.startsWith('/') ? ch.referenceImagePath : `/${ch.referenceImagePath}`}
                      alt={ch.name}
                      style={{ width: 92, height: 120, objectFit: 'cover', borderRadius: 10, border: '1px solid rgba(148,163,184,0.3)' }}
                    />
                  ) : null}
                  <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div className="field">
                      <label>Modo de representación</label>
                      <select
                        className="select"
                        value={ch.representationMode}
                        onChange={(e) =>
                          patchCharacter(ch.id, {
                            representationMode: e.target.value as CharacterRepresentationMode,
                          })
                        }
                      >
                        <option value="vector-rig">Rig Vectorial SVG local ($0)</option>
                        <option value="illustrated-layers">Ilustración local por capas (PNG)</option>
                        <option value="photo-cutout">Referencia / Fotografía real local</option>
                        <option value="external-ai-slot">Slot IA externa (inactivo · $0)</option>
                      </select>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {ch.consistencyAnchors.map((anc, i) => (
                        <span key={i} className="badge-mini">
                          {anc}
                        </span>
                      ))}
                    </div>
                    <label className="upload-mini">
                      <Upload size={12} /> Importar imagen de referencia local (.png/.jpg)
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void onUploadReference('character', ch.id, f);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* 4. ENVIRONMENTS & COLOR SCRIPT */}
      {subTab === 'environments' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="scene-card">
            <strong style={{ fontSize: 13 }}>Color Script (progresión cromática plano a plano)</strong>
            <div className="color-script-strip">
              {preprod.colorScript.map((cs) => (
                <div
                  key={cs.sceneId}
                  className="color-script-chip"
                  style={{
                    background: `linear-gradient(135deg, ${cs.shadowColor}, ${cs.keyColor}, ${cs.accentColor})`,
                  }}
                  onClick={() => onSelectScene(cs.sceneId)}
                >
                  <strong>{cs.shotCode}</strong>
                  <span>{cs.emotionalBeat}</span>
                  <small>{cs.temperature}</small>
                </div>
              ))}
            </div>
          </div>

          {preprod.environments.map((env) => (
            <div key={env.id} className="scene-card">
              <div className="scene-card-head">
                <div>
                  <strong>{env.name}</strong> <span className="badge-mini">{env.id}</span>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>{env.locationDescription}</div>
                </div>
                <button
                  type="button"
                  className={`status-pill ${env.status}`}
                  onClick={() =>
                    patchEnvironment(env.id, {
                      status: env.status === 'approved' ? 'draft' : 'approved',
                    })
                  }
                >
                  {env.status === 'approved' ? '✓ Aprobado' : 'Aprobar Escenario'}
                </button>
              </div>

              <div className="two-col">
                <div className="field">
                  <label>Iluminación</label>
                  <select
                    className="select"
                    value={env.lightingMood}
                    onChange={(e) =>
                      patchEnvironment(env.id, { lightingMood: e.target.value as LightingMood })
                    }
                  >
                    <option value="golden-hour">Hora dorada cálida</option>
                    <option value="soft-daylight">Luz día suave</option>
                    <option value="warm-interior">Interior cálido</option>
                    <option value="studio-key">Estudio fotográfico</option>
                    <option value="dramatic-rim">Contraluz dramático</option>
                  </select>
                </div>
                <div className="field">
                  <label>Dirección de luz</label>
                  <select
                    className="select"
                    value={env.lightDirection}
                    onChange={(e) =>
                      patchEnvironment(env.id, { lightDirection: e.target.value as LightDirection })
                    }
                  >
                    <option value="top-right">Superior derecha</option>
                    <option value="left">Izquierda</option>
                    <option value="right">Derecha</option>
                    <option value="back-rim">Contraluz trasera</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <label className="upload-mini">
                  <Upload size={11} /> Capa Fondo (BG) {env.depthLayers.backgroundPath ? '✓' : ''}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onUploadReference('env-bg', env.id, f);
                    }}
                  />
                </label>
                <label className="upload-mini">
                  <Upload size={11} /> Capa Media (MID) {env.depthLayers.midgroundPath ? '✓' : ''}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onUploadReference('env-mid', env.id, f);
                    }}
                  />
                </label>
                <label className="upload-mini">
                  <Upload size={11} /> Primer Plano (FG) {env.depthLayers.foregroundPath ? '✓' : ''}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onUploadReference('env-fg', env.id, f);
                    }}
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* 5. ANIMATIC, CONTINUITY AUDITOR & PRE-PRODUCTION GATE */}
      {subTab === 'continuity-gate' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Animatic rapid renderer box */}
          <div className="scene-card">
            <div className="scene-card-head">
              <strong>
                <Film size={14} style={{ verticalAlign: 'middle' }} /> Animatic Rápido de Ritmo (540×960 @ 15 FPS)
              </strong>
              <button
                type="button"
                className="btn btn-primary"
                disabled={animaticState.status === 'running'}
                onClick={onRunAnimatic}
              >
                <Play size={13} />
                {animaticState.status === 'running'
                  ? `Generando ${animaticState.percent}%`
                  : 'Generar Animatic (~20s)'}
              </button>
            </div>
            <div style={{ fontSize: 12, color: '#cbd5e1' }}>{animaticState.message}</div>
            {animaticState.status === 'running' ? (
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${animaticState.percent}%` }} />
              </div>
            ) : null}
            {animaticState.animaticUrl ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <video
                  src={animaticState.animaticUrl}
                  controls
                  style={{ width: '100%', maxHeight: 320, borderRadius: 12, background: '#000' }}
                />
              </div>
            ) : null}
          </div>

          {/* Pre-Production Approval Gate */}
          <div className="scene-card">
            <div className="scene-card-head">
              <strong>
                {gateEval.canRenderFinal ? (
                  <Unlock size={14} color="#10b981" style={{ verticalAlign: 'middle' }} />
                ) : (
                  <Lock size={14} color="#f59e0b" style={{ verticalAlign: 'middle' }} />
                )}{' '}
                Compuerta de Aprobación ({gateEval.gateProgress.completed}/5 · {gateEval.gateProgress.percent}%)
              </strong>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!gateEval.audit.passedForFinalRender}
                onClick={onApproveAll}
              >
                <CheckCircle2 size={13} /> Aprobar Preproducción Completa
              </button>
            </div>

            <div className="gate-checklist">
              {(
                [
                  ['visualScriptApproved', '1. Guion Visual (Shot List) aprobado'],
                  ['charactersApproved', '2. Diseño y consistencia de Personajes aprobados'],
                  ['environmentsApproved', '3. Escenarios y Color Script aprobados'],
                  ['storyboardApproved', '4. Storyboard Gráfico 9:16 aprobado'],
                  ['animaticApproved', '5. Animatic de ritmo y audio aprobado'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="gate-item">
                  <input
                    type="checkbox"
                    checked={preprod.gate[key]}
                    onChange={() => toggleGateFlag(key)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Live Continuity Auditor */}
          <div className="scene-card">
            <div className="scene-card-head">
              <strong>Control de Continuidad Automático</strong>
              <span
                className={`status-pill ${
                  gateEval.audit.summary.errors > 0
                    ? 'needs-changes'
                    : gateEval.audit.score >= 85
                      ? 'approved'
                      : 'draft'
                }`}
              >
                Score {gateEval.audit.score}/100 · {gateEval.audit.summary.errors} err · {gateEval.audit.summary.warnings} warn
              </span>
            </div>

            {gateEval.audit.issues.length === 0 ? (
              <div style={{ fontSize: 12, color: '#6ee7b7' }}>
                ✓ Sin conflictos de continuidad, vestuario, iluminación ni colisiones de subtítulos.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {gateEval.audit.issues.map((issue) => (
                  <div key={issue.id} className={`audit-issue ${issue.severity}`}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 12 }}>
                      <AlertTriangle size={13} />
                      {issue.shotCode ? `[${issue.shotCode}] ` : ''}
                      {issue.title}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#cbd5e1' }}>{issue.detail}</div>
                    <div style={{ fontSize: 11, color: '#38bdf8' }}>→ {issue.suggestion}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};

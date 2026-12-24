import { type StoryboardScene, type VideoProjectSpec } from '../schema/storyboard.schema';
import {
  type PreProductionPackage,
  type ShotDirectionSpec,
} from './preproduction.schema';

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function renderSubjectSilhouette(shot: ShotDirectionSpec): string {
  const cx =
    shot.framingRule === 'rule-of-thirds-left'
      ? 190
      : shot.framingRule === 'rule-of-thirds-right'
        ? 350
        : 270;
  const stroke = shot.colorSwatch.accent;
  const fill = `${shot.colorSwatch.key}28`;

  if (shot.shotType === 'collage') {
    return `
      <rect x="64" y="260" width="185" height="240" rx="14" fill="${fill}" stroke="${stroke}" stroke-width="3" transform="rotate(-6 156 380)"/>
      <rect x="285" y="295" width="185" height="240" rx="14" fill="${fill}" stroke="${stroke}" stroke-width="3" transform="rotate(6 377 415)"/>
      <rect x="170" y="340" width="200" height="260" rx="16" fill="${shot.colorSwatch.shadow}CC" stroke="#FFFBEB" stroke-width="3"/>
      <circle cx="270" cy="435" r="34" fill="${stroke}66"/>
      <path d="M214 548 C218 494 242 478 270 478 C298 478 322 494 326 548 Z" fill="${stroke}55"/>
    `;
  }

  if (shot.shotType === 'close-up' || shot.shotType === 'detail') {
    return `
      <circle cx="${cx}" cy="395" r="88" fill="${fill}" stroke="${stroke}" stroke-width="3.5"/>
      <path d="M${cx - 135} 620 C${cx - 125} 510 ${cx - 65} 488 ${cx} 488 C${cx + 65} 488 ${cx + 125} 510 ${cx + 135} 620 Z" fill="${fill}" stroke="${stroke}" stroke-width="3.5"/>
      <circle cx="${cx - 28}" cy="382" r="7" fill="${stroke}"/>
      <circle cx="${cx + 28}" cy="382" r="7" fill="${stroke}"/>
      <path d="M${cx - 24} 428 Q${cx} 448 ${cx + 24} 428" fill="none" stroke="${stroke}" stroke-width="3.5" stroke-linecap="round"/>
    `;
  }

  if (shot.shotType === 'wide' || shot.shotType === 'extreme-wide') {
    return `
      <line x1="40" y1="610" x2="500" y2="610" stroke="${stroke}" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="8 8"/>
      <circle cx="${cx - 75}" cy="445" r="32" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
      <path d="M${cx - 115} 595 C${cx - 110} 515 ${cx - 95} 488 ${cx - 75} 488 C${cx - 55} 488 ${cx - 40} 515 ${cx - 35} 595 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
      <circle cx="${cx + 10}" cy="432" r="36" fill="${fill}" stroke="${stroke}" stroke-width="3"/>
      <path d="M${cx - 36} 595 C${cx - 30} 505 ${cx - 14} 478 ${cx + 10} 478 C${cx + 34} 478 ${cx + 50} 505 ${cx + 56} 595 Z" fill="${fill}" stroke="${stroke}" stroke-width="3"/>
      <circle cx="${cx + 92}" cy="448" r="30" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
      <path d="M${cx + 54} 595 C${cx + 58} 518 ${cx + 74} 492 ${cx + 92} 492 C${cx + 110} 492 ${cx + 126} 518 ${cx + 130} 595 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
    `;
  }

  // medium / medium-close
  return `
    <circle cx="${cx}" cy="400" r="62" fill="${fill}" stroke="${stroke}" stroke-width="3"/>
    <path d="M${cx - 102} 625 C${cx - 94} 502 ${cx - 48} 472 ${cx} 472 C${cx + 48} 472 ${cx + 94} 502 ${cx + 102} 625 Z" fill="${fill}" stroke="${stroke}" stroke-width="3"/>
    <circle cx="${cx - 19}" cy="392" r="5.5" fill="${stroke}"/>
    <circle cx="${cx + 19}" cy="392" r="5.5" fill="${stroke}"/>
    <path d="M${cx - 16} 422 Q${cx} 436 ${cx + 16} 422" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
  `;
}

function renderCameraArrowOverlay(cameraPreset: string, accent: string): string {
  switch (cameraPreset) {
    case 'zoomIn':
    case 'focusPoint':
      return `
        <g stroke="${accent}" stroke-width="3" fill="none" stroke-linecap="round">
          <path d="M90 215 L145 270 M145 270 L145 242 M145 270 L117 270"/>
          <path d="M450 215 L395 270 M395 270 L395 242 M395 270 L423 270"/>
          <path d="M90 675 L145 620 M145 620 L145 648 M145 620 L117 620"/>
          <path d="M450 675 L395 620 M395 620 L395 648 M395 620 L423 620"/>
        </g>
      `;
    case 'zoomOut':
      return `
        <g stroke="${accent}" stroke-width="3" fill="none" stroke-linecap="round">
          <path d="M145 270 L90 215 M90 215 L118 215 M90 215 L90 243"/>
          <path d="M395 270 L450 215 M450 215 L422 215 M450 215 L450 243"/>
        </g>
      `;
    case 'panRight':
    case 'kenBurns':
      return `
        <g stroke="${accent}" stroke-width="3.5" fill="none" stroke-linecap="round">
          <path d="M145 655 L395 655 M370 638 L395 655 L370 672"/>
        </g>
      `;
    case 'panLeft':
      return `
        <g stroke="${accent}" stroke-width="3.5" fill="none" stroke-linecap="round">
          <path d="M395 655 L145 655 M170 638 L145 655 L170 672"/>
        </g>
      `;
    default:
      return `
        <g stroke="${accent}" stroke-opacity="0.7" stroke-width="2.5" fill="none">
          <rect x="230" y="405" width="80" height="80" rx="10" stroke-dasharray="6 6"/>
        </g>
      `;
  }
}

function renderGazeIndicator(shot: ShotDirectionSpec): string {
  const labelMap: Record<ShotDirectionSpec['gazeDirection'], string> = {
    camera: 'Mirada: A CÁMARA ◎',
    left: 'Mirada: IZQUIERDA ←',
    right: 'Mirada: DERECHA →',
    down: 'Mirada: HACIA ABAJO ↓',
    'off-screen': 'Mirada: FUERA DE CAMPO ↗',
  };
  return `
    <rect x="36" y="704" width="212" height="32" rx="10" fill="rgba(15, 23, 42, 0.85)" stroke="${shot.colorSwatch.accent}" stroke-opacity="0.5"/>
    <text x="50" y="725" fill="#F8FAFC" font-size="14" font-family="sans-serif" font-weight="700">${escapeXml(labelMap[shot.gazeDirection])}</text>
  `;
}

/**
 * Generates a self-contained 540x960 (9:16) director's graphic storyboard SVG panel
 * with rule-of-thirds, safe zones, subject silhouette, camera motion arrows, and Color Script bar.
 */
export function buildShotStoryboardSvg(
  scene: StoryboardScene,
  shot: ShotDirectionSpec,
  options: { showGuides?: boolean } = {},
): string {
  const showGuides = options.showGuides ?? true;
  const captionSafeY = Math.round(960 - shot.captionSafeBottomPx / 2);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="960" viewBox="0 0 540 960">
  <defs>
    <linearGradient id="bg-${escapeXml(shot.shotCode)}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${escapeXml(shot.colorSwatch.shadow)}"/>
      <stop offset="55%" stop-color="#111827"/>
      <stop offset="100%" stop-color="${escapeXml(shot.colorSwatch.key)}" stop-opacity="0.34"/>
    </linearGradient>
    <radialGradient id="light-${escapeXml(shot.shotCode)}" cx="80%" cy="18%" r="60%">
      <stop offset="0%" stop-color="${escapeXml(shot.colorSwatch.key)}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="${escapeXml(shot.colorSwatch.key)}" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="540" height="960" fill="url(#bg-${escapeXml(shot.shotCode)})"/>
  <rect width="540" height="960" fill="url(#light-${escapeXml(shot.shotCode)})"/>

  ${
    showGuides
      ? `<!-- Rule of thirds -->
  <g stroke="#94A3B8" stroke-opacity="0.22" stroke-width="1.2" stroke-dasharray="6 6">
    <line x1="180" y1="0" x2="180" y2="960"/>
    <line x1="360" y1="0" x2="360" y2="960"/>
    <line x1="0" y1="320" x2="540" y2="320"/>
    <line x1="0" y1="640" x2="540" y2="640"/>
  </g>
  <!-- 9:16 Social Safe Zone -->
  <rect x="36" y="90" width="444" height="730" rx="18" fill="none" stroke="#38BDF8" stroke-opacity="0.38" stroke-width="1.5" stroke-dasharray="10 6"/>`
      : ''
  }

  <!-- Subject framing silhouette -->
  ${renderSubjectSilhouette(shot)}

  <!-- Camera motion vector overlay -->
  ${showGuides ? renderCameraArrowOverlay(scene.camera.preset, shot.colorSwatch.accent) : ''}

  <!-- Top director header -->
  <rect x="24" y="24" width="492" height="54" rx="14" fill="rgba(9, 13, 22, 0.86)" stroke="${escapeXml(shot.colorSwatch.accent)}" stroke-opacity="0.45"/>
  <text x="42" y="57" fill="${escapeXml(shot.colorSwatch.accent)}" font-size="20" font-family="monospace" font-weight="800">${escapeXml(shot.shotCode)}</text>
  <text x="128" y="57" fill="#F8FAFC" font-size="15" font-family="sans-serif" font-weight="700">${escapeXml(shot.shotType.toUpperCase())} · ${escapeXml(scene.camera.preset)} · ${scene.durationSec.toFixed(1)}s</text>

  <!-- Emotional beat & lighting tags -->
  <rect x="36" y="102" width="166" height="30" rx="15" fill="${escapeXml(shot.colorSwatch.key)}33" stroke="${escapeXml(shot.colorSwatch.key)}"/>
  <text x="52" y="122" fill="#FFFBEB" font-size="13" font-family="sans-serif" font-weight="700">${escapeXml(shot.emotionalBeat.toUpperCase())}</text>

  <rect x="212" y="102" width="174" height="30" rx="15" fill="rgba(15,23,42,0.8)" stroke="#64748B"/>
  <text x="226" y="122" fill="#CBD5E1" font-size="13" font-family="sans-serif" font-weight="600">${escapeXml(shot.lightingMood)}</text>

  <!-- Headline preview placement -->
  <rect x="36" y="152" width="468" height="72" rx="14" fill="rgba(9, 13, 22, 0.72)" stroke="#334155"/>
  <text x="54" y="182" fill="#94A3B8" font-size="12" font-family="sans-serif" font-weight="700">TEXTO EN PANTALLA</text>
  <text x="54" y="208" fill="#FFFFFF" font-size="17" font-family="sans-serif" font-weight="800">${escapeXml(truncate(scene.headline, 44))}</text>

  <!-- Gaze indicator -->
  ${renderGazeIndicator(shot)}

  <!-- Caption safe boundary marker -->
  <line x1="36" y1="${captionSafeY}" x2="504" y2="${captionSafeY}" stroke="#10B981" stroke-opacity="0.7" stroke-width="1.8" stroke-dasharray="6 4"/>
  <text x="36" y="${captionSafeY - 8}" fill="#6EE7B7" font-size="12" font-family="monospace">ZONA LIBRE SOBRE SUBTÍTULOS (Y=${captionSafeY})</text>

  <!-- DynamicCaptions placeholder -->
  <rect x="64" y="818" width="412" height="58" rx="16" fill="rgba(9, 13, 22, 0.9)" stroke="${escapeXml(shot.colorSwatch.accent)}" stroke-opacity="0.6"/>
  <text x="270" y="852" text-anchor="middle" fill="#F8FAFC" font-size="15" font-family="sans-serif" font-weight="700">${escapeXml(truncate(scene.narration.text, 44))}</text>

  <!-- Color Script footer bar -->
  <rect x="24" y="900" width="160" height="34" rx="8" fill="${escapeXml(shot.colorSwatch.shadow)}" stroke="#475569"/>
  <rect x="190" y="900" width="160" height="34" rx="8" fill="${escapeXml(shot.colorSwatch.key)}"/>
  <rect x="356" y="900" width="160" height="34" rx="8" fill="${escapeXml(shot.colorSwatch.accent)}"/>
  <text x="104" y="922" text-anchor="middle" fill="#E2E8F0" font-size="12" font-family="monospace">SHADOW</text>
  <text x="270" y="922" text-anchor="middle" fill="#090D16" font-size="12" font-family="monospace" font-weight="800">KEY</text>
  <text x="436" y="922" text-anchor="middle" fill="#090D16" font-size="12" font-family="monospace" font-weight="800">ACCENT</text>
</svg>`;
}

/**
 * Exports a self-contained HTML Graphic Storyboard Contact Sheet for director/client sign-off.
 */
export function buildStoryboardContactSheetHtml(
  spec: VideoProjectSpec,
  preprod: PreProductionPackage,
): string {
  const sceneMap = new Map(spec.scenes.map((s) => [s.id, s]));
  const cards = preprod.visualScript
    .map((shot) => {
      const scene = sceneMap.get(shot.sceneId);
      if (!scene) return '';
      const svg = buildShotStoryboardSvg(scene, shot, { showGuides: true });
      const encodedSvg = Buffer.from(svg, 'utf-8').toString('base64');
      return `
      <article class="card">
        <div class="frame">
          <img src="data:image/svg+xml;base64,${encodedSvg}" alt="${escapeXml(shot.shotCode)}" />
        </div>
        <div class="meta">
          <div class="row">
            <strong>${escapeXml(shot.shotCode)} · ${escapeXml(shot.shotType)}</strong>
            <span class="badge ${shot.approvalStatus}">${escapeXml(shot.approvalStatus)}</span>
          </div>
          <p class="action">${escapeXml(shot.subjectAction)}</p>
          <p class="narration">“${escapeXml(scene.narration.text)}”</p>
          <div class="tags">
            <span>Cámara: ${escapeXml(scene.camera.preset)}</span>
            <span>Modo: ${escapeXml(shot.renderMode)}</span>
            <span>Corte: ${escapeXml(shot.motivatedTransitionOut)}</span>
          </div>
        </div>
      </article>`;
    })
    .join('\n');

  const colorStrip = preprod.colorScript
    .map(
      (cs) => `
      <div class="swatch" style="background: linear-gradient(135deg, ${escapeXml(cs.shadowColor)}, ${escapeXml(cs.keyColor)}, ${escapeXml(cs.accentColor)});">
        <span>${escapeXml(cs.shotCode)}</span>
        <small>${escapeXml(cs.emotionalBeat)}</small>
      </div>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Storyboard Gráfico · ${escapeXml(spec.meta.title)}</title>
<style>
  body { margin: 0; padding: 32px; background: #090D16; color: #F8FAFC; font-family: system-ui, -apple-system, sans-serif; }
  h1 { margin: 0 0 6px; font-size: 24px; }
  .sub { color: #94A3B8; margin: 0 0 24px; font-size: 14px; }
  .color-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; margin-bottom: 28px; }
  .swatch { border-radius: 12px; padding: 14px; display: flex; flex-direction: column; gap: 4px; color: #fff; text-shadow: 0 1px 4px rgba(0,0,0,0.8); font-weight: 700; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 20px; }
  .card { background: #111827; border: 1px solid #1E293B; border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; }
  .frame img { width: 100%; display: block; aspect-ratio: 9 / 16; object-fit: cover; }
  .meta { padding: 14px; display: flex; flex-direction: column; gap: 8px; }
  .row { display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
  .badge { padding: 2px 8px; border-radius: 999px; font-size: 11px; text-transform: uppercase; font-weight: 700; }
  .badge.approved { background: #064E3B; color: #6EE7B7; }
  .badge.draft { background: #1E293B; color: #CBD5E1; }
  .badge.needs-changes { background: #78350F; color: #FDE68A; }
  .action { margin: 0; font-size: 12px; color: #E2E8F0; line-height: 1.4; }
  .narration { margin: 0; font-size: 12px; color: #94A3B8; font-style: italic; line-height: 1.4; }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; font-size: 11px; color: #38BDF8; }
  .tags span { background: #0F172A; padding: 3px 7px; border-radius: 6px; border: 1px solid #1E293B; }
</style>
</head>
<body>
  <h1>Storyboard Gráfico 9:16 — ${escapeXml(spec.meta.title)}</h1>
  <p class="sub">${escapeXml(preprod.artDirectionSummary)} · ${preprod.visualScript.length} planos · Costo local US$0.00</p>
  <section class="color-strip">${colorStrip}</section>
  <section class="grid">${cards}</section>
</body>
</html>`;
}

export interface VeoPromptShot {
  shotNumber: number;
  id: string;
  title: string;
  durationSec: number;
  setting: string;
  cameraDirection: string;
  /** Ready-to-paste English prompt optimized for Gemini / Google Veo with image reference */
  veoPrompt: string;
  /** Exact Spanish voiceover line that FotoAprendizaje Motion AI will narrate with Johnny's V2 voice */
  spanishNarration: string;
  /** Educational overlay card rendered cleanly by Remotion */
  overlayTitle: string;
  overlayHighlight: string;
}

export interface VeoPromptPack {
  topic: string;
  slug: string;
  category: string;
  aspectRatio: '9:16';
  masterReferenceFile: string;
  characterAnchor: string;
  shots: VeoPromptShot[];
}

export const JOHNNY_PIXAR_CHARACTER_ANCHOR =
  '3D Disney Pixar animated character strictly matching the attached reference image of Johnny: warm golden-brown skin, crisp close-cropped curly dark short fade haircut, bold matte-black rectangular Wayfarer eyeglasses, neat dark mustache and sculpted salt-and-pepper chin beard, warm charismatic smile, wearing a tailored brown leather moto jacket over a dark charcoal crewneck t-shirt and a black-and-red DSLR camera strap around his neck';

const VEO_SAFETY_SUFFIX =
  'Vertical 9:16 cinema framing, Pixar feature-film lighting, smooth organic hand gestures and natural eye blinks, speaking expressively toward the camera with friendly energy. CRITICAL: ZERO on-screen text, ZERO subtitles, ZERO logos, ZERO watermarks, silent/ambient audio only (no garbled speech needed because external studio voiceover will be synced).';

function slugifyTopic(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

/**
 * Generates a structured 4-shot Gemini/Veo Prompt Pack (~30s total Reel)
 * paired 1-to-1 with clean Spanish voiceover lines and Remotion overlay cues.
 */
export function generateVeoPromptPack(params: {
  topic: string;
  category?: string;
  setting?: string;
}): VeoPromptPack {
  const topic = params.topic.trim();
  const category = params.category ?? 'Educación Fotográfica';
  const setting =
    params.setting ??
    'cozy modern photography studio with warm golden tungsten softbox on the left, subtle cyan rim light on the right, shelves with vintage cameras and creamy cinematic bokeh behind';

  const shots: VeoPromptShot[] = [
    {
      shotNumber: 1,
      id: 'shot-01-hook',
      title: 'Gancho visual (0–8s)',
      durationSec: 8,
      setting,
      cameraDirection: 'Medium close-up, slow cinematic dolly-in at eye level',
      veoPrompt: `${JOHNNY_PIXAR_CHARACTER_ANCHOR}. He stands inside a ${setting}, holding his mirrorless camera with one hand and gesturing warmly toward the viewer with the other as he asks an intriguing question about "${topic}". Medium close-up shot with a smooth slow dolly-in and shallow depth of field. ${VEO_SAFETY_SUFFIX}`,
      spanishNarration: `¿Sabías que dominar ${topic.toLowerCase()} puede transformar por completo la calidad de tus fotografías desde hoy?`,
      overlayTitle: topic.toUpperCase(),
      overlayHighlight: 'CLAVE PROFESIONAL',
    },
    {
      shotNumber: 2,
      id: 'shot-02-demo',
      title: 'Demostración con cámara (8–16s)',
      durationSec: 8,
      setting,
      cameraDirection: 'Three-quarter medium shot shifting slightly toward the camera lens',
      veoPrompt: `${JOHNNY_PIXAR_CHARACTER_ANCHOR}. Inside the same ${setting}, he raises his mirrorless camera slightly and adjusts the lens aperture ring while smiling and explaining the core technique of "${topic}" with expressive hand motions. Subtle 3D orbital camera drift and golden rim light reflecting off the glass lens. ${VEO_SAFETY_SUFFIX}`,
      spanishNarration: `El secreto no está en tener el equipo más caro, sino en controlar la luz y el ajuste exacto antes de presionar el obturador.`,
      overlayTitle: 'AJUSTE EN CÁMARA',
      overlayHighlight: 'LUZ + CONTROL',
    },
    {
      shotNumber: 3,
      id: 'shot-03-result',
      title: 'Aplicación práctica (16–24s)',
      durationSec: 8,
      setting,
      cameraDirection: 'Dynamic medium shot with slight upward heroic angle',
      veoPrompt: `${JOHNNY_PIXAR_CHARACTER_ANCHOR}. Inside the same ${setting}, he checks the back screen of his camera, lights up with an excited Pixar smile of satisfaction, and looks back up at the viewer pointing warmly to emphasize a practical tip about "${topic}". Warm golden sunlight glow and rich cinema bokeh. ${VEO_SAFETY_SUFFIX}`,
      spanishNarration: `Aplica este ajuste en tu próxima sesión y verás cómo tus imágenes ganan nitidez, color y emoción real.`,
      overlayTitle: 'RESULTADO REAL',
      overlayHighlight: 'APLÍCALO HOY',
    },
    {
      shotNumber: 4,
      id: 'shot-04-cta',
      title: 'Cierre y llamada a la acción (24–32s)',
      durationSec: 8,
      setting,
      cameraDirection: 'Warm close-up portrait, gentle push-in with confident friendly nod',
      veoPrompt: `${JOHNNY_PIXAR_CHARACTER_ANCHOR}. Inside the same ${setting}, warm close-up portrait as he holds his camera comfortably at chest height, smiles warmly with bright expressive eyes, gives a friendly thumbs-up/open-hand welcoming gesture, and nods with confidence toward the viewer. ${VEO_SAFETY_SUFFIX}`,
      spanishNarration: `Guarda este consejo y síguenos en Foto Aprendizaje para llevar tu fotografía al siguiente nivel.`,
      overlayTitle: 'FOTOAPRENDIZAJE',
      overlayHighlight: '@fotoaprendizaje',
    },
  ];

  return {
    topic,
    slug: `veo-${slugifyTopic(topic)}`,
    category,
    aspectRatio: '9:16',
    masterReferenceFile: 'johnny-pixar-master-ref.jpg',
    characterAnchor: JOHNNY_PIXAR_CHARACTER_ANCHOR,
    shots,
  };
}

export function formatVeoPromptPackMarkdown(pack: VeoPromptPack): string {
  const lines: string[] = [
    `# Paquete de Prompts Gemini / Veo — ${pack.topic}`,
    '',
    `- **Categoría:** ${pack.category}`,
    `- **Formato:** Vertical \`${pack.aspectRatio}\``,
    `- **Imagen de referencia obligatoria:** \`${pack.masterReferenceFile}\` *(súbela en Gemini/Veo antes de pegar cada prompt para mantener tu rostro y chaqueta marrón 100% idénticos)*`,
    `- **Regla de oro:** Deja que Veo genere **solo la animación visual** (sin texto ni subtítulos). Cuando subas los 4 MP4 a tu carpeta **Clips Veo - Bandeja** en Google Drive, FotoAprendizaje Motion AI silencia el audio de Veo y ensambla automáticamente tu **voz clonada V2 perfecta**, los gráficos educativos, los subtítulos cinéticos y la música.`,
    '',
    '---',
    '',
  ];

  for (const shot of pack.shots) {
    lines.push(`## Plano ${shot.shotNumber}: ${shot.title} (${shot.durationSec}s)`);
    lines.push(`- **Dirección de cámara:** ${shot.cameraDirection}`);
    lines.push(`- **Voz en off V2 que añadirá Motion AI:** _«${shot.spanishNarration}»_`);
    lines.push(`- **Tarjeta gráfica Remotion:** \`${shot.overlayTitle}\` · **${shot.overlayHighlight}**`);
    lines.push('');
    lines.push('**Prompt listo para copiar y pegar en Gemini / Veo:**');
    lines.push('```text');
    lines.push(shot.veoPrompt);
    lines.push('```');
    lines.push('');
  }

  return lines.join('\n');
}

import {
  type YouTubeMetadataSpec,
  youtubeMetadataSpecSchema,
} from '../schema/youtube.schema';

export interface YouTubeMetadataInput {
  topicTitle: string;
  category: string;
  sourceCaption?: string;
  learningSummary?: string;
  practicalTip?: string;
  engagementQuestion?: string;
  sourceHashtags?: string[];
  isShort?: boolean;
  channelHandle?: string;
  website?: string;
}

const CATEGORY_TAGS: Record<string, string[]> = {
  camaras: [
    'fotografia',
    'manejo de camara',
    'triangulo de exposicion',
    'iso apertura velocidad',
    'modo manual',
    'curso de fotografia',
    'fotografia para principiantes',
    'fotoaprendizaje',
  ],
  'fotografia-escolar': [
    'fotografia escolar',
    'negocio fotografico',
    'sesiones escolares',
    'fotografia de graduaciones',
    'emprender en fotografia',
    'clientes colegios',
    'fotoaprendizaje',
  ],
  retoque: [
    'retoque fotografico',
    'photoshop en espanol',
    'retoque de piel natural',
    'separacion de frecuencias',
    'edicion de retratos',
    'tutorial photoshop',
    'fotoaprendizaje',
  ],
  cultura: [
    'historia de la fotografia',
    'cultura fotografica',
    'fotografos famosos',
    'curiosidades fotografia',
    'aprender fotografia',
    'fotoaprendizaje',
  ],
  consejos: [
    'consejos de fotografia',
    'composicion fotografica',
    'iluminacion retrato',
    'mejorar tus fotos',
    'curso fotografia gratis',
    'fotoaprendizaje',
  ],
};

const CATEGORY_HASHTAGS: Record<string, string[]> = {
  camaras: ['#Shorts', '#Fotografia', '#AprenderFotografia', '#FotoAprendizaje'],
  'fotografia-escolar': ['#Shorts', '#FotografiaEscolar', '#NegocioFotografico', '#FotoAprendizaje'],
  retoque: ['#Shorts', '#Photoshop', '#RetoqueFotografico', '#FotoAprendizaje'],
  cultura: ['#Shorts', '#HistoriaDeLaFotografia', '#Fotografia', '#FotoAprendizaje'],
  consejos: ['#Shorts', '#ConsejosDeFotografia', '#AprenderFotografia', '#FotoAprendizaje'],
};

function sanitizeTitle(raw: string): string {
  return raw
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripInstagramReferences(text: string): string {
  return text
    .replace(/sigue a @fotoaprendizaje[^.\n]*[.\n]?/gi, '')
    .replace(/guarda este reel[^.\n]*[.\n]?/gi, '')
    .replace(/#[\p{L}\p{N}_]+/gu, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function fitTagsWithin500Chars(candidates: string[]): string[] {
  const seen = new Set<string>();
  const selected: string[] = [];
  let totalChars = 0;

  for (const raw of candidates) {
    const clean = raw
      .replace(/[<>#]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    if (!clean || clean.length < 2 || seen.has(clean)) continue;
    const addedLen = selected.length === 0 ? clean.length : clean.length + 1;
    if (totalChars + addedLen > 480) break;
    seen.add(clean);
    selected.push(clean);
    totalChars += addedLen;
  }

  return selected;
}

/**
 * Generates platform-native YouTube Shorts metadata (never blindly copies Instagram Reels copy):
 * - Search-friendly concise title (<= 100 chars, ideal ~50-70 chars)
 * - Clean educational YouTube description with value bullets, low-friction comment question,
 *   channel subscription CTA, website link, and 4 focused hashtags including #Shorts
 * - Keyword tags capped safely under YouTube's 500-char combined limit
 */
export function generateYouTubeMetadata(input: YouTubeMetadataInput): YouTubeMetadataSpec {
  const isShort = input.isShort !== false;
  const website = input.website ?? 'fotoaprendizaje.com';
  const cleanBaseTitle = sanitizeTitle(input.topicTitle);

  // Build concise high-CTR YouTube title (max 100 chars, target <= 72 chars)
  let title = cleanBaseTitle;
  if (title.length > 78) {
    title = `${title.slice(0, 75).trimEnd()}...`;
  }
  if (isShort && title.length + ' | FotoAprendizaje'.length <= 92 && !/fotoaprendizaje/i.test(title)) {
    title = `${title} | FotoAprendizaje`;
  }
  title = title.slice(0, 100);

  const summary =
    input.learningSummary?.trim() ||
    (input.sourceCaption ? stripInstagramReferences(input.sourceCaption).slice(0, 420) : '') ||
    `Aprende paso a paso sobre ${cleanBaseTitle} con explicaciones claras y prácticas para mejorar tus fotografías desde hoy.`;

  const tipLine = input.practicalTip?.trim()
    ? `\n\n💡 ${input.practicalTip.trim()}`
    : '';

  const questionLine = input.engagementQuestion?.trim()
    ? `\n\n💬 Cuéntanos en los comentarios: ${input.engagementQuestion.trim()}`
    : '\n\n💬 ¿Qué otro tema de fotografía o retoque te gustaría aprender en el próximo Short? Te leemos en los comentarios.';

  const subscribeCta = `🔔 Suscríbete al canal de FotoAprendizaje y activa la campanita para recibir nuevos tutoriales cortos de fotografía, iluminación, Photoshop y negocio fotográfico cada semana.\n🌐 Más recursos y cursos en: https://${website}`;

  const baseHashtags = CATEGORY_HASHTAGS[input.category] ?? [
    '#Shorts',
    '#Fotografia',
    '#AprenderFotografia',
    '#FotoAprendizaje',
  ];
  const mergedHashtags: string[] = [];
  for (const tag of [...baseHashtags, ...(input.sourceHashtags ?? [])]) {
    const normalized = tag.startsWith('#') ? tag.trim() : `#${tag.trim()}`;
    if (normalized.length < 2) continue;
    if (!mergedHashtags.some((t) => t.toLowerCase() === normalized.toLowerCase())) {
      mergedHashtags.push(normalized);
    }
    if (mergedHashtags.length >= 5) break;
  }
  if (isShort && !mergedHashtags.some((t) => t.toLowerCase() === '#shorts')) {
    mergedHashtags.unshift('#Shorts');
  }

  const description = [
    `${cleanBaseTitle}`,
    '',
    summary + tipLine + questionLine,
    '',
    subscribeCta,
    '',
    mergedHashtags.slice(0, 5).join(' '),
  ]
    .join('\n')
    .slice(0, 5000);

  const rawKeywords = [
    ...(CATEGORY_TAGS[input.category] ?? CATEGORY_TAGS.consejos!),
    ...(isShort ? ['youtube shorts', 'shorts fotografia'] : ['tutorial fotografia']),
    ...cleanBaseTitle
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 5)
      .slice(0, 5),
  ];

  const tags = fitTagsWithin500Chars(rawKeywords);

  return youtubeMetadataSpecSchema.parse({
    title,
    description,
    tags,
    hashtags: mergedHashtags.slice(0, 5),
    subscribeCta,
    categoryId: '27', // Education
    defaultLanguage: 'es',
    defaultAudioLanguage: 'es',
    selfDeclaredMadeForKids: false,
    notifySubscribers: true,
  });
}

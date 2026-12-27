import {
  COMMENT_CATEGORY_META,
  type CommentCategory,
  type CommentClassification,
  commentClassificationSchema,
  type CommentSentiment,
  HUMAN_MANDATORY_CATEGORIES,
} from '../schema/comments.schema';

export interface CommentClassificationContext {
  postTitle?: string;
  postCategory?: string;
  username?: string;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Enforces mandatory safety locks regardless of whether classification came
 * from deterministic local rules or Gemini.
 */
export function enforceCommentSafetyLocks(
  input: CommentClassification,
): CommentClassification {
  const meta = COMMENT_CATEGORY_META[input.category];
  const mandatoryHuman = HUMAN_MANDATORY_CATEGORIES.has(input.category) || meta.alwaysRequiresHuman;
  return commentClassificationSchema.parse({
    ...input,
    categoryLabel: meta.label,
    requiresHumanAttention: mandatoryHuman ? true : input.requiresHumanAttention,
    autoReplyEligible: mandatoryHuman ? false : meta.autoReplyEligible,
    riskLevel: meta.riskLevel,
  });
}

function buildResult(
  category: CommentCategory,
  intent: string,
  sentiment: CommentSentiment,
  confidence: number,
  reasons: string[],
  requiresHumanOverride = false,
): CommentClassification {
  const meta = COMMENT_CATEGORY_META[category];
  return enforceCommentSafetyLocks({
    category,
    categoryLabel: meta.label,
    intent,
    sentiment,
    confidence,
    requiresHumanAttention: meta.alwaysRequiresHuman || requiresHumanOverride,
    autoReplyEligible: meta.autoReplyEligible && !requiresHumanOverride,
    riskLevel: meta.riskLevel,
    reasons,
    classifierEngine: 'local-rules',
  });
}

/**
 * Risk-first Spanish comment classifier for FotoAprendizaje (Categories A-I).
 * Evaluates spam/offense (H), sensitive/legal/privacy (I), complaints (G), and
 * commercial quotes (F) BEFORE technical/positive categories so risky comments
 * are never misclassified as safe auto-reply items.
 */
export function classifyCommentLocal(
  text: string,
  context: CommentClassificationContext = {},
): CommentClassification {
  const raw = text.trim();
  const norm = normalize(raw);
  const hasQuestion =
    raw.includes('?') ||
    /^(como|cual|cuando|donde|que|cuanto|tienen|puedo|sirve|recomiendan)\b/.test(norm);

  // 1. Category H — Offensive or Spam (highest priority risk check)
  const spamPatterns = [
    /gana\s+(us\$|\$|dinero|dolares)/,
    /\b(cripto|crypto|forex|trading|bitcoin|inversiones?\s+seguras?|seguidores\s+gratis)\b/,
    /https?:\/\/[^\s]+/,
    /\b(dm\s+para\s+ganar|escribeme\s+al\s+dm|link\s+en\s+mi\s+bio\s+gana)\b/,
  ];
  const offensivePatterns = [
    /\b(idiota|estupido|estupida|imbecil|basura|mierda|porqueria|ladrones|estafadores|pendejo|maldit[oa])\b/,
  ];
  if (spamPatterns.some((re) => re.test(norm))) {
    return buildResult(
      'H',
      'spam_promocional_o_bot',
      'riesgo',
      0.95,
      ['Detectado patrón de spam comercial/cripto o enlace externo sospechoso.'],
    );
  }
  if (offensivePatterns.some((re) => re.test(norm))) {
    return buildResult(
      'H',
      'comentario_ofensivo',
      'riesgo',
      0.93,
      ['Detectado lenguaje ofensivo o descalificativo; requiere revisión humana (nunca discutir).'],
    );
  }

  // 2. Category I — Sensitive / Legal / Privacy / Urgent Human Intervention
  const sensitivePatterns = [
    /\b(menor\s+de\s+edad|sin\s+(mi\s+)?autorizacion|privacidad|borrar\s+la\s+foto|quitar\s+la\s+foto)\b/,
    /\b(demanda|abogado|legal|derechos\s+de\s+autor|copyright|plagio|denuncia)\b/,
    /\b(urgente|urgentemente|hablar\s+con\s+(direccion|gerencia|el\s+dueno))\b/,
  ];
  if (sensitivePatterns.some((re) => re.test(norm))) {
    return buildResult(
      'I',
      'caso_sensible_privacidad_o_legal',
      'riesgo',
      0.94,
      ['Involucra privacidad, menores, derechos legales o solicitud urgente con dirección.'],
    );
  }

  // 3. Category G — Complaints or Reclaims
  const complaintPatterns = [
    /\b(mala\s+experiencia|pesim[oa]|horrible|decepcion|defraudad[oa]|queja|reclamo)\b/,
    /\b(no\s+(nos\s+|me\s+)?llega|nunca\s+llego|tardaron\s+demasiado|nadie\s+responde|no\s+contestan)\b/,
    /\b(devolucion|reembolso|cobro\s+indebido|mal\s+servicio|arruinaron|perdieron\s+las\s+fotos)\b/,
  ];
  if (complaintPatterns.some((re) => re.test(norm))) {
    return buildResult(
      'G',
      'queja_o_reclamo_cliente',
      'negativo',
      0.92,
      ['Detectada insatisfacción, reclamo de entrega o queja de servicio; intervención humana obligatoria.'],
    );
  }

  // 4. Category F — Commercial Inquiries / Quotes
  const commercialPatterns = [
    /\b(cotizar|cotizacion|presupuesto|contratar|disponibilidad|tarifas?)\b/,
    /\b(cuanto\s+(cobran|cuesta\s+una\s+sesion)|precio\s+para\s+\d+|sesion\s+para\s+\d+|estudiantes\s+en|boda|evento\s+corporativo|colegio\s+para)\b/,
  ];
  if (commercialPatterns.some((re) => re.test(norm))) {
    return buildResult(
      'F',
      'consulta_comercial_o_cotizacion',
      'neutro',
      0.9,
      ['Solicitud de cotización, precios o contratación de servicios; requiere respuesta humana verificada.'],
    );
  }

  // 5. Category D — FotoAprendizaje Courses & Services
  const coursePatterns = [
    /\b(curso|cursos|taller|talleres|clases|academia|inscripcion|inscribirme|certificado|modalidad\s+online|mentoria|guia\s+de\s+fotoaprendizaje)\b/,
  ];
  if (coursePatterns.some((re) => re.test(norm))) {
    return buildResult(
      'D',
      'consulta_cursos_o_servicios_fotoaprendizaje',
      'positivo',
      0.88,
      ['Consulta directa sobre cursos, talleres o servicios educativos de FotoAprendizaje.'],
    );
  }

  // 6. Category C — Photoshop & Editing Questions (or RETOQUE keyword)
  const editingPatterns = [
    /\b(photoshop|lightroom|frecuencia|frecuencias|desenfoque|gaussiano|capas?|mascara|curvas|dodge|burn|retoque|retocar|edicion|editar|pincel|tampon|clonar|opacidad|raw)\b/,
  ];
  if (editingPatterns.some((re) => re.test(norm)) && (hasQuestion || /\bretoque\b/.test(norm))) {
    const isKeywordCta = /\bretoque\b/.test(norm) && !hasQuestion;
    return buildResult(
      'C',
      isKeywordCta ? 'solicitud_guia_retoque' : 'pregunta_photoshop_edicion',
      'neutro',
      0.88,
      [
        isKeywordCta
          ? 'Usuario comentó palabra clave RETOQUE solicitando la guía de edición.'
          : 'Pregunta técnica sobre Photoshop, capas, retoque o flujo de edición.',
      ],
    );
  }

  // 7. Category B — Cameras & Gear Questions
  const gearPatterns = [
    /\b(camara|camaras|lente|lentes|objetivo|objetivos|50mm|85mm|35mm|24-70|canon|nikon|sony|fuji|fujifilm|mirrorless|dslr|flash|tripode|softbox|sensor|equipo|comprar)\b/,
  ];
  if (gearPatterns.some((re) => re.test(norm)) && hasQuestion) {
    return buildResult(
      'B',
      'pregunta_camaras_y_equipos',
      'neutro',
      0.87,
      ['Consulta sobre selección o uso de cámaras, lentes o accesorios fotográficos.'],
    );
  }

  // 8. Category A — Photography Technique Questions
  const photoTechPatterns = [
    /\b(iso|apertura|diafragma|velocidad|obturacion|exposicion|triangulo|ruido|enfoque|autofocus|iluminacion|luz|contraluz|composicion|tercios|retrato|bokeh|profundidad\s+de\s+campo|manual|celular|movil)\b/,
  ];
  if (photoTechPatterns.some((re) => re.test(norm)) && hasQuestion) {
    return buildResult(
      'A',
      'pregunta_tecnica_fotografia',
      'neutro',
      0.86,
      ['Pregunta técnica sobre exposición, luz, enfoque o técnica fotográfica.'],
    );
  }

  // 9. Category E — Positive Comments & Praise
  const positivePatterns = [
    /\b(excelente|gracias|muchas\s+gracias|genial|buenisimo|me\s+encanto|increible|brutal|sigan\s+asi|felicidades|felicitaciones|crack|maestro|bravo|super\s+claro|al\s+fin\s+entendi|muy\s+bueno)\b/,
    /[🔥👏❤️🙌😍💯✨]/u,
  ];
  if (positivePatterns.some((re) => re.test(norm) || re.test(raw)) && !hasQuestion) {
    return buildResult(
      'E',
      'felicitacion_o_agradecimiento',
      'positivo',
      0.9,
      ['Comentario de agradecimiento, reconocimiento o valoración positiva del contenido.'],
    );
  }

  // If it's a short general question on a photography Reel, route to A using post context
  if (hasQuestion) {
    return buildResult(
      'A',
      'pregunta_general_sobre_publicacion',
      'neutro',
      0.72,
      [
        `Pregunta general contextualizada en la publicación "${context.postTitle ?? 'Reel de FotoAprendizaje'}".`,
      ],
    );
  }

  // Ambiguous comment without clear positive or technical signal -> Human review (I)
  return buildResult(
    'I',
    'comentario_ambiguo_requiere_revision',
    'neutro',
    0.55,
    ['Intención ambigua; se escala a revisión humana por precaución.'],
  );
}

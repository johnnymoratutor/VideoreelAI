import { type StoredInstagramComment } from '../schema/comments.schema';

export interface ReplySafetyCheck {
  valid: boolean;
  violations: string[];
}

export interface ReplyDraftResult {
  suggestedReply: string;
  recommendedAction: 'review_and_approve' | 'human_escalate_dm' | 'ignore_no_reply';
  safety: ReplySafetyCheck;
  engine: 'local-editorial' | 'google-gemini';
}

const FORBIDDEN_PRICE_OR_PROMO_RE = [
  /(?:us\$|rd\$|\$)\s*\d+/i,
  /\b\d+\s*(?:dolares|dólares|pesos|usd|dop)\b/i,
  /\b\d+\s*%\s*(?:de\s+)?descuento\b/i,
  /\b(oferta\s+relampago|oferta\s+relámpago|cupos?\s+limitados?|solo\s+hoy|2x1|garantizado\s+100%)\b/i,
];

const FORBIDDEN_COMBATIVE_RE = [
  /\b(idiota|estupido|estúpido|ridiculo|ridículo|mentira|callate|cállate|ignorante|no\s+sabes\s+nada|te\s+equivocas\s+totalmente)\b/i,
];

const FORBIDDEN_PRIVATE_DATA_RE = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  /\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/,
  /IGAA[A-Za-z0-9_-]{12,}/,
  /EAA[A-Za-z0-9_-]{12,}/,
  /Bearer\s+[A-Za-z0-9._~+/=-]+/i,
];

/**
 * Mandatory safety gate run on EVERY drafted, edited, or approved reply before
 * it can ever be published to Instagram.
 * Prevents invented prices/promos, combative tone, or private data disclosure.
 */
export function validateReplySafety(
  text: string,
  options: { allowCustomCommercialPriceByHuman?: boolean } = {},
): ReplySafetyCheck {
  const trimmed = text.trim();
  const violations: string[] = [];

  if (trimmed.length < 10) {
    violations.push('La respuesta es demasiado corta (mínimo 10 caracteres).');
  }
  if (trimmed.length > 900) {
    violations.push('La respuesta excede los 900 caracteres recomendados para comentarios.');
  }
  if (!options.allowCustomCommercialPriceByHuman) {
    for (const re of FORBIDDEN_PRICE_OR_PROMO_RE) {
      if (re.test(trimmed)) {
        violations.push(
          'Contiene precios, montos o promociones no autorizadas; FotoAprendizaje AI no debe inventar tarifas ni ofertas.',
        );
        break;
      }
    }
  }
  for (const re of FORBIDDEN_COMBATIVE_RE) {
    if (re.test(trimmed)) {
      violations.push('Detectado tono confrontativo o inapropiado; nunca discutir con usuarios.');
      break;
    }
  }
  for (const re of FORBIDDEN_PRIVATE_DATA_RE) {
    if (re.test(trimmed)) {
      violations.push('Detectada posible información privada (correo, teléfono o credencial).');
      break;
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Contextualized reply generator aligned with FotoAprendizaje's voice:
 * warm, educational, natural, non-repetitive, and strictly grounded without
 * inventing prices, promotions, or unverified policies.
 */
export function draftContextualReplyLocal(comment: StoredInstagramComment): ReplyDraftResult {
  const user = `@${comment.username.replace(/^@/, '')}`;
  const norm = normalize(comment.text);
  const cat = comment.classification.category;

  // Category H: Spam or Offensive -> recommend ignoring publicly (never argue, never auto-delete)
  if (cat === 'H') {
    const draft =
      'Recomendación de seguridad: NO responder públicamente a comentarios de spam u ofensivos para no darles visibilidad ni iniciar discusiones. Pulsa "Rechazar respuesta" para archivarlo.';
    return {
      suggestedReply: draft,
      recommendedAction: 'ignore_no_reply',
      safety: validateReplySafety(draft),
      engine: 'local-editorial',
    };
  }

  // Category I: Sensitive / Privacy / Minors / Legal -> empathetic human-only escalation
  if (cat === 'I') {
    const draft = `Hola ${user}, agradecemos que nos avises de inmediato. Tomamos la privacidad y el cuidado de las familias con total seriedad; por favor escríbenos por mensaje directo ahora mismo para que nuestro equipo de dirección atienda tu caso de forma prioritaria y confidencial.`;
    return {
      suggestedReply: draft,
      recommendedAction: 'human_escalate_dm',
      safety: validateReplySafety(draft),
      engine: 'local-editorial',
    };
  }

  // Category G: Complaints / Reclaims -> calm, empathetic de-escalation (human review required)
  if (cat === 'G') {
    const draft = `Hola ${user}, lamentamos sinceramente el inconveniente y entendemos tu molestia. Queremos revisar el estado de tu caso personalmente hoy mismo; por favor envíanos un mensaje directo con el nombre del colegio o pedido para darle seguimiento inmediato.`;
    return {
      suggestedReply: draft,
      recommendedAction: 'human_escalate_dm',
      safety: validateReplySafety(draft),
      engine: 'local-editorial',
    };
  }

  // Category F: Commercial Inquiries -> warm invitation to DM without inventing prices
  if (cat === 'F') {
    const draft = `¡Hola ${user}! Muchas gracias por el interés en trabajar con FotoAprendizaje. Con gusto revisamos disponibilidad y preparamos una propuesta adaptada a las necesidades de tu institución o proyecto; escríbenos por mensaje directo para coordinar todos los detalles.`;
    return {
      suggestedReply: draft,
      recommendedAction: 'human_escalate_dm',
      safety: validateReplySafety(draft),
      engine: 'local-editorial',
    };
  }

  // Category D: FotoAprendizaje courses & services -> zero invented dates/prices
  if (cat === 'D') {
    const draft = `¡Hola ${user}! Qué alegría saber que te interesa formarte con nosotros. Puedes consultar nuestra oferta educativa actualizada en fotoaprendizaje.com o escribirnos por mensaje directo contándonos tu nivel actual para orientarte hacia el taller ideal.`;
    return {
      suggestedReply: draft,
      recommendedAction: 'review_and_approve',
      safety: validateReplySafety(draft),
      engine: 'local-editorial',
    };
  }

  // Category C: Photoshop & Editing questions
  if (cat === 'C') {
    let reply: string;
    if (/gaussiano|desenfoque|radio|frecuencia/.test(norm)) {
      reply = `¡Excelente pregunta, ${user}! En la capa de baja frecuencia el radio del Desenfoque Gaussiano depende de la resolución de tu foto: suele funcionar muy bien entre 4 y 9 píxeles, buscando el punto exacto donde desaparecen los poros finos pero se conservan los rasgos del rostro. Si quieres la guía completa, revisa tu mensaje directo.`;
    } else if (/retoque/.test(norm)) {
      reply = `¡Genial, ${user}! Gracias por comentar RETOQUE. La clave está en separar textura y color sin perder poros reales y bajar la opacidad del grupo al 70% al terminar. ¿Qué tipo de retratos editas con más frecuencia?`;
    } else {
      reply = `¡Hola ${user}! En Photoshop lo más importante es trabajar de forma no destructiva con capas separadas y ajustes suaves para conservar un acabado natural. Cuéntanos qué paso te está costando más y con gusto te orientamos.`;
    }
    return {
      suggestedReply: reply,
      recommendedAction: 'review_and_approve',
      safety: validateReplySafety(reply),
      engine: 'local-editorial',
    };
  }

  // Category B: Cameras & Gear questions
  if (cat === 'B') {
    let reply: string;
    if (/50mm|lente|empezar/.test(norm)) {
      reply = `¡Hola ${user}! Para comenzar, casi cualquier cámara con modo manual (incluso de entrada o usada en buen estado) combinada con un lente fijo 50mm f/1.8 te dará un salto enorme en nitidez y desenfoque sin desbalancear tu presupuesto. ¿Te interesa más retrato, eventos o fotografía escolar?`;
    } else {
      reply = `¡Buena consulta, ${user}! Más que la marca de la cámara, te conviene priorizar un buen lente luminoso y controles manuales cómodos según el tipo de fotografía que practicas. Si nos cuentas qué fotos quieres lograr, te ayudamos a afinar la elección.`;
    }
    return {
      suggestedReply: reply,
      recommendedAction: 'review_and_approve',
      safety: validateReplySafety(reply),
      engine: 'local-editorial',
    };
  }

  // Category A: Photography Technique questions
  if (cat === 'A') {
    let reply: string;
    if (/iso|ruido|noche/.test(norm)) {
      reply = `¡Gran pregunta, ${user}! El ruido aumenta al subir mucho el ISO, pero puedes mantenerlo controlado abriendo más el diafragma (número F bajo) y bajando la velocidad hasta el límite estable de tu pulso o usando trípode. Una buena exposición desde la toma siempre genera menos ruido que rescatar sombras después.`;
    } else if (/apertura|diafragma|f\/|bokeh/.test(norm)) {
      reply = `¡Hola ${user}! Un número F bajo (como f/1.8 o f/2.8) deja entrar más luz y suaviza el fondo, mientras que valores más cerrados (f/5.6–f/8) mantienen más elementos enfocados en grupo o paisaje. ¿Sobre qué tipo de escena lo estás practicando?`;
    } else {
      reply = `¡Hola ${user}! Gracias por tu pregunta sobre "${comment.postTitle}". Te recomendamos practicar en modo manual ajustando primero la luz principal y verificando el exposímetro antes de disparar. Si nos das un poco más de contexto de tu toma, lo vemos juntos.`;
    }
    return {
      suggestedReply: reply,
      recommendedAction: 'review_and_approve',
      safety: validateReplySafety(reply),
      engine: 'local-editorial',
    };
  }

  // Category E: Positive comments & praise -> natural, varied gratitude referencing context
  const reply = `¡Muchísimas gracias, ${user}! Nos alegra muchísimo que este contenido sobre "${comment.postTitle}" te haya resultado claro y útil. ¿Qué otro tema de fotografía o edición te gustaría ver en el próximo video?`;
  return {
    suggestedReply: reply,
    recommendedAction: 'review_and_approve',
    safety: validateReplySafety(reply),
    engine: 'local-editorial',
  };
}

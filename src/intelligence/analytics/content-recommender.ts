import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  INTELLIGENCE_CATEGORIES,
  INTELLIGENCE_CATEGORY_LABELS,
  type IntelligenceCategory,
} from '../schema/config.schema';
import {
  type CategoryCoverageStat,
  type ContentRecommendation,
  contentRecommendationSchema,
  type EditorialObjective,
  type RecommendationsFile,
  recommendationsFileSchema,
  type RepetitionAlert,
} from '../schema/recommendations.schema';
import { IntelligenceStore } from '../store/intelligence-store';
import { RecommendationStore } from '../store/recommendation-store';
import { buildAnalyticsReportDataset } from './report-dataset';

export interface CuratedTopicIdea {
  slug: string;
  title: string;
  category: IntelligenceCategory;
  objective: EditorialObjective;
  targetDurationSec: number;
  suggestedFormat: string;
  hookIdea: string;
  keyPoints: string[];
  ctaIdea: string;
  keywords: string[];
}

/**
 * 24 FotoAprendizaje topic ideas spanning all 8 mandatory Stage 5 categories
 * (3 high-value ideas per category combining education and commercial growth).
 */
export const STAGE5_RECOMMENDATION_CATALOG: CuratedTopicIdea[] = [
  // 1. Fotografía y manejo de cámara
  {
    slug: 'enfoque-continuo-af-c-vs-af-s',
    title: 'AF-S vs. AF-C: cómo evitar fotos borrosas cuando el sujeto se mueve',
    category: 'fotografia-y-camara',
    objective: 'educativo',
    targetDurationSec: 40,
    suggestedFormat: 'Reel 3D Low-Poly / Demostración visor de cámara',
    hookIdea: 'Si tus fotos salen movidas aunque uses buena luz, cambia este ajuste de enfoque.',
    keyPoints: [
      'AF-S bloquea el foco para retratos quietos.',
      'AF-C sigue al sujeto en movimiento continuo.',
      'Activa detección de ojo + ráfaga corta en niños y deportes.',
    ],
    ctaIdea: 'Comenta ENFOQUE y te envío la guía rápida de modos AF.',
    keywords: ['enfoque', 'borrosa', 'autofocus', 'af-c', 'af-s', 'movimiento', 'camara', 'nitidez'],
  },
  {
    slug: 'medicion-puntual-vs-matricial',
    title: 'Medición puntual vs. matricial: controla fondos muy brillantes sin quemar el rostro',
    category: 'fotografia-y-camara',
    objective: 'educativo',
    targetDurationSec: 42,
    suggestedFormat: 'Reel educativo con comparativa antes/después',
    hookIdea: '¿Por qué tu sujeto sale oscuro cuando hay sol detrás? El problema es el modo de medición.',
    keyPoints: [
      'Matricial promedia toda la escena y falla a contraluz.',
      'Puntual mide la luz exactamente sobre el rostro.',
      'Compensa +0.7 EV en pieles iluminadas por detrás.',
    ],
    ctaIdea: 'Guarda este Reel para tu próxima sesión en exteriores.',
    keywords: ['medicion', 'contraluz', 'oscuro', 'quemado', 'exposimetro', 'luz', 'camara'],
  },
  {
    slug: 'lente-50mm-vs-85mm-retratos',
    title: '50mm vs. 85mm en retratos: qué lente comprime mejor el fondo y favorece el rostro',
    category: 'fotografia-y-camara',
    objective: 'hibrido',
    targetDurationSec: 44,
    suggestedFormat: 'Reel comparativo visual con ejemplo de distancia focal',
    hookIdea: 'El mismo rostro cambia por completo según uses 35mm, 50mm o 85mm.',
    keyPoints: [
      'El 50mm f/1.8 es versátil y económico para empezar.',
      'El 85mm reduce distorsión facial y separa el fondo.',
      'Cómo elegir según el espacio disponible en interiores.',
    ],
    ctaIdea: 'Comenta LENTE y cuéntame cuál usas hoy en tus sesiones.',
    keywords: ['lente', 'objetivo', '50mm', '85mm', '35mm', 'equipo', 'retrato', 'bokeh'],
  },

  // 2. Fotografía escolar
  {
    slug: 'flujo-entrega-rapida-graduaciones',
    title: 'Cómo organizar y entregar 300 fotos de graduación en 48 horas sin caos',
    category: 'fotografia-escolar',
    objective: 'comercial',
    targetDurationSec: 48,
    suggestedFormat: 'Reel 3D Home Studio con checklist holográfico',
    hookIdea: 'Fotografiar un colegio entero es fácil; el verdadero reto es no perder un solo nombre.',
    keyPoints: [
      'Foto de tarjeta/código antes de cada estudiante.',
      'Nomenclatura automática por curso y sección.',
      'Galería de selección rápida para padres con entrega digital + impresa.',
    ],
    ctaIdea: 'Comenta ESCOLAR si quieres nuestra plantilla de flujo de trabajo.',
    keywords: ['escolar', 'graduacion', 'colegio', 'entrega', 'padres', 'organizar', 'sesiones'],
  },
  {
    slug: 'poses-naturales-ninos-colegio',
    title: '3 trucos para lograr sonrisas naturales en niños tímidos durante sesiones escolares',
    category: 'fotografia-escolar',
    objective: 'hibrido',
    targetDurationSec: 38,
    suggestedFormat: 'Reel storytelling educativo en estudio escolar',
    hookIdea: 'Nunca le digas "sonríe" a un niño frente a la cámara: prueba estos 3 juegos.',
    keyPoints: [
      'Ponte físicamente a la altura de sus ojos.',
      'Usa preguntas divertidas en lugar de pedir "di queso".',
      'Dispara justo en la risa posterior al juego.',
    ],
    ctaIdea: 'Guarda estos trucos para tu próxima jornada escolar.',
    keywords: ['ninos', 'sonrisa', 'escolar', 'colegio', 'timido', 'retrato infantil', 'poses'],
  },
  {
    slug: 'paquetes-impresos-fotografia-escolar',
    title: 'Cómo estructurar 3 paquetes de fotografía escolar que los padres compran con gusto',
    category: 'fotografia-escolar',
    objective: 'comercial',
    targetDurationSec: 45,
    suggestedFormat: 'Reel infográfico con escalera de valor (Básico / Familiar / Recuerdo)',
    hookIdea: 'Si solo vendes fotos sueltas en colegios, estás dejando la mitad de tus ingresos en la mesa.',
    keyPoints: [
      'Paquete Básico accesible para máxima participación.',
      'Paquete Familiar (opción recomendada) con copias para abuelos.',
      'Paquete Recuerdo con foto enmarcada + copia digital.',
    ],
    ctaIdea: 'Comenta PAQUETE si quieres aprender fotografía escolar con FotoAprendizaje.',
    keywords: ['paquetes', 'escolar', 'ingresos', 'padres', 'vender', 'colegio', 'impreso'],
  },

  // 3. Photoshop y retoque fotográfico
  {
    slug: 'dodge-and-burn-volumen-retratos',
    title: 'Dodge & Burn en Photoshop: cómo dar volumen profesional al rostro sin manchar la piel',
    category: 'photoshop-y-retoque',
    objective: 'educativo',
    targetDurationSec: 45,
    suggestedFormat: 'Reel 3D Low-Poly + inserto de capas Photoshop',
    hookIdea: '¿Tus retratos lucen planos después de editar? Aprende Dodge & Burn en 3 pasos.',
    keyPoints: [
      'Usa dos capas de Curvas (luz y sombra) con máscaras invertidas.',
      'Pincel blanco suave al 3%–5% de flujo para transiciones limpias.',
      'Refuerza pómulos, puente nasal y brillo en ojos sin alterar textura.',
    ],
    ctaIdea: 'Comenta VOLUMEN para recibir el flujo paso a paso.',
    keywords: ['photoshop', 'dodge', 'burn', 'volumen', 'curvas', 'edicion', 'retoque', 'mascara'],
  },
  {
    slug: 'correccion-color-piel-curvas-photoshop',
    title: 'Cómo corregir tonos rojizos o amarillentos en la piel con Curvas y Mapa de Degradado',
    category: 'photoshop-y-retoque',
    objective: 'educativo',
    targetDurationSec: 42,
    suggestedFormat: 'Reel demostrativo con barra de tono/saturación en vivo',
    hookIdea: 'Antes de mover todos los deslizadores de color, revisa los valores RGB de la piel.',
    keyPoints: [
      'Verifica el balance de blancos antes de retocar color.',
      'Corrige dominantes verdes/magentas de luces fluorescentes.',
      'Unifica cuello y rostro usando Corrección Selectiva suave.',
    ],
    ctaIdea: 'Guarda este ajuste para corregir retratos con luz mixta.',
    keywords: ['color', 'balance', 'blancos', 'rojizo', 'photoshop', 'correccion', 'tonos', 'edicion'],
  },
  {
    slug: 'acciones-photoshop-automatizar-lotes',
    title: 'Automatiza tu edición con Acciones de Photoshop y ahorra horas en sesiones grandes',
    category: 'photoshop-y-retoque',
    objective: 'hibrido',
    targetDurationSec: 40,
    suggestedFormat: 'Reel 3D Home Studio enfocado en productividad',
    hookIdea: 'Si repites los mismos 8 clics en cada foto, necesitas crear una Acción hoy mismo.',
    keyPoints: [
      'Graba pasos repetitivos: tamaño web, enfoque final y perfil sRGB.',
      'Aplica a carpetas completas con Procesador de Imágenes.',
      'Reserva tu tiempo creativo para el color y el retoque fino.',
    ],
    ctaIdea: 'Comenta ACCION si quieres que suba un tutorial completo de automatización.',
    keywords: ['acciones', 'automatizar', 'lotes', 'photoshop', 'tiempo', 'flujo', 'productividad'],
  },

  // 4. Iluminación y composición
  {
    slug: 'esquema-rembrandt-un-solo-flash',
    title: 'Iluminación Rembrandt con una sola luz: volumen cinematográfico en cualquier habitación',
    category: 'iluminacion-y-composicion',
    objective: 'educativo',
    targetDurationSec: 42,
    suggestedFormat: 'Reel 3D estudio fotográfico con rotación de luz en vivo',
    hookIdea: 'No necesitas 4 flashes para un retrato de revista: basta colocar una luz a 45 grados.',
    keyPoints: [
      'Coloca la fuente a 45° lateral y ligeramente por encima de los ojos.',
      'Busca el triángulo de luz característico en la mejilla sombreada.',
      'Usa un rebotador blanco económico si quieres suavizar las sombras.',
    ],
    ctaIdea: 'Guarda este esquema y pruébalo esta semana con luz de ventana o flash.',
    keywords: ['rembrandt', 'flash', 'iluminacion', 'esquema', 'estudio', 'sombras', 'luz', 'retrato'],
  },
  {
    slug: 'regla-tercios-vs-lineas-guia',
    title: 'Más allá de la regla de los tercios: usa líneas guía para dirigir la mirada al instante',
    category: 'iluminacion-y-composicion',
    objective: 'educativo',
    targetDurationSec: 36,
    suggestedFormat: 'Reel motion graphics con superposición geométrica',
    hookIdea: 'La diferencia entre una foto correcta y una memorable está en cómo guías el ojo.',
    keyPoints: [
      'Barandales, caminos y marcos arquitectónicos dirigen la atención.',
      'Deja espacio negativo hacia donde mira el sujeto.',
      'Limpia elementos distractores en los bordes antes de disparar.',
    ],
    ctaIdea: 'Comenta COMPOSICION si quieres parte 2 con marcos naturales.',
    keywords: ['composicion', 'tercios', 'lineas', 'encuadre', 'mirada', 'estetica', 'fondo'],
  },
  {
    slug: 'hora-dorada-contraluz-retratos',
    title: 'Cómo aprovechar la hora dorada a contraluz sin perder contraste en el rostro',
    category: 'iluminacion-y-composicion',
    objective: 'educativo',
    targetDurationSec: 38,
    suggestedFormat: 'Reel comparativo de posición respecto al sol',
    hookIdea: 'El sol de frente hace cerrar los ojos; ponlo atrás y usa este truco.',
    keyPoints: [
      'Ubica el sol detrás del sujeto para crear luz de recorte en el cabello.',
      'Usa parasol o bloquea el destello directo con un árbol o pared.',
      'Rellena suavemente el rostro con reflector dorado o blanco.',
    ],
    ctaIdea: 'Guarda este tip antes de tu próxima sesión al atardecer.',
    keywords: ['hora dorada', 'atardecer', 'contraluz', 'sol', 'exteriores', 'iluminacion', 'reflector'],
  },

  // 5. Fotografía con teléfonos móviles
  {
    slug: 'fotos-nocturnas-telefono-sin-ruido',
    title: 'Cómo tomar fotos nocturnas nítidas con tu teléfono móvil sin ruido ni luces quemadas',
    category: 'fotografia-movil',
    objective: 'educativo',
    targetDurationSec: 36,
    suggestedFormat: 'Reel práctico con pantalla simulada de cámara móvil',
    hookIdea: 'Tus fotos de noche con el celular salen granuladas por este único ajuste automático.',
    keyPoints: [
      'Toca la zona más brillante y baja ligeramente la exposición.',
      'Apoya los codos o usa superficie firme durante el modo noche.',
      'Limpia el lente antes de disparar para eliminar halos en farolas.',
    ],
    ctaIdea: 'Comenta MOVIL si quieres más trucos de fotografía con celular.',
    keywords: ['telefono', 'movil', 'celular', 'noche', 'nocturna', 'iphone', 'android', 'ruido'],
  },
  {
    slug: 'retratos-profesionales-celular-distancia',
    title: 'Por qué el zoom 2x o 3x de tu celular hace mejores retratos que el lente principal',
    category: 'fotografia-movil',
    objective: 'educativo',
    targetDurationSec: 35,
    suggestedFormat: 'Reel comparativo 1x vs 2x en smartphone',
    hookIdea: 'Deja de acercar el teléfono a la cara: usa el lente 2x y da dos pasos atrás.',
    keyPoints: [
      'El gran angular 1x exagera la nariz y distorsiona proporciones.',
      'El telefoto 2x/3x estiliza el rostro y comprime el fondo.',
      'Combínalo con luz lateral suave para un acabado tipo cámara profesional.',
    ],
    ctaIdea: 'Pruébalo hoy y cuéntame en comentarios si notaste la diferencia.',
    keywords: ['celular', 'movil', 'telefono', 'zoom', 'retrato', 'smartphone', 'camara'],
  },
  {
    slug: 'editar-fotos-movil-lightroom-gratis',
    title: '3 ajustes gratuitos en Lightroom Mobile que transforman cualquier foto de celular',
    category: 'fotografia-movil',
    objective: 'hibrido',
    targetDurationSec: 40,
    suggestedFormat: 'Reel paso a paso con antes/después',
    hookIdea: 'No necesitas filtros de pago: estos 3 ajustes gratuitos elevan cualquier foto móvil.',
    keyPoints: [
      'Recupera altas luces y levanta sombras suavemente.',
      'Ajusta temperatura y matiz antes de tocar saturación.',
      'Usa Viñeta sutil y Claridad moderada para dar profundidad.',
    ],
    ctaIdea: 'Guarda este flujo para editar desde tu teléfono en 2 minutos.',
    keywords: ['lightroom', 'movil', 'celular', 'editar', 'gratis', 'filtros', 'telefono'],
  },

  // 6. Cultura general fotográfica
  {
    slug: 'historia-primera-fotografia-niepce',
    title: '8 horas de exposición: la increíble historia de la primera fotografía de la humanidad',
    category: 'cultura-fotografica',
    objective: 'educativo',
    targetDurationSec: 42,
    suggestedFormat: 'Reel storytelling ilustrado / documental corto',
    hookIdea: 'Hoy tomas una foto en 1/1000 de segundo; la primera de la historia tardó 8 horas.',
    keyPoints: [
      'En 1826 Nicéphore Niépce capturó "Vista desde la ventana en Le Gras".',
      'El sol se movió tanto que iluminó ambos lados de los edificios.',
      'Así nació la base óptica de las cámaras que usamos hoy.',
    ],
    ctaIdea: '¿Conocías este dato? Sigue a @fotoaprendizaje para más cultura fotográfica.',
    keywords: ['historia', 'niepce', 'primera fotografia', 'curiosidad', 'cultura', 'origen'],
  },
  {
    slug: 'henri-cartier-bresson-instante-decisivo',
    title: 'Qué es el "Instante Decisivo" de Cartier-Bresson y cómo aplicarlo en tus fotos hoy',
    category: 'cultura-fotografica',
    objective: 'educativo',
    targetDurationSec: 44,
    suggestedFormat: 'Reel documental cinematográfico',
    hookIdea: 'El secreto del padre del fotoperiodismo no era la cámara más cara, sino anticiparse.',
    keyPoints: [
      'Encuentra primero el fondo y la luz ideales.',
      'Espera con paciencia el gesto o cruce geométrico exacto.',
      'Dispara en el pico emocional, no cinco segundos tarde.',
    ],
    ctaIdea: 'Guarda esta lección clásica para tu próxima salida fotográfica.',
    keywords: ['cartier-bresson', 'instante decisivo', 'fotografo', 'historia', 'calle', 'cultura'],
  },
  {
    slug: 'evolucion-camaras-rollo-mirrorless',
    title: 'Del cuarto oscuro a las cámaras Mirrorless: cómo cambió la fotografía en 100 años',
    category: 'cultura-fotografica',
    objective: 'educativo',
    targetDurationSec: 40,
    suggestedFormat: 'Reel línea de tiempo animada en motion graphics',
    hookIdea: 'Antes tenías 36 disparos y esperabas días para ver una foto; mira cuánto cambió.',
    keyPoints: [
      'Película 35mm democratizó la fotografía portátil.',
      'DSLR digitales trajeron revisión instantánea en pantalla.',
      'Mirrorless eliminaron el espejo mecánico y sumaron enfoque inteligente.',
    ],
    ctaIdea: 'Comenta: ¿llegaste a usar cámara de rollo o empezaste en digital?',
    keywords: ['evolucion', 'camaras', 'rollo', 'mirrorless', 'dslr', 'historia', 'cultura'],
  },

  // 7. Consejos para fotógrafos principiantes
  {
    slug: 'empezar-fotografia-poco-presupuesto',
    title: 'Cómo empezar en fotografía con poco presupuesto sin caer en la trampa del equipo caro',
    category: 'consejos-principiantes',
    objective: 'hibrido',
    targetDurationSec: 42,
    suggestedFormat: 'Reel 3D Home Studio cercano y motivacional',
    hookIdea: 'El mayor mito al empezar en fotografía es creer que necesitas una cámara de US$3,000.',
    keyPoints: [
      'Domina luz natural y composición con el equipo que ya tienes.',
      'Invierte primero en formación y un lente fijo luminoso usado.',
      'Construye un portafolio de 12 fotos sólidas antes de actualizar cámara.',
    ],
    ctaIdea: 'Comenta EMPEZAR si estás dando tus primeros pasos en fotografía.',
    keywords: ['principiante', 'empezar', 'presupuesto', 'barato', 'equipo', 'consejos', 'aprender'],
  },
  {
    slug: '5-errores-principiantes-raw-vs-jpg',
    title: 'RAW vs. JPG: cuándo vale la pena disparar en RAW y cuándo te frena',
    category: 'consejos-principiantes',
    objective: 'educativo',
    targetDurationSec: 38,
    suggestedFormat: 'Reel comparativo visual directo',
    hookIdea: 'Disparar siempre en JPG puede costarte el cielo quemado de tu mejor retrato.',
    keyPoints: [
      'RAW conserva máxima información para recuperar luces y sombras.',
      'JPG pesa menos y sirve para entregas inmediatas sin edición profunda.',
      'Consejo práctico: usa RAW en sesiones pagadas y eventos clave.',
    ],
    ctaIdea: 'Guarda este resumen y cuéntame si disparas en RAW o JPG.',
    keywords: ['raw', 'jpg', 'principiante', 'errores', 'archivo', 'edicion', 'camara'],
  },
  {
    slug: 'ejercicios-semanales-mejorar-ojo',
    title: 'El reto de un solo lente durante 7 días para mejorar tu ojo fotográfico rápido',
    category: 'consejos-principiantes',
    objective: 'educativo',
    targetDurationSec: 36,
    suggestedFormat: 'Reel dinámico de reto semanal',
    hookIdea: 'Si quieres mejorar más rápido este mes, deja el zoom quieto por 7 días.',
    keyPoints: [
      'Obliga a mover tus pies para encontrar mejores ángulos.',
      'Entrena tu cerebro a previsualizar el encuadre antes de subir la cámara.',
      'Analiza tus 3 mejores fotos al final de la semana.',
    ],
    ctaIdea: '¿Aceptas el reto? Escribe RETO en los comentarios.',
    keywords: ['mejorar', 'practica', 'principiante', 'ojo', 'reto', 'consejos', 'aprender'],
  },

  // 8. Negocio y emprendimiento fotográfico
  {
    slug: 'como-calcular-precio-sesion-fotografica',
    title: 'Cómo calcular el precio real de tu sesión fotográfica sin trabajar a pérdida',
    category: 'negocio-y-emprendimiento',
    objective: 'comercial',
    targetDurationSec: 46,
    suggestedFormat: 'Reel 3D Home Studio con calculadora holográfica de costos',
    hookIdea: 'Cobrar solo por la hora de fotos es el error que mantiene sin ganancias a muchos fotógrafos.',
    keyPoints: [
      'Incluye horas de preparación, traslado, selección y edición.',
      'Suma desgaste de equipo, software, almacenamiento e impuestos.',
      'Define un margen de ganancia real y presenta paquetes claros.',
    ],
    ctaIdea: 'Comenta PRECIO si quieres aprender a cotizar profesionalmente.',
    keywords: ['precio', 'cobrar', 'cotizar', 'negocio', 'emprender', 'ganancias', 'clientes', 'sesion'],
  },
  {
    slug: 'conseguir-primeros-clientes-instagram',
    title: '3 cambios en tu perfil de Instagram para convertir seguidores en clientes de fotografía',
    category: 'negocio-y-emprendimiento',
    objective: 'comercial',
    targetDurationSec: 42,
    suggestedFormat: 'Reel práctico con checklist de perfil comercial',
    hookIdea: 'Tener fotos bonitas no basta si quien entra a tu perfil no sabe qué servicio vendes.',
    keyPoints: [
      'Biografía clara: especialidad + ciudad + cómo agendar.',
      '3 publicaciones fijadas: mejor trabajo, proceso y testimonios.',
      'Llamada a la acción directa por DM o enlace de contacto.',
    ],
    ctaIdea: 'Guarda este checklist y revisa hoy mismo tu biografía.',
    keywords: ['clientes', 'instagram', 'negocio', 'ventas', 'perfil', 'emprendimiento', 'servicios'],
  },
  {
    slug: 'contrato-basico-sesiones-fotograficas',
    title: '4 cláusulas que nunca deben faltar en tu acuerdo antes de hacer una sesión pagada',
    category: 'negocio-y-emprendimiento',
    objective: 'comercial',
    targetDurationSec: 44,
    suggestedFormat: 'Reel educativo profesional con tarjetas clave',
    hookIdea: 'Un acuerdo claro por escrito evita el 90% de los malentendidos con clientes.',
    keyPoints: [
      'Anticipo de reserva y política de reprogramación.',
      'Cantidad exacta de fotos entregadas y plazo de entrega.',
      'Derechos de uso en portafolio y costo por fotos adicionales.',
    ],
    ctaIdea: 'Comenta CONTRATO si quieres saber más sobre gestión de clientes.',
    keywords: ['contrato', 'cliente', 'negocio', 'sesion', 'pagada', 'acuerdo', 'profesional'],
  },
];

const STOPWORDS = new Set([
  'para', 'como', 'con', 'los', 'las', 'del', 'que', 'una', 'unos', 'unas', 'por',
  'tus', 'sin', 'mas', 'este', 'esta', 'esto', 'sobre', 'paso', 'fotoaprendizaje',
  'fotos', 'foto', 'fotografia', 'cuando', 'donde', 'antes', 'despues', 'mejor',
]);

function normalizeTokens(text: string): Set<string> {
  const clean = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ');
  const out = new Set<string>();
  for (const w of clean.split(/\s+/)) {
    if (w.length >= 4 && !STOPWORDS.has(w)) {
      out.add(w);
    }
  }
  return out;
}

export function computeTopicSimilarity(textA: string, textB: string): number {
  const a = normalizeTokens(textA);
  const b = normalizeTokens(textB);
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const t of a) {
    if (b.has(t)) shared += 1;
  }
  const union = a.size + b.size - shared;
  const jaccard = union > 0 ? shared / union : 0;
  const overlap = shared / Math.min(a.size, b.size);
  return Math.round(((jaccard * 0.5 + overlap * 0.5) * 100)) / 100;
}

interface RecentTopicReference {
  title: string;
  category?: IntelligenceCategory | null;
  source: 'stage5-media' | 'stage4-history' | 'stage4-queue';
}

export interface ContentRecommenderOptions {
  store?: IntelligenceStore;
  recommendationStore?: RecommendationStore;
  automationDir?: string;
  catalog?: CuratedTopicIdea[];
  nowFn?: () => Date;
}

export interface GenerateRecommendationsParams {
  count?: number;
  focusObjective?: 'all' | EditorialObjective;
  audienceQuestions?: string[];
  similarityThreshold?: number;
}

/**
 * Stage 5E Learning & Editorial Content Recommender.
 * Evaluates historical performance, detects topic repetition across Stage 4 + Stage 5
 * (STRICTLY READ-ONLY on automation/*), balances all 8 FotoAprendizaje categories,
 * incorporates audience FAQ/comment demand, and outputs human-reviewable proposals.
 */
export class ContentRecommendationEngine {
  private readonly store: IntelligenceStore;
  private readonly recommendationStore: RecommendationStore;
  private readonly automationDir: string;
  private readonly catalog: CuratedTopicIdea[];
  private readonly nowFn: () => Date;

  constructor(options: ContentRecommenderOptions = {}) {
    this.store = options.store ?? new IntelligenceStore();
    this.recommendationStore =
      options.recommendationStore ?? new RecommendationStore(this.store.baseDir);
    this.automationDir = options.automationDir ?? path.resolve(process.cwd(), 'automation');
    this.catalog = options.catalog ?? STAGE5_RECOMMENDATION_CATALOG;
    this.nowFn = options.nowFn ?? (() => new Date());
  }

  /** Reads Stage 4 history & queue in strict read-only mode to avoid recommending duplicates. */
  private async readStage4RecentTitles(): Promise<RecentTopicReference[]> {
    const refs: RecentTopicReference[] = [];
    const historyPath = path.join(this.automationDir, 'history.json');
    if (existsSync(historyPath)) {
      try {
        const parsed = JSON.parse(await readFile(historyPath, 'utf-8')) as {
          entries?: Array<{ topicTitle?: string; status?: string }>;
        };
        for (const e of parsed.entries ?? []) {
          if (e.topicTitle && e.status === 'published') {
            refs.push({ title: e.topicTitle, source: 'stage4-history' });
          }
        }
      } catch {
        // Ignore gracefully
      }
    }

    const queuePath = path.join(this.automationDir, 'queue.json');
    if (existsSync(queuePath)) {
      try {
        const parsed = JSON.parse(await readFile(queuePath, 'utf-8')) as {
          items?: Array<{ topicTitle?: string; status?: string }>;
        };
        for (const q of parsed.items ?? []) {
          if (q.topicTitle && q.status !== 'cancelled') {
            refs.push({ title: q.topicTitle, source: 'stage4-queue' });
          }
        }
      } catch {
        // Ignore gracefully
      }
    }
    return refs;
  }

  /** Optionally reads stored audience comments from Stage 5F+ when present on disk. */
  private async readStoredAudienceQuestions(): Promise<string[]> {
    const commentsPath = path.join(this.store.baseDir, 'comments.json');
    if (!existsSync(commentsPath)) return [];
    try {
      const parsed = JSON.parse(await readFile(commentsPath, 'utf-8')) as {
        items?: Array<{ text?: string; category?: string }>;
      };
      return (parsed.items ?? [])
        .filter((c) => c.text && (c.text.includes('?') || ['A', 'B', 'C', 'D', 'F'].includes(c.category ?? '')))
        .map((c) => c.text!.trim())
        .slice(0, 25);
    } catch {
      return [];
    }
  }

  public async generateRecommendations(
    params: GenerateRecommendationsParams = {},
  ): Promise<RecommendationsFile> {
    const now = this.nowFn();
    const nowIso = now.toISOString();
    const targetCount = Math.min(12, Math.max(3, params.count ?? 8));
    const similarityThreshold = params.similarityThreshold ?? 0.38;

    const [mediaIndex, snapshots, accountHistory, stage4Refs, storedQuestions, prevFile] =
      await Promise.all([
        this.store.loadMediaIndex(),
        this.store.loadSnapshots(),
        this.store.loadAccountHistory(),
        this.readStage4RecentTitles(),
        this.readStoredAudienceQuestions(),
        this.recommendationStore.load(),
      ]);

    const dataset = buildAnalyticsReportDataset({
      mediaItems: mediaIndex.items,
      snapshots,
      accountHistory,
      periodType: 'monthly',
      windowDays: 60,
      now,
    });

    const audienceQuestions = Array.from(
      new Set([
        ...(params.audienceQuestions ?? []).map((q) => q.trim()).filter(Boolean),
        ...storedQuestions,
      ]),
    );

    const recentRefs: RecentTopicReference[] = [
      ...mediaIndex.items.map((m) => ({
        title: `${m.topicTitle} ${m.hashtags.join(' ')}`,
        category: m.category ?? null,
        source: 'stage5-media' as const,
      })),
      ...stage4Refs,
    ];

    // 1. Build 8-category coverage & performance map
    const catStatsMap = new Map(dataset.byCategory.map((c) => [c.category, c]));
    const maxQuality = Math.max(1, ...dataset.byCategory.map((c) => c.avgQualityScore));

    const categoryCoverage: CategoryCoverageStat[] = INTELLIGENCE_CATEGORIES.map((cat) => {
      const stat = catStatsMap.get(cat);
      const publishedCount = stat?.postCount ?? 0;
      let status: CategoryCoverageStat['status'] = 'sin-cobertura';
      if (publishedCount > 0) {
        if ((stat?.avgQualityScore ?? 0) >= maxQuality * 0.85) status = 'lider';
        else if (publishedCount === 1) status = 'subrepresentada';
        else status = 'equilibrada';
      }
      return {
        category: cat,
        label: INTELLIGENCE_CATEGORY_LABELS[cat],
        publishedCount,
        avgReach: stat?.avgReach ?? null,
        avgSaveRatePct: stat?.avgSaveRatePct ?? null,
        status,
      };
    });

    // 2. Detect saturation / repeated recent topics across published items
    const repetitionAlerts: RepetitionAlert[] = [];
    const recentCategories = mediaIndex.items.slice(0, 3).map((m) => m.category).filter(Boolean);
    const catFreq = new Map<IntelligenceCategory, number>();
    for (const c of recentCategories) {
      if (c) catFreq.set(c, (catFreq.get(c) ?? 0) + 1);
    }
    for (const [cat, freq] of catFreq.entries()) {
      if (freq >= 2) {
        repetitionAlerts.push({
          kind: 'category-saturation',
          category: cat,
          message: `La categoría "${INTELLIGENCE_CATEGORY_LABELS[cat]}" aparece en ${freq} de las últimas 3 publicaciones; conviene alternar hacia categorías sin cobertura reciente.`,
          relatedTitles: mediaIndex.items
            .filter((m) => m.category === cat)
            .slice(0, 3)
            .map((m) => m.topicTitle),
        });
      }
    }

    // Check pairwise similarity among already published Reels
    for (let i = 0; i < mediaIndex.items.length; i += 1) {
      for (let j = i + 1; j < mediaIndex.items.length; j += 1) {
        const a = mediaIndex.items[i]!;
        const b = mediaIndex.items[j]!;
        const sim = computeTopicSimilarity(a.topicTitle, b.topicTitle);
        if (sim >= 0.45) {
          repetitionAlerts.push({
            kind: 'similar-topic',
            category: a.category,
            similarityScore: sim,
            message: `Temas muy similares detectados en el historial reciente (similitud ${Math.round(sim * 100)}%): evitar otra variación inmediata.`,
            relatedTitles: [a.topicTitle, b.topicTitle],
          });
        }
      }
    }

    // Preserve prior human review decisions by recommendation ID
    const prevById = new Map(prevFile.items.map((item) => [item.id, item]));

    // 3. Score candidates & filter out duplicates too similar to recent Stage 4 / Stage 5 posts
    let excludedDuplicatesCount = 0;
    const scored: ContentRecommendation[] = [];

    for (const idea of this.catalog) {
      if (
        params.focusObjective &&
        params.focusObjective !== 'all' &&
        idea.objective !== params.focusObjective
      ) {
        continue;
      }

      const candidateText = `${idea.title} ${idea.keywords.join(' ')}`;
      let maxSim = 0;
      let closestTitle = '';
      for (const ref of recentRefs) {
        const sim = computeTopicSimilarity(candidateText, ref.title);
        if (sim > maxSim) {
          maxSim = sim;
          closestTitle = ref.title;
        }
      }

      if (maxSim >= similarityThreshold) {
        excludedDuplicatesCount += 1;
        repetitionAlerts.push({
          kind: 'similar-topic',
          category: idea.category,
          similarityScore: maxSim,
          message: `Se descartó automáticamente la idea "${idea.title}" por alta similitud (${Math.round(maxSim * 100)}%) con contenido reciente.`,
          relatedTitles: [idea.title, closestTitle.slice(0, 80)],
        });
        continue;
      }

      // Match audience FAQ / comments demand
      const matchedQuestions: string[] = [];
      const ideaTokens = new Set([
        ...normalizeTokens(idea.title),
        ...idea.keywords.map((k) =>
          k
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, ''),
        ),
      ]);
      for (const q of audienceQuestions) {
        const qNorm = q
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        let hits = 0;
        for (const kw of ideaTokens) {
          if (kw.length >= 4 && qNorm.includes(kw)) hits += 1;
        }
        if (hits >= 1) {
          matchedQuestions.push(q);
        }
      }

      const catStat = catStatsMap.get(idea.category);
      const perfBonus = catStat ? Math.round((catStat.avgQualityScore / maxQuality) * 24) : 10;
      const gapBonus = !catStat || catStat.postCount === 0 ? 22 : catStat.postCount === 1 ? 10 : 0;
      const saturationPenalty = (catFreq.get(idea.category) ?? 0) >= 2 ? 15 : 0;
      const faqBonus = Math.min(24, matchedQuestions.length * 14);
      const objectiveBonus = idea.objective === 'hibrido' ? 6 : idea.objective === 'comercial' ? 4 : 5;
      const noveltyBonus = Math.round((1 - maxSim) * 14);

      const priorityScore = Math.max(
        20,
        Math.min(100, 32 + perfBonus + gapBonus + faqBonus + objectiveBonus + noveltyBonus - saturationPenalty),
      );

      const dataSignals: string[] = [];
      if (!catStat || catStat.postCount === 0) {
        dataSignals.push(`Brecha editorial: "${INTELLIGENCE_CATEGORY_LABELS[idea.category]}" no tiene publicaciones recientes.`);
      } else {
        dataSignals.push(
          `Rendimiento histórico en ${INTELLIGENCE_CATEGORY_LABELS[idea.category]}: alcance prom. ${catStat.avgReach}, guardados/alcance ${catStat.avgSaveRatePct ?? 0}%.`,
        );
      }
      if (matchedQuestions.length > 0) {
        dataSignals.push(
          `Demanda directa detectada en ${matchedQuestions.length} pregunta(s) de la audiencia.`,
        );
      }
      dataSignals.push(`Novedad verificada (similitud máxima con historial reciente: ${Math.round(maxSim * 100)}%).`);

      const rationaleParts = [
        matchedQuestions.length > 0
          ? `Responde directamente a inquietudes reales de la audiencia ("${matchedQuestions[0]!.slice(0, 70)}")`
          : !catStat || catStat.postCount === 0
            ? `Amplía la variedad temática cubriendo la categoría "${INTELLIGENCE_CATEGORY_LABELS[idea.category]}"`
            : `Aprovecha el buen desempeño de "${INTELLIGENCE_CATEGORY_LABELS[idea.category]}" con un ángulo fresco sin repetir temas recientes`,
        `y alinea con objetivo ${idea.objective} de FotoAprendizaje.`,
      ];

      const recId = `rec-${idea.slug}`;
      const existing = prevById.get(recId);

      scored.push(
        contentRecommendationSchema.parse({
          id: recId,
          title: idea.title,
          category: idea.category,
          categoryLabel: INTELLIGENCE_CATEGORY_LABELS[idea.category],
          objective: idea.objective,
          priorityScore,
          targetDurationSec: idea.targetDurationSec,
          suggestedFormat: idea.suggestedFormat,
          hookIdea: idea.hookIdea,
          keyPoints: idea.keyPoints,
          ctaIdea: idea.ctaIdea,
          rationale: rationaleParts.join(' '),
          dataSignals,
          matchedAudienceQuestions: matchedQuestions.slice(0, 3),
          maxSimilarityToRecent: maxSim,
          status: existing?.status ?? 'pending',
          reviewerNote: existing?.reviewerNote,
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
        }),
      );
    }

    // 4. Select balanced top recommendations ensuring broad coverage across categories
    scored.sort((a, b) => b.priorityScore - a.priorityScore);
    const selected: ContentRecommendation[] = [];
    const seenCats = new Set<IntelligenceCategory>();

    // First pass: pick highest-scored recommendation from each distinct category
    for (const item of scored) {
      if (selected.length >= targetCount) break;
      if (!seenCats.has(item.category)) {
        selected.push(item);
        seenCats.add(item.category);
      }
    }
    // Second pass: fill remaining slots by highest score
    for (const item of scored) {
      if (selected.length >= targetCount) break;
      if (!selected.some((s) => s.id === item.id)) {
        selected.push(item);
      }
    }

    const result = recommendationsFileSchema.parse({
      version: '5.0.0',
      generatedAt: nowIso,
      updatedAt: nowIso,
      autoApplyToStage4: false,
      categoryCoverage,
      repetitionAlerts: repetitionAlerts.slice(0, 10),
      excludedDuplicatesCount,
      audienceQuestionsAnalyzed: audienceQuestions,
      items: selected,
    });

    const saved = await this.recommendationStore.save(result);
    await this.store.appendAudit('recommendations.generated', 'info', {
      generatedCount: saved.items.length,
      excludedDuplicatesCount,
      categoriesCovered: seenCats.size,
      audienceQuestionsCount: audienceQuestions.length,
      autoApplyToStage4: false,
    });

    return saved;
  }
}

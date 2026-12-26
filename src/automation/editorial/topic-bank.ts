import {
  type ContentCategory,
  type TopicBankEntry,
  topicBankEntrySchema,
} from '../schema/automation.schema';

const RAW_TOPICS: TopicBankEntry[] = [
  // =========================================================================
  // CATEGORÍA A — MANEJO DE CÁMARAS
  // =========================================================================
  {
    id: 'cam-triangulo-exposicion',
    category: 'camaras',
    slug: 'auto-a1-triangulo-exposicion',
    title: 'Triángulo de exposición sin enredos: apertura, velocidad e ISO',
    hookHeadline: '¿Tus fotos salen oscuras o borrosas?',
    hookSubheadline: 'Domina los 3 ajustes que controlan toda fotografía.',
    hookNarration:
      '¿Tus fotos en modo manual salen oscuras o movidas? En treinta segundos vas a entender el triángulo de exposición para siempre.',
    visualStyle: 'modern-motion',
    narrativeTone: 'educativo',
    targetDurationSec: 36,
    verifiedFacts: [
      'Un paso (1 EV) duplica o reduce a la mitad la cantidad de luz que llega al sensor.',
      'La apertura (f/) controla la entrada de luz y la profundidad de campo; menor número f = fondo más desenfocado.',
      'La velocidad de obturación congela o muestra movimiento; la regla base a pulso es 1 dividido por la distancia focal.',
      'El ISO amplifica la señal del sensor; mantenerlo lo más bajo posible reduce el ruido digital.',
    ],
    explainerHeadline: 'Tres variables que trabajan en equipo',
    explainerNarration:
      'Cada foto depende del equilibrio entre apertura, velocidad de obturación e ISO. Cuando mueves uno, compensas con otro.',
    stepsHeadline: 'Cómo ajustarlo en 3 pasos',
    stepsNarration:
      'Primero elige tu apertura según el desenfoque que buscas. Luego ajusta la velocidad para evitar trepidación. Por último, sube el ISO solo lo necesario.',
    steps: [
      { title: '1. Apertura (f/)', detail: 'f/1.8–f/2.8 para retratos con bokeh; f/8 para paisajes nítidos.', icon: 'aperture' },
      { title: '2. Velocidad (1/s)', detail: 'Usa 1/250 s o más para personas en movimiento y niños.', icon: 'timer' },
      { title: '3. ISO inteligente', detail: 'Empieza en ISO 100–400 y súbelo solo si falta luz real.', icon: 'sun' },
    ],
    comparisonHeadline: 'Modo Automático vs. Control Consciente',
    comparisonNarration:
      'En automático la cámara adivina tu intención; con el triángulo dominado tú decides el enfoque, la luz y la nitidez.',
    comparison: {
      leftLabel: 'Sin control',
      leftTitle: 'Modo Automático',
      leftPoints: ['Sube el ISO sin necesidad y genera ruido', 'Baja velocidad y deja rostros movidos'],
      rightLabel: 'Con criterio',
      rightTitle: 'Triángulo Equilibrado',
      rightPoints: ['Fondo cremoso con nitidez exacta en los ojos', 'Exposición limpia incluso en luz difícil'],
    },
    ctaHeadline: 'Aprende fotografía con método real',
    ctaNarration:
      'Guarda esta guía para tu próxima sesión y sigue a FotoAprendizaje para dominar tu cámara paso a paso.',
    practicalTip:
      'Practica hoy en modo Prioridad de Apertura (A o Av) fijando ISO automático con límite máximo de 1600 y velocidad mínima de 1/125 s.',
    interactionQuestion:
      '¿Cuál de los tres ajustes te costó más entender al principio: apertura, velocidad o ISO?',
    hashtags: [
      '#FotoAprendizaje',
      '#TrianguloDeExposicion',
      '#AprenderFotografia',
      '#ModoManual',
      '#FotografiaParaPrincipiantes',
      '#CursoDeFotografia',
    ],
    visualPreset: 'exposure-triangle',
  },
  {
    id: 'cam-enfoque-medicion-luz',
    category: 'camaras',
    slug: 'auto-a2-enfoque-medicion-luz',
    title: 'AF-S vs AF-C y medición de luz para retratos siempre nítidos',
    hookHeadline: 'El secreto de un enfoque perfecto',
    hookSubheadline: 'Por qué cambiar de AF-S a AF-C salva tus retratos.',
    hookNarration:
      '¿Alguna vez enfocaste perfecto y al abrir la foto los ojos salieron desenfocados? El error suele estar en el modo de enfoque.',
    visualStyle: 'educational-infographic',
    narrativeTone: 'educativo',
    targetDurationSec: 36,
    verifiedFacts: [
      'AF-S (Single) bloquea el foco al presionar medio obturador; ideal para sujetos estáticos.',
      'AF-C (Continuo / AI Servo) recalcula la distancia en tiempo real mientras el sujeto se mueve.',
      'La medición puntual lee la luz en un 2%–5% del encuadre, ideal en contraluces fuertes.',
    ],
    explainerHeadline: 'Cada sujeto exige su modo de enfoque',
    explainerNarration:
      'Si tu sujeto respira, camina o es un niño riendo, AF-S se queda atrás en décimas de segundo. Ahí entra el enfoque continuo.',
    stepsHeadline: 'Configuración rápida infalible',
    stepsNarration:
      'Activa enfoque continuo con detección de ojos, usa punto único o zona pequeña y mide la exposición sobre la piel iluminada.',
    steps: [
      { title: '1. AF-C / AI Servo', detail: 'Sigue el movimiento real sin perder el foco en los ojos.', icon: 'focus' },
      { title: '2. Medición ponderada', detail: 'Evita rostros oscuros cuando hay ventanas detrás.', icon: 'sun' },
      { title: '3. Disparo en ráfaga', detail: 'Toma 3 cuadros por gesto para capturar la mejor expresión.', icon: 'camera' },
    ],
    comparisonHeadline: 'AF-S vs. AF-C en acción',
    comparisonNarration:
      'Usa AF-S para arquitectura o producto fijo, y cambia a AF-C siempre que fotografíes personas en movimiento.',
    comparison: {
      leftLabel: 'Sujeto quieto',
      leftTitle: 'AF-S (Enfoque único)',
      leftPoints: ['Ideal para producto, paisajes y bodegones', 'Falla si el retrato se inclina hacia adelante'],
      rightLabel: 'Personas / Niños',
      rightTitle: 'AF-C (Enfoque continuo)',
      rightPoints: ['Rastrea el ojo en tiempo real cuadro a cuadro', 'Multiplica las fotos utilizables por sesión'],
    },
    ctaHeadline: 'Menos fotos perdidas, más nitidez',
    ctaNarration:
      'Configura tu cámara hoy antes de salir a disparar y sigue a FotoAprendizaje para más guías prácticas.',
    practicalTip:
      'Asigna el enfoque al botón trasero (Back Button Focus) en modo AF-C: obtendrás precisión de enfoque único y seguimiento continuo en el mismo botón.',
    interactionQuestion:
      '¿Ya usas enfoque continuo (AF-C) en tus retratos o todavía disparas en AF-S?',
    hashtags: [
      '#FotoAprendizaje',
      '#EnfoqueFotografico',
      '#TipsDeFotografia',
      '#ManejoDeCamara',
      '#RetratoNitido',
      '#FotografosLatinos',
    ],
    visualPreset: 'aperture',
  },
  {
    id: 'cam-errores-lentes-principiantes',
    category: 'camaras',
    slug: 'auto-a3-lentes-errores-comunes',
    title: '3 errores con lentes que arruinan tus fotos (y cómo corregirlos)',
    hookHeadline: 'No necesitas otra cámara todavía',
    hookSubheadline: 'Estos 3 errores con tu lente restan nitidez a tus fotos.',
    hookNarration:
      'Antes de gastar dinero en otra cámara, revisa si estás cometiendo alguno de estos tres errores con tu lente actual.',
    visualStyle: 'modern-motion',
    narrativeTone: 'dinamico',
    targetDurationSec: 36,
    verifiedFacts: [
      'Cerrar 1 a 2 pasos desde la apertura máxima (el punto dulce) aumenta significativamente la nitidez óptica.',
      'El parasol reduce el velo óptico (flare) y mejora el contraste real en exteriores soleados.',
      'Las focales muy angulares (18–24 mm) usadas muy cerca distorsionan las proporciones faciales.',
    ],
    explainerHeadline: 'La óptica premia la técnica antes que el precio',
    explainerNarration:
      'Incluso un lente básico de kit puede entregar imágenes sorprendentes cuando respetas su distancia focal y su punto dulce.',
    stepsHeadline: 'Corrige estos 3 hábitos hoy',
    stepsNarration:
      'Primero, usa siempre el parasol en exteriores. Segundo, evita disparar retratos pegado a 18 milímetros. Tercero, cierra un paso la apertura cuando busques máxima nitidez.',
    steps: [
      { title: '1. Punto dulce óptico', detail: 'En un 50 mm f/1.8, disparar en f/2.8 entrega nitidez espectacular.', icon: 'aperture' },
      { title: '2. Distancia y focal', detail: 'Aléjate y usa 50–85 mm para rostros proporcionados y naturales.', icon: 'ruler' },
      { title: '3. Parasol siempre', detail: 'Protege el cristal y elimina reflejos que lavan el contraste.', icon: 'shield' },
    ],
    comparisonHeadline: 'Retrato a 24 mm vs. 85 mm',
    comparisonNarration:
      'La distancia al sujeto cambia por completo la perspectiva del rostro y la compresión del fondo.',
    comparison: {
      leftLabel: 'Muy cerca',
      leftTitle: 'Angular 18–24 mm',
      leftPoints: ['Exagera nariz y frente en primeros planos', 'Incluye fondos desordenados'],
      rightLabel: 'Distancia ideal',
      rightTitle: 'Retrato 50–85 mm',
      rightPoints: ['Proporciones faciales armónicas y favorecedoras', 'Fondo limpio y comprimido'],
    },
    ctaHeadline: 'Sácale todo el jugo a tu equipo',
    ctaNarration:
      'Prueba estos tres ajustes con el lente que ya tienes y síguenos en FotoAprendizaje para seguir creciendo.',
    practicalTip:
      'Haz una prueba hoy mismo: fotografía el mismo objeto a máxima apertura y luego cerrando dos pasos; compara la nitidez en los bordes al 100%.',
    interactionQuestion:
      '¿Cuál es el lente que más usas en tus sesiones y por qué es tu favorito?',
    hashtags: [
      '#FotoAprendizaje',
      '#LentesFotograficos',
      '#ErroresDeFotografia',
      '#FotografiaDigital',
      '#AprenderFotografia',
      '#EquipoFotografico',
    ],
    visualPreset: 'aperture',
  },

  // =========================================================================
  // CATEGORÍA B — FOTOGRAFÍA ESCOLAR
  // =========================================================================
  {
    id: 'esc-conseguir-primer-colegio',
    category: 'fotografia-escolar',
    slug: 'auto-b1-conseguir-primer-colegio',
    title: 'Cómo conseguir tu primer colegio y organizar una sesión escolar rentable',
    hookHeadline: '¿Quieres vivir de la fotografía escolar?',
    hookSubheadline: '3 pasos probados para cerrar tu primer colegio sin improvisar.',
    hookNarration:
      'La fotografía escolar es uno de los nichos más estables del año, pero los colegios no contratan al más barato: contratan al mejor organizado.',
    visualStyle: 'commercial-ad',
    narrativeTone: 'inspirador',
    targetDurationSec: 38,
    verifiedFacts: [
      'Los colegios deciden proveedores fotográficos al inicio de cada periodo escolar o 2–3 meses antes de graduaciones.',
      'Ofrecer una muestra física impresa y un cronograma sin interrumpir clases es el factor decisivo para directores.',
      'Un flujo ordenado con fichas por estudiante permite fotografiar de 25 a 35 alumnos por hora sin estrés.',
    ],
    explainerHeadline: 'Qué busca realmente un director de colegio',
    explainerNarration:
      'La dirección quiere cero caos en el horario de clases, trato respetuoso con los niños y entregas impecables para las familias.',
    stepsHeadline: 'Tu plan en 3 pasos claros',
    stepsNarration:
      'Primero arma un portafolio físico con tres muestras reales. Segundo presenta una propuesta con horarios por curso. Tercero ofrece paquetes claros para los padres.',
    steps: [
      { title: '1. Muestra física', detail: 'Lleva retratos impresos y una carpeta real, nunca solo el celular.', icon: 'image' },
      { title: '2. Logística por curso', detail: 'Propón turnos de 20 minutos por salón sin alterar la jornada.', icon: 'calendar' },
      { title: '3. Paquetes escalonados', detail: 'Incluye foto impresa, copia digital y opción familiar de recuerdo.', icon: 'layers' },
    ],
    comparisonHeadline: 'Improvisar vs. Sistema Escolar Profesional',
    comparisonNarration:
      'Cuando presentas orden y calidad tangible, dejas de competir por precio y te conviertes en el fotógrafo oficial año tras año.',
    comparison: {
      leftLabel: 'Enfoque débil',
      leftTitle: 'Vender fotos sueltas',
      leftPoints: ['Demoras y desorden en los salones', 'Ticket bajo y padres indecisos'],
      rightLabel: 'Método rentable',
      rightTitle: 'Propuesta Integral',
      rightPoints: ['Jornada fluida que enamora a la dirección', 'Contratos recurrentes cada año escolar'],
    },
    ctaHeadline: 'Convierte la fotografía escolar en tu negocio',
    ctaNarration:
      'Guarda esta estrategia y sigue a FotoAprendizaje para aprender logística, iluminación y ventas en fotografía escolar.',
    practicalTip:
      'Antes de visitar un colegio, lleva un dossier impreso de 4 páginas con un cronograma de ejemplo y dos retratos escolares en papel mate fine-art.',
    interactionQuestion:
      '¿Ya trabajas en fotografía escolar o te gustaría cerrar tu primer colegio este año?',
    hashtags: [
      '#FotoAprendizaje',
      '#FotografiaEscolar',
      '#NegocioFotografico',
      '#FotografosEscolares',
      '#EmprenderEnFotografia',
      '#Graduaciones',
    ],
    visualPreset: 'school-session',
  },
  {
    id: 'esc-aumentar-ingresos-paquetes',
    category: 'fotografia-escolar',
    slug: 'auto-b2-aumentar-ingresos-escolar',
    title: 'Cómo aumentar tus ingresos en fotografía escolar sin subir tus horas',
    hookHeadline: 'Gana más en la misma jornada escolar',
    hookSubheadline: 'El secreto está en cómo armas tus paquetes para los padres.',
    hookNarration:
      'Muchos fotógrafos escolares trabajan diez horas y ganan poco porque solo ofrecen una foto individual. Cambia la estructura de tu oferta.',
    visualStyle: 'commercial-ad',
    narrativeTone: 'educativo',
    targetDurationSec: 36,
    verifiedFacts: [
      'Ofrecer 3 niveles de paquete (Básico, Familiar y Recuerdo Completo) eleva el valor promedio por familia.',
      'Las fotos entre hermanos dentro del mismo colegio generan la mayor tasa de compra adicional.',
      'Entregar recordatorios impresos de buena calidad genera recomendaciones directas entre madres.',
    ],
    explainerHeadline: 'Los padres no compran papel: compran memoria',
    explainerNarration:
      'Cuando presentas opciones pensadas para abuelos, escritorios y álbumes familiares, el valor percibido se multiplica.',
    stepsHeadline: '3 palancas que duplican tu ticket',
    stepsNarration:
      'Primero diseña tres paquetes con anclaje claro. Segundo añade retratos de hermanos en el mismo colegio. Tercero incluye un producto estrella enmarcado.',
    steps: [
      { title: '1. Regla de 3 paquetes', detail: 'Esencial, Familiar (el más elegido) y Colección con marco.', icon: 'layers' },
      { title: '2. Retrato de hermanos', detail: 'Solo toma 2 minutos extra y emociona a toda la familia.', icon: 'users' },
      { title: '3. Producto tangible', detail: 'Una caja de recuerdos o marco eleva tu margen sin bajar calidad.', icon: 'gift' },
    ],
    comparisonHeadline: 'Una foto suelta vs. Experiencia Familiar',
    comparisonNarration:
      'La diferencia entre sobrevivir y escalar tu estudio escolar está en el valor emocional de cada entrega.',
    comparison: {
      leftLabel: 'Bajo margen',
      leftTitle: 'Foto única básica',
      leftPoints: ['Competencia directa por precio mínimo', 'Sin opciones para abuelos ni hermanos'],
      rightLabel: 'Alto valor',
      rightTitle: 'Paquetes de Recuerdo',
      rightPoints: ['Mayor ingreso por cada estudiante fotografiado', 'Familias felices que recomiendan tu trabajo'],
    },
    ctaHeadline: 'Profesionaliza tu estudio escolar',
    ctaNarration:
      'Aplica esta estructura en tu próxima cotización y sigue a FotoAprendizaje para más estrategias de negocio fotográfico.',
    practicalTip:
      'Nombra tus paquetes por su valor emocional (Recuerdo, Familia, Legado) en lugar de "Paquete 1, 2 y 3", y destaca visualmente la opción intermedia.',
    interactionQuestion:
      '¿Qué producto adicional te piden más los padres: copias para abuelos, fotos digitales o retratos enmarcados?',
    hashtags: [
      '#FotoAprendizaje',
      '#FotografiaEscolar',
      '#NegocioDeFotografia',
      '#MarketingParaFotografos',
      '#RetratoEscolar',
      '#EmprendimientoCreativo',
    ],
    visualPreset: 'ai-workflow',
  },
  {
    id: 'esc-graduaciones-iluminacion-flujo',
    category: 'fotografia-escolar',
    slug: 'auto-b3-graduaciones-sin-estres',
    title: 'Fotografía de graduaciones: flujo rápido e iluminación sin reflejos',
    hookHeadline: '¿Birretes con sombras y lentes con reflejos?',
    hookSubheadline: 'Así iluminan las graduaciones los fotógrafos escolares pro.',
    hookNarration:
      'Fotografiar graduaciones tiene dos trampas clásicas: la visera del birrete tapando los ojos y el brillo del flash en los lentes.',
    visualStyle: 'cinematic-documentary',
    narrativeTone: 'educativo',
    targetDurationSec: 36,
    verifiedFacts: [
      'Un modificador grande (octabox o paraguas de 105–120 cm) a 35–45° suaviza las sombras bajo el birrete.',
      'Elevar ligeramente la luz o girar el rostro 10 grados elimina reflejos directos en gafas graduadas.',
      'Marcar con cinta el punto exacto de los pies mantiene exposición e iluminación idénticas en 100 alumnos.',
    ],
    explainerHeadline: 'Consistencia técnica para cientos de graduandos',
    explainerNarration:
      'Un set bien medido te permite concentrarte al cien por ciento en sacar una sonrisa genuina a cada estudiante.',
    stepsHeadline: 'Ajustes clave para graduaciones',
    stepsNarration:
      'Coloca un modificador amplio a cuarenta y cinco grados, usa un reflector blanco abajo para rellenar la sombra del birrete y marca el suelo con cinta.',
    steps: [
      { title: '1. Luz principal suave', detail: 'Octabox amplio a 45° para piel limpia y volumen natural.', icon: 'sun' },
      { title: '2. Relleno bajo el birrete', detail: 'Reflector blanco en la cintura aclara los ojos sin aplanar.', icon: 'sparkles' },
      { title: '3. Control de gafas', detail: 'Sube la luz 15 cm o inclina levemente las patillas.', icon: 'check' },
    ],
    comparisonHeadline: 'Flash directo vs. Esquema Escolar Pro',
    comparisonNarration:
      'Diez minutos extra montando tu luz ahorran horas de retoque frente a la computadora.',
    comparison: {
      leftLabel: 'Flash en cámara',
      leftTitle: 'Luz dura frontal',
      leftPoints: ['Reflejos blancos tapando las pupilas', 'Togas negras sin textura ni detalle'],
      rightLabel: 'Set calibrado',
      rightTitle: 'Luz direccional + relleno',
      rightPoints: ['Ojos luminosos bajo el birrete', 'Colores consistentes listos para imprimir'],
    },
    ctaHeadline: 'Eleva tus sesiones de graduación',
    ctaNarration:
      'Guarda este esquema para tu próxima ceremonia y sigue a FotoAprendizaje para más técnicas de iluminación real.',
    practicalTip:
      'Antes del primer estudiante, haz una toma de prueba con carta gris o tarjeta de balance de blancos: te ahorrará horas corrigiendo color en lote.',
    interactionQuestion:
      '¿Cuál ha sido tu mayor reto técnico al fotografiar una graduación escolar?',
    hashtags: [
      '#FotoAprendizaje',
      '#FotografiaDeGraduacion',
      '#FotografiaEscolar',
      '#IluminacionFotografica',
      '#RetratoProfesional',
      '#TipsFotograficos',
    ],
    visualPreset: 'golden-hour',
  },

  // =========================================================================
  // CATEGORÍA C — RETOQUE FOTOGRÁFICO
  // =========================================================================
  {
    id: 'ret-piel-natural-photoshop',
    category: 'retoque',
    slug: 'auto-c1-retoque-piel-natural',
    title: 'Retoque natural de piel y color en Photoshop sin perder textura real',
    hookHeadline: '¡Deja de dejar la piel como plástico!',
    hookSubheadline: 'El secreto del retoque editorial que conserva cada poro.',
    hookNarration:
      'El error número uno al retocar retratos es abusar del suavizado y borrar la textura real de la piel. Así lo hacen los retocadores profesionales.',
    visualStyle: 'modern-motion',
    narrativeTone: 'educativo',
    targetDurationSec: 38,
    verifiedFacts: [
      'La separación de frecuencias divide una imagen en capa de baja frecuencia (color y tono) y alta frecuencia (textura y poros).',
      'Corregir manchas puntuales con pincel corrector antes de suavizar tonos evita crear parches borrosos.',
      'Mantener una capa de comparación Antes/Después y trabajar en opacidad 40%–60% garantiza resultados naturales.',
    ],
    explainerHeadline: 'Separar color de textura lo cambia todo',
    explainerNarration:
      'Cuando corriges rojeces y sombras por separado de los poros, el rostro luce descansado, luminoso y cien por ciento humano.',
    stepsHeadline: 'Flujo limpio en 3 pasos',
    stepsNarration:
      'Primero limpia imperfecciones temporales con el pincel corrector. Segundo empareja tonos sin tocar la textura. Tercero equilibra el balance de color con sutileza.',
    steps: [
      { title: '1. Limpieza puntual', detail: 'Elimina granitos o cabellos sueltos en una capa vacía no destructiva.', icon: 'wand' },
      { title: '2. Tono sin borrar poros', detail: 'Usa Dodge & Burn suave o baja frecuencia solo para emparejar manchas.', icon: 'layers' },
      { title: '3. Color y contraste real', detail: 'Ajusta curvas y matiz de piel a opacidad moderada (40%–60%).', icon: 'palette' },
    ],
    comparisonHeadline: 'Filtro borroso vs. Retoque Editorial',
    comparisonNarration:
      'Un buen retoque no se nota: hace que la persona se vea en su mejor día, sin perder su esencia.',
    comparison: {
      leftLabel: 'Sobre-editado',
      leftTitle: 'Piel de porcelana artificial',
      leftPoints: ['Desaparecen poros y líneas naturales', 'Aspecto plano al imprimir en papel'],
      rightLabel: 'Nivel editorial',
      rightTitle: 'Textura Real Conservada',
      rightPoints: ['Tono uniforme con volumen y luz natural', 'Resultados impecables en pantalla e impresión'],
    },
    ctaHeadline: 'Domina el retoque con criterio profesional',
    ctaNarration:
      'Guarda este flujo para tu próxima edición en Photoshop y sigue a FotoAprendizaje para más clases de retoque.',
    practicalTip:
      'Al terminar cualquier retoque de piel, baja la opacidad del grupo de retoque al 70% y aléjate un metro de la pantalla: si se ve natural de lejos y de cerca, está listo.',
    interactionQuestion:
      '¿Qué técnica prefieres para retocar retratos: separación de frecuencias o Dodge & Burn?',
    hashtags: [
      '#FotoAprendizaje',
      '#RetoqueFotografico',
      '#PhotoshopEnEspanol',
      '#RetoqueDePiel',
      '#EdicionFotografica',
      '#FotografiaDeRetrato',
    ],
    visualPreset: 'retouch-layers',
  },
  {
    id: 'ret-correccion-color-pieles',
    category: 'retoque',
    slug: 'auto-c2-correccion-color-piel',
    title: 'Corrección de color: cómo lograr tonos de piel reales en cualquier luz',
    hookHeadline: '¿Tus retratos se ven verdes o naranja?',
    hookSubheadline: 'Corrige el color en 3 ajustes exactos antes de aplicar presets.',
    hookNarration:
      'Si aplicas un preset antes de corregir el balance de blancos, las pieles terminan amarillas o verdosas. Sigue este orden profesional.',
    visualStyle: 'educational-infographic',
    narrativeTone: 'educativo',
    targetDurationSec: 36,
    verifiedFacts: [
      'La luz fluorescente suele introducir dominantes verdes que se neutralizan ajustando el deslizador de Matiz hacia magenta.',
      'El tono de piel humana se concentra principalmente en el rango de naranjas y rojos del panel HSL.',
      'Calibrar el balance de blancos sobre un blanco neutro o gris evita desviaciones de color al imprimir.',
    ],
    explainerHeadline: 'Primero corrige, después estiliza',
    explainerNarration:
      'Una corrección limpia te da una base neutra sobre la que cualquier estilo cromático funciona de forma consistente.',
    stepsHeadline: 'Orden profesional de color',
    stepsNarration:
      'Primero neutraliza temperatura y matiz en blancos reales. Segundo ajusta luminancia de naranjas en HSL. Tercero iguala el contraste entre toda la serie.',
    steps: [
      { title: '1. Balance en neutros', detail: 'Usa camisas blancas o paredes grises como referencia real.', icon: 'sliders' },
      { title: '2. Panel HSL en naranjas', detail: 'Controla saturación y brillo de piel sin alterar el fondo.', icon: 'palette' },
      { title: '3. Consistencia en lote', detail: 'Sincroniza ajustes por escenario para que la galería respire igual.', icon: 'layers' },
    ],
    comparisonHeadline: 'Preset a ciegas vs. Color Calibrado',
    comparisonNarration:
      'El color consistente es una de las señales más rápidas de un fotógrafo profesional.',
    comparison: {
      leftLabel: 'Sin corregir',
      leftTitle: 'Dominantes cruzadas',
      leftPoints: ['Cada foto de la sesión tiene otro color de piel', 'Tonos amarillos o magenta en impresión'],
      rightLabel: 'Calibrado',
      rightTitle: 'Paleta Fiel y Cálida',
      rightPoints: ['Pieles naturales bajo cualquier tipo de luz', 'Galería cohesiva de principio a fin'],
    },
    ctaHeadline: 'Edita más rápido y con mejor color',
    ctaNarration:
      'Aplica este orden en tu próxima sesión y sigue a FotoAprendizaje para dominar el color en Lightroom y Photoshop.',
    practicalTip:
      'Descansa la vista 10 segundos mirando una pared neutra antes de aprobar el color final de una sesión: el ojo humano se adapta rápido a dominantes cálidas o frías.',
    interactionQuestion:
      '¿Qué luz te da más dolores de cabeza al corregir color: fluorescentes escolares o sombras verdes bajo árboles?',
    hashtags: [
      '#FotoAprendizaje',
      '#CorreccionDeColor',
      '#EdicionDeFotos',
      '#LightroomTips',
      '#Photoshop',
      '#ColorGrading',
    ],
    visualPreset: 'ai-spark',
  },
  {
    id: 'ret-automatizacion-acciones-lote',
    category: 'retoque',
    slug: 'auto-c3-automatizacion-photoshop',
    title: 'Cómo ahorrar horas editando con acciones y procesamiento por lotes',
    hookHeadline: '¿Pasas noches enteras editando fotos?',
    hookSubheadline: 'Automatiza las tareas repetitivas en Photoshop sin bajar calidad.',
    hookNarration:
      'Si todavía redimensionas, enfocas y exportas tus fotos una por una, estás regalando horas cada semana. Aprende a crear tu propio flujo en lote.',
    visualStyle: 'modern-motion',
    narrativeTone: 'dinamico',
    targetDurationSec: 36,
    verifiedFacts: [
      'Las Acciones de Photoshop graban secuencias repetibles (enfoque de salida, perfil sRGB, tamaño y guardado).',
      'El Procesador de Imágenes permite aplicar una acción a cientos de fotografías automáticamente.',
      'Convertir siempre a espacio de color sRGB antes de exportar para web evita colores apagados en Instagram.',
    ],
    explainerHeadline: 'Tu creatividad va en la foto, no en los clics repetidos',
    explainerNarration:
      'Automatizar pasos técnicos como enfoque de salida, cambio de tamaño y perfil de color te devuelve tiempo para atender clientes.',
    stepsHeadline: 'Crea tu acción en 3 pasos',
    stepsNarration:
      'Primero graba una acción con enfoque de salida y conversión a sRGB. Segundo guárdala en un grupo claro. Tercero ejecútala sobre toda la carpeta con el Procesador de Imágenes.',
    steps: [
      { title: '1. Graba tu Acción', detail: 'Redimensiona a 1080 px, aplica máscara de enfoque y convierte a sRGB.', icon: 'play' },
      { title: '2. Procesador en lote', detail: 'Archivo → Secuencias de comandos → Procesador de imágenes.', icon: 'layers' },
      { title: '3. Control de muestras', detail: 'Revisa 5 fotos al azar para validar nitidez y color antes de entregar.', icon: 'check' },
    ],
    comparisonHeadline: 'Edición manual 1 a 1 vs. Flujo en Lote',
    comparisonNarration:
      'Lo que antes te tomaba tres horas en una sesión escolar, ahora puede quedar listo en cinco minutos.',
    comparison: {
      leftLabel: 'Manual repetitivo',
      leftTitle: '200 fotos una por una',
      leftPoints: ['Cansancio visual y errores de exportación', 'Entregas lentas que frenan tus ventas'],
      rightLabel: 'Automatizado',
      rightTitle: 'Acciones + Lote',
      rightPoints: ['Misma nitidez y perfil sRGB en cada archivo', 'Entregas rápidas que sorprenden al cliente'],
    },
    ctaHeadline: 'Trabaja más inteligente en tu estudio',
    ctaNarration:
      'Crea hoy tu primera acción de exportación y sigue a FotoAprendizaje para más productividad fotográfica.',
    practicalTip:
      'Incluye siempre el paso "Convertir en perfil → sRGB IEC61966-2.1" dentro de tu acción de exportación para redes sociales: evitarás cambios bruscos de color en móviles.',
    interactionQuestion:
      '¿Qué tarea repetitiva de edición te gustaría automatizar primero en tu flujo de trabajo?',
    hashtags: [
      '#FotoAprendizaje',
      '#AutomatizacionPhotoshop',
      '#FlujoDeTrabajo',
      '#RetoqueFotografico',
      '#ProductividadFotografica',
      '#EdicionEnLote',
    ],
    visualPreset: 'ai-workflow',
  },

  // =========================================================================
  // CATEGORÍA D — CULTURA GENERAL FOTOGRÁFICA
  // =========================================================================
  {
    id: 'cul-primera-fotografia-historia',
    category: 'cultura',
    slug: 'auto-d1-primera-fotografia-historia',
    title: 'La primera fotografía de la historia tardó 8 horas en exponerse',
    hookHeadline: '¿Sabías que la primera foto tardó 8 horas?',
    hookSubheadline: 'El increíble origen de la fotografía en 1826.',
    hookNarration:
      'Hoy tomamos una foto en una milésima de segundo, pero la primera fotografía permanente de la historia necesitó más de ocho horas de exposición.',
    visualStyle: 'cinematic-documentary',
    narrativeTone: 'documental',
    targetDurationSec: 36,
    verifiedFacts: [
      'Joseph Nicéphore Niépce creó "Vista desde la ventana en Le Gras" alrededor de 1826–1827 en Francia.',
      'Utilizó una cámara oscura y una placa de peltre recubierta con betún de Judea (heliografía).',
      'Por durar horas la exposición, el sol iluminó ambos lados de los edificios en la misma imagen.',
    ],
    explainerHeadline: 'De una placa de metal al bolsillo',
    explainerNarration:
      'Nicéphore Niépce usó una cámara oscura y una placa metálica con betún de Judea. Como el sol cruzó el cielo durante la toma, iluminó los dos lados del tejado a la vez.',
    stepsHeadline: '3 hitos que cambiaron la luz',
    stepsNarration:
      'En mil ochocientos veintiséis nació la heliografía. En mil ochocientos treinta y nueve el daguerrotipo popularizó el retrato. Y en mil ochocientos ochenta y ocho Kodak acercó la cámara a las familias.',
    steps: [
      { title: '1826 · Niépce', detail: 'Primera imagen permanente sobre peltre tras ~8 horas de luz.', icon: 'history' },
      { title: '1839 · Daguerrotipo', detail: 'Reduce el tiempo a minutos y hace famoso el retrato.', icon: 'camera' },
      { title: '1888 · Rollo portátil', detail: 'Lleva la fotografía fuera del estudio hacia las familias.', icon: 'film' },
    ],
    comparisonHeadline: '1826 vs. Hoy',
    comparisonNarration:
      'La tecnología cambió por completo, pero el propósito sigue siendo el mismo: detener el tiempo para no olvidar.',
    comparison: {
      leftLabel: 'Heliografía 1826',
      leftTitle: '8 horas de exposición',
      leftPoints: ['Placa metálica única sin copias', 'Solo arquitectura inmóvil a pleno sol'],
      rightLabel: 'Era digital actual',
      rightTitle: '1/4000 s en tu mano',
      rightPoints: ['Congela una sonrisa espontánea al instante', 'Comparte y preserva recuerdos familiares'],
    },
    ctaHeadline: 'Conoce la historia que inspira tu ojo',
    ctaNarration:
      'Cada vez que presionas el obturador continúas dos siglos de historia. Sigue a FotoAprendizaje para más cultura fotográfica.',
    practicalTip:
      'Estudiar fotografía clásica entrena tu ojo más rápido que comprar equipo nuevo: dedica 10 minutos a la semana a analizar por qué funciona una foto histórica.',
    interactionQuestion:
      '¿Conocías esta curiosidad de las 8 horas de exposición y las sombras en ambos lados del edificio?',
    hashtags: [
      '#FotoAprendizaje',
      '#HistoriaDeLaFotografia',
      '#CulturaFotografica',
      '#CuriosidadesFotograficas',
      '#AprenderFotografia',
      '#ArteVisual',
    ],
    visualPreset: 'golden-hour',
  },
  {
    id: 'cul-instante-decisivo-bresson',
    category: 'cultura',
    slug: 'auto-d2-instante-decisivo-bresson',
    title: 'Henri Cartier-Bresson y el poder del «instante decisivo»',
    hookHeadline: 'La frase que cambió la fotografía moderna',
    hookSubheadline: 'Qué es el instante decisivo y cómo aplicarlo hoy.',
    hookNarration:
      'Henri Cartier-Bresson demostró que una gran foto no depende de efectos especiales, sino de disparar en la fracción exacta donde todo encaja.',
    visualStyle: 'cinematic-documentary',
    narrativeTone: 'inspirador',
    targetDurationSec: 36,
    verifiedFacts: [
      'Henri Cartier-Bresson (1908–2004) fue cofundador de la agencia Magnum Photos en 1947.',
      'Popularizó el concepto del "instante decisivo": la unión simultánea de geometría visual y emoción humana.',
      'Trabajaba casi exclusivamente con cámara telemétrica de 35 mm y lente de 50 mm, sin recortar sus negativos.',
    ],
    explainerHeadline: 'Geometría y emoción en un mismo segundo',
    explainerNarration:
      'El instante decisivo ocurre cuando el fondo, la luz y el gesto humano se alinean por un segundo irrepetible.',
    stepsHeadline: 'Cómo entrenarlo en tus fotos',
    stepsNarration:
      'Primero elige un fondo limpio con buena luz. Segundo anticipa hacia dónde se mueve el sujeto. Tercero espera con calma y dispara justo antes del gesto cumbre.',
    steps: [
      { title: '1. Encuentra el escenario', detail: 'Busca primero una buena luz y un fondo sin distracciones.', icon: 'frame' },
      { title: '2. Anticipa el gesto', detail: 'Observa el ritmo de la persona antes de levantar la cámara.', icon: 'eye' },
      { title: '3. Dispara con intención', detail: 'Una toma consciente vale más que cien disparos al azar.', icon: 'camera' },
    ],
    comparisonHeadline: 'Disparar sin mirar vs. Anticipación',
    comparisonNarration:
      'Ya sea en la calle, en un evento o en un colegio, el secreto sigue siendo observar antes de disparar.',
    comparison: {
      leftLabel: 'Reactivo',
      leftTitle: 'Llegar tarde al gesto',
      leftPoints: ['Sonrisas a medias y ojos cerrados', 'Fondos que compiten con el protagonista'],
      rightLabel: 'Instante decisivo',
      rightTitle: 'Observar y anticipar',
      rightPoints: ['Expresiones genuinas llenas de vida', 'Composición limpia lista desde cámara'],
    },
    ctaHeadline: 'Entrena tu mirada cada día',
    ctaNarration:
      'Aplica el principio del instante decisivo en tu próxima salida y sigue a FotoAprendizaje para seguir afinando tu ojo.',
    practicalTip:
      'Haz un reto esta semana: sal a fotografiar usando una sola distancia focal fija (o sin hacer zoom en tu celular) y concéntrate solo en el momento exacto del gesto.',
    interactionQuestion:
      '¿Qué fotógrafo clásico o contemporáneo ha inspirado más tu manera de ver la luz?',
    hashtags: [
      '#FotoAprendizaje',
      '#InstanteDecisivo',
      '#CartierBresson',
      '#CulturaFotografica',
      '#FotografiaDeCalle',
      '#ComposicionFotografica',
    ],
    visualPreset: 'rule-of-thirds',
  },
  {
    id: 'cul-evolucion-camaras-espejo-mirrorless',
    category: 'cultura',
    slug: 'auto-d3-evolucion-reflex-mirrorless',
    title: 'Por qué desapareció el espejo en las cámaras modernas (Réflex vs Mirrorless)',
    hookHeadline: '¿Por qué ya casi no hacen cámaras con espejo?',
    hookSubheadline: 'La evolución real de las réflex a las sin espejo.',
    hookNarration:
      'Durante décadas el sonido del espejo definió a las cámaras profesionales. Hoy las mirrorless dominan la industria por tres razones concretas.',
    visualStyle: 'educational-infographic',
    narrativeTone: 'educativo',
    targetDurationSec: 36,
    verifiedFacts: [
      'Una cámara DSLR usa un espejo mecánico y un pentaprisma para llevar luz al visor óptico.',
      'Las cámaras mirrorless eliminan el espejo y proyectan la lectura directa del sensor en un visor electrónico (EVF).',
      'El EVF permite previsualizar exposición y balance de blancos en tiempo real antes de disparar.',
    ],
    explainerHeadline: 'Ver la exposición real antes de disparar',
    explainerNarration:
      'Al quitar el espejo mecánico, la cámara se vuelve más compacta, silenciosa y capaz de enfocar los ojos en casi todo el encuadre.',
    stepsHeadline: '3 cambios que trajo la era Mirrorless',
    stepsNarration:
      'Primero ves en el visor exactamente cómo saldrá la luz. Segundo el enfoque al ojo cubre casi toda la pantalla. Tercero puedes disparar en total silencio.',
    steps: [
      { title: '1. Visor en tiempo real', detail: 'Si subes o bajas exposición, lo ves al instante en el visor.', icon: 'eye' },
      { title: '2. Enfoque en todo el cuadro', detail: 'No dependes solo de puntos centrales para seguir retratos.', icon: 'focus' },
      { title: '3. Disparo silencioso', detail: 'Ideal en ceremonias, teatro y retratos escolares espontáneos.', icon: 'volume' },
    ],
    comparisonHeadline: 'DSLR (Réflex) vs. Mirrorless',
    comparisonNarration:
      'Ambas hacen grandes fotografías; lo importante es entender qué ventaja te aporta cada sistema según tu trabajo.',
    comparison: {
      leftLabel: 'Clásica robusta',
      leftTitle: 'Cámara Réflex (DSLR)',
      leftPoints: ['Gran duración de batería y óptica accesible', 'Visor óptico sin previsualización de luz'],
      rightLabel: 'Estándar actual',
      rightTitle: 'Cámara Mirrorless',
      rightPoints: ['Seguimiento de ojos y video avanzado', 'Previsualización real de exposición y color'],
    },
    ctaHeadline: 'Entiende tu herramienta a fondo',
    ctaNarration:
      'Comparte este dato con un amigo fotógrafo y sigue a FotoAprendizaje para aprender técnica e historia visual.',
    practicalTip:
      'Si hoy tienes una DSLR, no te apresures a cambiarla: domina primero luz, composición y óptica; muchas fotos premiadas siguen naciendo en cámaras réflex.',
    interactionQuestion:
      '¿Eres equipo Réflex clásica o ya diste el salto a Mirrorless?',
    hashtags: [
      '#FotoAprendizaje',
      '#EvolucionFotografica',
      '#MirrorlessVsDSLR',
      '#CulturaFotografica',
      '#CamarasDigitales',
      '#AprenderFotografia',
    ],
    visualPreset: 'aperture',
  },

  // =========================================================================
  // CATEGORÍA E — CONSEJOS Y EDUCACIÓN FOTOGRÁFICA
  // =========================================================================
  {
    id: 'con-composicion-regla-tercios-espacio',
    category: 'consejos',
    slug: 'auto-e1-composicion-mirada-tercios',
    title: 'Composición que atrapa: regla de tercios y aire hacia la mirada',
    hookHeadline: '¿Por qué tus retratos se ven encerrados?',
    hookSubheadline: 'Dos reglas simples de composición que elevan cualquier foto.',
    hookNarration:
      'Muchas fotos técnicamente nítidas pierden fuerza por un detalle mínimo: dejar al sujeto mirando contra el borde del encuadre.',
    visualStyle: 'illustrated-storytelling',
    narrativeTone: 'educativo',
    targetDurationSec: 36,
    verifiedFacts: [
      'La regla de los tercios divide el encuadre en 9 zonas; situar los ojos cerca de las intersecciones superiores crea equilibrio visual.',
      'Dejar espacio libre ("aire") en la dirección hacia donde mira o camina el sujeto aporta narrativa y calma.',
      'Limpiar elementos brillantes o líneas detrás de la cabeza mejora de inmediato la separación sujeto-fondo.',
    ],
    explainerHeadline: 'El espacio vacío también cuenta la historia',
    explainerNarration:
      'Cuando ubicas los ojos en el tercio superior y dejas aire hacia donde mira tu sujeto, la fotografía respira y se siente cinematográfica.',
    stepsHeadline: 'Aplica estas 3 claves hoy',
    stepsNarration:
      'Primero activa la cuadrícula de tercios en tu cámara o celular. Segundo deja espacio libre hacia la mirada. Tercero da un paso lateral para limpiar el fondo.',
    steps: [
      { title: '1. Ojos en tercio superior', detail: 'Evita dejar demasiado techo vacío sobre la cabeza.', icon: 'grid' },
      { title: '2. Aire hacia la mirada', detail: 'Si mira a la derecha, colócalo en el tercio izquierdo.', icon: 'arrow' },
      { title: '3. Revisa las esquinas', detail: 'Un paso a un lado elimina postes y distracciones del fondo.', icon: 'eye' },
    ],
    comparisonHeadline: 'Encuadre apurado vs. Composición Consciente',
    comparisonNarration:
      'No necesitas cambiar de cámara para mejorar tu composición: solo necesitas mover tus pies dos segundos antes de disparar.',
    comparison: {
      leftLabel: 'Sin aire',
      leftTitle: 'Sujeto contra el borde',
      leftPoints: ['Genera tensión visual innecesaria', 'Fondo desordenado compite con el rostro'],
      rightLabel: 'Equilibrado',
      rightTitle: 'Tercios + Espacio Negativo',
      rightPoints: ['Mirada guiada de forma natural hacia el rostro', 'Estética limpia y profesional al instante'],
    },
    ctaHeadline: 'Mejora tu ojo en cada disparo',
    ctaNarration:
      'Activa hoy la cuadrícula de tercios en tu cámara o teléfono y sigue a FotoAprendizaje para más educación visual.',
    practicalTip:
      'Antes de presionar el obturador, recorre mentalmente los 4 bordes del encuadre durante 1 segundo buscando objetos cortados o brillos que distraigan.',
    interactionQuestion:
      '¿Tienes siempre activada la cuadrícula de tercios en tu cámara y en tu celular?',
    hashtags: [
      '#FotoAprendizaje',
      '#ComposicionFotografica',
      '#ReglaDeTercios',
      '#ConsejosDeFotografia',
      '#FotografiaDeRetrato',
      '#AprenderFotografia',
    ],
    visualPreset: 'rule-of-thirds',
  },
  {
    id: 'con-iluminacion-ventana-pocos-recursos',
    category: 'consejos',
    slug: 'auto-e2-luz-ventana-pocos-recursos',
    title: 'Cómo lograr retratos de estudio usando solo una ventana y cero flashes',
    hookHeadline: 'Tu mejor estudio ya está en casa',
    hookSubheadline: 'Retratos con luz de revista usando solo una ventana.',
    hookNarration:
      'No necesitas flashes costosos para lograr retratos con luz suave y emotiva. Una sola ventana bien aprovechada funciona como un softbox gigante.',
    visualStyle: 'cinematic-documentary',
    narrativeTone: 'inspirador',
    targetDurationSec: 36,
    verifiedFacts: [
      'Una ventana con luz indirecta (sin sol directo duro) produce una fuente luminosa grande y suave.',
      'Apagar las luces interiores amarillas del cuarto evita mezcla de temperaturas de color en la piel.',
      'Colocar al sujeto a 45° respecto a la ventana crea iluminación tipo Rembrandt con volumen natural.',
    ],
    explainerHeadline: 'Calidad de luz antes que cantidad de equipo',
    explainerNarration:
      'Mientras más grande y cercana sea la ventana respecto al rostro, más suaves serán las sombras y más favorecedora se verá la piel.',
    stepsHeadline: 'Monta tu set gratuito en 3 pasos',
    stepsNarration:
      'Primero apaga las bombillas del cuarto para tener una sola luz limpia. Segundo ubica a la persona a cuarenta y cinco grados de la ventana. Tercero usa una cartulina blanca como reflector.',
    steps: [
      { title: '1. Apaga luces artificiales', detail: 'Evita pieles amarillas mezcladas con luz azulada del exterior.', icon: 'sun' },
      { title: '2. Ángulo de 45 grados', detail: 'Crea volumen elegante y brillo vivo en los ojos (catchlight).', icon: 'sparkles' },
      { title: '3. Cartulina blanca', detail: 'Un simple pliego blanco rellena suavemente el lado en sombra.', icon: 'layers' },
    ],
    comparisonHeadline: 'Luz cenital dura vs. Luz lateral de ventana',
    comparisonNarration:
      'Aprender a leer la luz natural es la inversión más rentable que puedes hacer cuando comienzas con pocos recursos.',
    comparison: {
      leftLabel: 'Sin dirección',
      leftTitle: 'Bombillo de techo',
      leftPoints: ['Sombras marcadas bajo ojos y nariz', 'Colores apagados y tonos verdosos'],
      rightLabel: 'Gratis y pro',
      rightTitle: 'Ventana lateral a 45°',
      rightPoints: ['Piel suave con transición orgánica de luz', 'Ojos brillantes y ambiente cinematográfico'],
    },
    ctaHeadline: 'Comienza con lo que tienes hoy',
    ctaNarration:
      'Haz esta práctica hoy cerca de una ventana y sigue a FotoAprendizaje para seguir dominando la luz natural.',
    practicalTip:
      'Si el sol entra demasiado fuerte por la ventana, coloca una cortina blanca traslúcida o tela fina: transformarás una luz dura en un difusor profesional.',
    interactionQuestion:
      '¿Prefieres trabajar con luz natural de ventana o con flashes de estudio?',
    hashtags: [
      '#FotoAprendizaje',
      '#LuzNatural',
      '#IluminacionEnRetratos',
      '#FotografiaConPocosRecursos',
      '#TipsDeFotografia',
      '#RetratoNatural',
    ],
    visualPreset: 'golden-hour',
  },
  {
    id: 'con-fotografia-movil-profesional',
    category: 'consejos',
    slug: 'auto-e3-fotografia-movil-pro',
    title: '3 trucos para que las fotos de tu teléfono parezcan de cámara profesional',
    hookHeadline: 'Tu celular puede tomar mejores fotos',
    hookSubheadline: '3 ajustes de 5 segundos que marcan la diferencia real.',
    hookNarration:
      'La cámara que siempre llevas contigo es tu teléfono. Con tres hábitos sencillos tus fotos móviles subirán de nivel hoy mismo.',
    visualStyle: 'modern-motion',
    narrativeTone: 'dinamico',
    targetDurationSec: 36,
    verifiedFacts: [
      'Limpiar el lente del teléfono elimina halos borrosos causados por huellas y grasa en fuentes de luz.',
      'Bloquear enfoque y bajar manualmente la exposición evita cielos quemados y mejora el contraste.',
      'Usar el lente óptico 2x o 3x en lugar de zoom digital evita pérdida de nitidez y distorsión facial.',
    ],
    explainerHeadline: 'El secreto no está en los megapíxeles',
    explainerNarration:
      'La mayoría de las fotos móviles fallan por lente sucio, sobreexposición automática o mal uso del zoom digital.',
    stepsHeadline: 'Hábitos de 5 segundos',
    stepsNarration:
      'Primero limpia el cristal antes de abrir la cámara. Segundo toca el rostro y desliza el sol un poco hacia abajo. Tercero usa el lente 2x para retratos más favorecedores.',
    steps: [
      { title: '1. Limpia el lente siempre', detail: 'Una huella en el vidrio arruina el contraste y crea neblina.', icon: 'sparkles' },
      { title: '2. Baja un toque la luz', detail: 'Protege las altas luces y logra colores mucho más ricos.', icon: 'sun' },
      { title: '3. Evita el zoom digital', detail: 'Usa lentes ópticos nativos (1x, 2x o 3x) o acércate caminando.', icon: 'camera' },
    ],
    comparisonHeadline: 'Disparo rápido vs. Fotografía Móvil Consciente',
    comparisonNarration:
      'Las mismas leyes de luz y composición de una cámara profesional aplican exactamente igual en tu teléfono.',
    comparison: {
      leftLabel: 'Por defecto',
      leftTitle: 'Apuntar y disparar',
      leftPoints: ['Cielos blancos quemados y brillo difuso', 'Rostros deformados con angular muy cerca'],
      rightLabel: 'Con técnica',
      rightTitle: 'Control móvil pro',
      rightPoints: ['Colores profundos y nitidez cristalina', 'Retratos proporcionados listos para compartir'],
    },
    ctaHeadline: 'Practica fotografía todos los días',
    ctaNarration:
      'Prueba estos tres ajustes hoy mismo con tu teléfono y sigue a FotoAprendizaje para mejorar cada semana.',
    practicalTip:
      'Mantén presionado el sujeto en la pantalla 2 segundos para activar el bloqueo AE/AF: así la luz no cambiará de golpe justo antes de disparar.',
    interactionQuestion:
      '¿Qué porcentaje de tus fotos diarias tomas hoy con el teléfono frente a tu cámara principal?',
    hashtags: [
      '#FotoAprendizaje',
      '#FotografiaMovil',
      '#TipsDeFotografia',
      '#FotosConCelular',
      '#AprenderFotografia',
      '#EducacionFotografica',
    ],
    visualPreset: 'rule-of-thirds',
  },
];

export const EDITORIAL_TOPIC_BANK: TopicBankEntry[] = RAW_TOPICS.map((t) =>
  topicBankEntrySchema.parse(t),
);

export function getTopicsByCategory(category: ContentCategory): TopicBankEntry[] {
  return EDITORIAL_TOPIC_BANK.filter((t) => t.category === category);
}

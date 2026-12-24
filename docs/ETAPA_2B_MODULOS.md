# FotoAprendizaje Motion AI — Documentación Técnica de Módulos (Etapa 2-B)

## 1. Visión general de la arquitectura

El proyecto mantiene 100% intactos los módulos de la **Etapa 1** (`Brand Kit`, `FotoAprendizajeDemo`, `verify-env`, `stage1.test.ts`) y extiende el motor en **Etapa 2-B** con un flujo completo de generación de guiones, storyboard visual editable, 5 estilos visuales profesionales, componentes de motion graphics estilo CodeArt, interfaz web para no programadores y exportación MP4 vertical `1080×1920`.

## 2. Catálogo de módulos

| Módulo | Ruta | Responsabilidad |
| :--- | :--- | :--- |
| **Esquema `VideoProjectSpec`** | `src/core/schema/storyboard.schema.ts` | Contrato TypeScript + Zod del proyecto completo (metadatos, brief, `fullScript`, `safeZones`, `styleBible`, `characters`, `assetRegistry`, `audio`, `scenes`, `layers`, `stats`, `animations`, `sfxCues`, formatos futuros `16:9` y `1:1`). |
| **Operaciones de Storyboard** | `src/core/storyboard/operations.ts` | Funciones puras inmutables: `reorderScenes`, `duplicateScene`, `deleteScene`, `updateScene` y `applyVisualStyleToSpec` sin pérdida de datos. |
| **Sincronización de Timeline** | `src/core/timeline/sync-engine.ts` | Cálculo exacto de frames por escena, marcas de tiempo palabra por palabra (`wordTimestamps`), duración dirigida por audio y solapamientos de `@remotion/transitions`. |
| **Caché SHA-256** | `src/core/cache/asset-cache.ts` | Caché local determinista por contenido en `.cache/` para evitar regeneraciones duplicadas. |
| **Generador Local (\$0)** | `src/providers/local/local-script.provider.ts` | Genera título, guion narrativo completo, escenas independientes, textos en pantalla, CTA, descripciones visuales y gráficos animados para duraciones de `15/30/45/60/90s` y los 5 estilos visuales, sin consumir APIs externas. |
| **Adaptadores Google AI (Opcionales)** | `src/providers/google/gemini-script.provider.ts`, `src/providers/google/google-media-stubs.ts` | Adaptador `@google/genai` con *Structured Outputs* y stubs de Imagen/Cloud TTS estrictamente bloqueados por defecto (`MOTION_AI_MODE=local`, `MOTION_AI_ALLOW_PAID_APIS=false`). |
| **5 Plantillas Visuales** | `src/remotion/theme/visual-styles.ts` | Identidad completa (colores, tipografías, motivos geométricos, física spring y transiciones) para: **A.** Modern Motion Graphics (CodeArt), **B.** Documental Cinematográfico, **C.** Infografía Educativa, **D.** Storytelling Ilustrado y **E.** Publicidad Comercial. |
| **Motor de Animación CodeArt** | `src/remotion/components/camera/CameraRig.tsx`, `src/remotion/components/motion/` (`KineticText`, `MotionObject`, `ParallaxLayer`, `AnimatedMask`, `AnimatedPath`, `AnimatedChart`, `MotionSceneEnvelope`) | Primitivas reutilizables de motion graphics: cámara (zoom, paneo horizontal y vertical, Ken Burns, enfoque, micro-shake), paralaje multicapa, máscaras `clip-path`, gráficos estadísticos animados, rutas vectoriales trazadas y animaciones de entrada/salida. |
| **Personajes, Ilustraciones y Subtítulos** | `src/remotion/components/characters/CharacterRig.tsx`, `illustrations/EditorialIllustrations.tsx`, `captions/DynamicCaptions.tsx` | Mentor SVG modular reutilizable por ID con parpadeo, respiración, 5 expresiones y *lip-sync*; ilustraciones vectoriales fotográficas animadas; subtítulos sincronizados con resaltado de palabra activa dentro de *safe zones*. |
| **6 Plantillas de Escena + Composición Maestra** | `src/remotion/components/templates/`, `src/remotion/compositions/StoryboardReel.tsx` | `Hook`, `Explainer` (con `AnimatedChart` + `CharacterRig`), `StepsList` (con `AnimatedPath` conector), `Comparison`, `ImageSpotlight` y `CtaOutro`. |
| **FFmpeg y Servicio de Exportación** | `src/media/ffmpeg.ts`, `src/media/render-service.ts` | Validación `.wav`/`.mp3`, mezcla con *sidechain ducking* y `-14 LUFS`, normalización estricta `H.264 High` + `yuv420p` + `AAC 48 kHz` + `+faststart`, capturas automáticas por escena y verificación `ffprobe`. |
| **Servidor API Local** | `src/server/api-server.ts` | Servidor HTTP ligero (`node:http`, puerto `4177`) para planificar, cargar/guardar `storyboard.json`, subir audio `.wav`/`.mp3` y ejecutar trabajos de exportación MP4 con progreso. |
| **Web Studio UI** | `src/web/App.tsx`, `src/web/styles.css`, `index.html`, `vite.config.ts` | Interfaz web para usuarios no programadores con formulario de brief, selector de 5 estilos, storyboard visual interactivo, editor de escenas, visor de guion/recursos, previsualización en vivo 9:16 con `@remotion/player` y exportación MP4. |

## 3. Comandos principales

```bash
# Iniciar API local + Web Studio (en dos terminales o en paralelo)
pnpm studio:api
pnpm studio:web

# Compilar Web Studio para producción
pnpm build:web

# Planificar y renderizar por CLI ($0)
pnpm motion:plan --topic "Cómo dominar la luz natural en fotografía" --duration 30 --style modern-motion --slug mi-video
pnpm motion:validate projects/mi-video/storyboard.json
pnpm motion:render projects/mi-video/storyboard.json

# Verificaciones
pnpm typecheck
pnpm verify:env
pnpm test
```

## 4. Limitaciones actuales (Modo Local US\$0)

1. **Sin generación de imágenes ni voz IA activa:** En modo local (\$0), los gráficos son vectoriales/locales reutilizables y el audio funciona mediante archivos `.wav`/`.mp3` importados o pista silenciosa AAC. Gemini, Imagen y Google Cloud TTS están preparados en arquitectura pero desactivados hasta autorización expresa.
2. **Rendimiento CPU-only (4 vCPUs):** Un video `1080×1920` de ~35–40 s renderiza en ~4–5 minutos con `concurrency=3`; la previsualización interactiva en Web Studio (`@remotion/player`) es instantánea en el navegador.
3. **Exportación `16:9` y `1:1`:** Preparada a nivel de esquema (`plannedExportFormats`) pero bloqueada intencionalmente en esta etapa para mantener foco 100% en vertical `1080×1920` (9:16).
4. **Control de volumen por escena:** El control de volumen de música y narración aplica a la pista masterizada del proyecto completo; la automatización por fotograma de efectos sonoros sintetizados locales puede ampliarse en la Etapa 3.

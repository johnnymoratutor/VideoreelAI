# FotoAprendizaje Motion AI

Sistema modular de producción audiovisual automatizada para generar videos verticales **9:16 (`1080×1920`)** en formato **MP4** usando **React**, **Remotion**, **TypeScript** y **FFmpeg**, con integración opcional y controlada para el ecosistema **Google AI** (Gemini, Imagen, Veo y Google Cloud TTS).

## Capacidades implementadas (Etapa 1 + Etapa 2A — Modo Local \$0)

- **Identidad editable:** `config/brand-fotoaprendizaje.json` (colores, tipografías, logotipo SVG, zonas seguras 9:16 y física de animación).
- **Storyboard editable (`storyboard.json`):** Contrato Zod (`VideoProjectSpec`) con escenas independientes, `StyleBible` y fichas de personaje (`CharacterSheet`).
- **6 plantillas visuales 9:16:** `hook`, `explainer`, `steps_list`, `comparison`, `image_spotlight` y `cta_outro`.
- **Motor de animación profesional:** `CameraRig`, `CharacterRig` SVG con expresiones y *lip-sync*, `KineticText`, `MotionObject`, ilustraciones editoriales animadas, `DynamicCaptions` sincronizados palabra por palabra y transiciones cinematográficas (`@remotion/transitions`).
- **Audio y FFmpeg:** Soporte de importación `.wav` y `.mp3` con medición vía `ffprobe`, pista silenciosa limpia cuando no existe audio, mezcla con *auto-ducking*, normalización `-14 LUFS`, `H.264 High`, **`yuv420p`** y `+faststart`.
- **Ecosistema Google AI preparado (deshabilitado por defecto):** Adaptador `GeminiScriptProvider` usando `@google/genai` con *Structured Outputs*, `--dry-run`, caché SHA-256 y doble guardia de seguridad (`MOTION_AI_MODE=google` + `MOTION_AI_ALLOW_PAID_APIS=true`).

## Comandos

```bash
# Verificar entorno y guardias de costo $0
pnpm verify:env

# Verificar tipos TypeScript y ejecutar pruebas unitarias
pnpm typecheck
pnpm test

# Etapa 1 (preservada): renderizar demo corto de 6s
pnpm render:demo

# Etapa 2A: planificar storyboard editable local ($0)
pnpm motion:plan --topic "3 claves de luz y composición para fotos profesionales" --slug mi-reel

# Probar prompt de Gemini sin consumir créditos ni red (--dry-run)
pnpm motion:plan --topic "Cómo dominar el triángulo de exposición" --provider gemini --dry-run

# Validar cualquier storyboard.json editable
pnpm motion:validate projects/mi-reel/storyboard.json

# Renderizar storyboard a MP4 1080x1920 (yuv420p + capturas por escena)
pnpm motion:render projects/mi-reel/storyboard.json

# Renderizar demo completo Etapa 2A (>= 30s, 6 plantillas)
pnpm render:stage2-demo

# Abrir Remotion Studio
pnpm studio
```

# FotoAprendizaje Motion AI

Sistema modular de producción audiovisual automatizada para generar videos verticales **9:16 (`1080×1920`)** en formato **MP4** usando **React**, **Remotion**, **TypeScript** y **FFmpeg**, con soporte opcional para el ecosistema **Google AI** (Gemini, Imagen, Veo y Google Cloud TTS).

## Estado actual — Etapa 1

- Entorno verificado con `pnpm`, TypeScript estricto, React 19, Remotion 4 y FFmpeg/FFprobe.
- Identidad visual moderna y 100% editable en `config/brand-fotoaprendizaje.json` (colores, tipografías, logotipo, zonas seguras y estilos de animación).
- Guardia de seguridad para operar en modo **local (\$0)** por defecto sin activar ni consumir APIs de pago.
- Composición de demostración vertical `1080×1920` (9:16, 30 fps) con renderizado automatizado y posprocesado FFmpeg (`+faststart`, `H.264 yuv420p`, `AAC 48kHz`).

## Comandos

```bash
# Verificar herramientas y configuración local ($0)
pnpm verify:env

# Verificar tipos TypeScript
pnpm typecheck

# Ejecutar pruebas automatizadas
pnpm test

# Renderizar el video de demostración 1080x1920 en MP4
pnpm render:demo

# Abrir Remotion Studio (previsualización interactiva)
pnpm studio
```

## Personalización de marca

Edita `config/brand-fotoaprendizaje.json` para modificar:
- `colors`: paleta de fondo, superficies, gradientes y acentos.
- `typography`: familias tipográficas, pesos y escala de tamaños.
- `logo`: modo (`svg`, `image` o `wordmark`), ruta del archivo en `public/`, texto y escala.
- `animation`: preset (`cinematic`, `snappy`, `gentle`, `editorial`), física `spring`, estilo de transición y movimiento de cámara.
- `safeZones`: márgenes seguros para Reels, TikTok y YouTube Shorts.

# FotoAprendizaje AI — Etapa 6: Distribución Automática en YouTube Shorts

Documentación técnica, seguridad OAuth 2.0 y guía de activación controlada en privado/no listado para el módulo de **YouTube Shorts** de FotoAprendizaje AI.

---

## 1. Arquitectura y Aislamiento (Etapas 4 y 5 Intactas)

- **Código fuente:** `src/youtube/` (`schema/`, `metadata/`, `store/`, `api/`, `publisher/`).
- **Rutas HTTP aisladas:** `src/server/youtube-routes.ts` (`/api/youtube/*`).
- **Panel Web Studio:** `src/web/components/youtube/YouTubeDashboard.tsx` (pestaña `YouTube Shorts`).
- **Almacenamiento propio (ignorado por Git):** `data/youtube/` (`config.json`, `queue.json`, `history.json`, `stats.jsonl`, `audit.jsonl`).
- **Reutilización sin re-render:** lee `automation/queue.json`, `automation/history.json` y `projects/*/*.mp4` en modo **solo lectura** para reutilizar el MP4 original validado con `ffprobe`.
- **Tolerancia a fallos independiente:** cualquier error de OAuth, red o cuota en YouTube queda contenido en `data/youtube/` y jamás afecta Instagram (Etapa 4) ni Analítica IG (Etapa 5).

---

## 2. Seguridad, Privacidad y Permisos OAuth 2.0

1. **Scopes mínimos solicitados:**
   - `https://www.googleapis.com/auth/youtube.upload` (subir Shorts vía `videos.insert`)
   - `https://www.googleapis.com/auth/youtube.readonly` (comprobar `processingDetails`, datos del canal y `videos.list` estadísticas)
   - *(Opcional para retención avanzada)* `https://www.googleapis.com/auth/yt-analytics.readonly`
   - **Cero operaciones destructivas:** el módulo no implementa `deleteVideo`.
2. **Candados por defecto:**
   - `adapterMode: "mock"` (US\$0, sin llamadas externas)
   - `defaultPrivacyStatus: "private"`
   - `allowPublicPublishing: false` (bloquea `"public"` en API y UI hasta que el administrador lo habilite tras completar pruebas en privado/no listado)
   - `killSwitch: false` (detención de emergencia exclusiva de YouTube)
3. **Protección anti-duplicados:** clave determinística `ytIdempotencyKey = sha256(projectSlug + mp4Sha256)` verificada en `queue.json` y `history.json`.
4. **Variables de entorno seguras (nunca en código ni frontend):**
   - `YOUTUBE_CLIENT_ID`
   - `YOUTUBE_CLIENT_SECRET`
   - `YOUTUBE_REFRESH_TOKEN`

---

## 3. Cuotas y Costos (Verificados Diciembre 2026)

- **Costo monetario:** **US\$0.00** (YouTube Data API v3 y YouTube Analytics API v2 son gratuitas).
- **Cuota diaria gratuita por proyecto Google Cloud:**
  - **100 subidas/día (`videos.insert`)** en el cubo dedicado *Video Uploads*.
  - **10,000 unidades/día** para lecturas (`videos.list` cuesta **1 unidad** por hasta 50 videos en lote).

---

## 4. Guía de Primera Prueba Real Controlada (Privado / No Listado)

Cuando autorices conectar tu canal real de YouTube:

1. En Google Cloud Console (proyecto personal), habilita **YouTube Data API v3** (y opcionalmente **YouTube Analytics API**).
2. Crea un cliente **OAuth 2.0 (Web o Desktop)** con los scopes `youtube.upload` y `youtube.readonly` y obtén tu `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` y `YOUTUBE_REFRESH_TOKEN` *(nota: en pantalla OAuth en modo `Testing`, el refresh token caduca cada 7 días; pásala a `In production` cuando quieras operación continua sin renovar cada semana)*.
3. Guarda las 3 credenciales mediante tarjetas seguras de entorno (nunca en código ni chat).
4. En la pestaña **`YouTube Shorts`** del Web Studio:
   - Cambia el adaptador a **`YouTube Data API v3`** manteniendo **`allowPublicPublishing` DESACTIVADO**.
   - Prepara 1 video existente en modo **`private`** o **`unlisted`** y pulsa **`Subir a YouTube`**.
   - Verifica el enlace `https://www.youtube.com/shorts/<videoId>`, pulsa **`Verificar procesamiento`** (`succeeded`) y comprueba el Short en YouTube Studio antes de habilitar publicación pública.

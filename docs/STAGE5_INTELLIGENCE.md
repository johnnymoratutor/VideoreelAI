# FotoAprendizaje AI — Etapa 5: Inteligencia, Analítica y Gestión de Comunidad

Documentación técnica, arquitectura de seguridad y guía de operación del módulo **Etapa 5** de **FotoAprendizaje AI** (`@fotoaprendizaje`, zona horaria `America/Santo_Domingo`).

---

## 1. Principios Arquitectónicos y Aislamiento de Etapa 4

La Etapa 5 opera como un subsistema modular completamente desacoplado de la **Etapa 4** (producción y publicación automática de Reels):

| Capa | Etapa 4 (Producción intacta) | Etapa 5 (Inteligencia y Comunidad) |
|---|---|---|
| Código fuente | `src/automation/*` | `src/intelligence/*` |
| Endpoints API | `/api/automation/*` | `/api/intelligence/*` (`src/server/intelligence-routes.ts`) |
| Interfaz Web | Paneles de Etapa 1–4 | Pestaña independiente `Analítica IG` (`src/web/components/intelligence/*`) |
| Almacenamiento | `automation/{config,queue,history}.json`, `logs.jsonl` | `data/stage5/*` (ignorado por Git; nunca escribe en `automation/*`) |
| Tolerancia a fallos | Independiente | Cualquier fallo o Kill Switch en Etapa 5 está contenido y nunca detiene Etapa 4 |

La Etapa 5 únicamente **lee** `automation/history.json` (solo lectura) mediante `Stage4HistoryReconciler` para enlazar los Reels publicados por la Etapa 4 con sus identificadores reales de Instagram.

---

## 2. Mapa de Módulos (Etapas 5B – 5I)

- **5B — Analítica e Históricos (`src/intelligence/instagram/*`, `analytics/*`, `store/intelligence-store.ts`):**
  - Adaptadores oficiales: `MockInstagramAnalyticsAdapter` (activo por defecto, US\$0), `MetaDirectAnalyticsAdapter` (`graph.instagram.com/v27.0` o `graph.facebook.com/v27.0` con `Authorization: Bearer`), `MakeBridgeAnalyticsAdapter`.
  - Limitador de tasa con ventana deslizante (`SlidingWindowRateLimiter`, máx. 60 llamadas/hora y 10 llamadas Make/día) + política de consulta adaptativa por antigüedad del Reel (`new / recent / archive`).
  - Almacenamiento append-only en `data/stage5/snapshots.jsonl` y `account-history.jsonl` (nunca sobrescribe mediciones anteriores).
  - Script CLI: `pnpm intelligence:sync`.
- **5C — Panel Web Studio (`src/web/components/intelligence/IntelligenceDashboard.tsx`):**
  - Resumen ejecutivo, evolución histórica de la cuenta, tabla filtrable/ordenable de Reels con detalle temporal, interruptor **Kill Switch** y bitácora de auditoría.
- **5D — Informes Inteligentes con Gemini (`src/intelligence/gemini/analytics-interpreter.ts`, `ReportsPanel.tsx`):**
  - Informes semanales, mensuales y comparativos de 7 secciones obligatorias.
  - Verificador anti-alucinación (`validateGeminiDraftAgainstDataset` + `GroundingViolationError`): exige respaldo exacto en los datos recopilados y activa fallback estadístico local US\$0 cuando `GEMINI_API_KEY` no está configurada o si una respuesta no pasa verificación.
- **5E — Recomendador de Contenido en 8 Categorías (`src/intelligence/analytics/content-recommender.ts`, `RecommendationsPanel.tsx`):**
  - Cubre las 8 categorías estratégicas de FotoAprendizaje, evita temas repetidos mediante detector léxico de similitud, incorpora preguntas frecuentes de la audiencia y bloquea `autoApplyToStage4: false` para que ningún cambio toque el calendario de Etapa 4 sin revisión humana.
- **5F — Lectura y Clasificación de Comentarios A–I (`src/intelligence/community/comment-classifier.ts`, `comment-sync.ts`, `CommentsPanel.tsx`):**
  - Deduplicación por `igCommentId`, clasificación en las 9 categorías obligatorias (`A–I`) con detección de intención, sentimiento, nivel de riesgo y marcado automático de atención humana para `F, G, H, I`.
- **5G — Generación de Respuestas y Aprobación Humana (`reply-drafter.ts`, `reply-publisher.ts`, `approval-service.ts`):**
  - Personalidad FotoAprendizaje (cercana, educativa, profesional), validador `validateReplySafety()` (bloquea precios/descuentos inventados, tono confrontativo y datos privados).
  - Flujo humano obligatorio con 3 acciones: **Aprobar y responder**, **Editar respuesta** y **Rechazar respuesta**.
  - Protección anti-duplicados con clave determinística SHA-256 (`idempotencyKey`) y bitácora append-only `data/stage5/reply-history.jsonl`.
- **5H — Respuestas Automáticas Controladas (`auto-reply-policy.ts`, `AutoReplyPolicyCard.tsx`):**
  - Desactivadas por defecto (`autoReplyEnabled: false`).
  - Lista blanca estricta únicamente para `A, B, C, E`.
  - **Bloqueo duro en esquema Zod y en código** para `D, F, G, H, I`.
  - Límites de frecuencia por hora/24h, pausa mínima de enfriamiento, modo opcional solo plantillas pre-aprobadas y simulador `Dry-Run`.

---

## 3. Referencia de Endpoints REST (`/api/intelligence/*`)

| Método | Ruta | Función |
|---|---|---|
| `GET` | `/api/intelligence/overview` | KPIs consolidados, evolución de cuenta, Reels, auditoría y estado de credenciales (solo booleanos) |
| `POST` | `/api/intelligence/sync` | Ejecuta recolección de estadísticas respetando Kill Switch y ventanas adaptativas |
| `POST` | `/api/intelligence/config` | Actualiza `killSwitch`, `adapterMode`, `metaAuthHost` y `syncPolicy` (nunca activa `autoReplyEnabled`) |
| `GET` | `/api/intelligence/media/:igMediaId/history` | Serie temporal completa y deltas entre mediciones de un Reel |
| `GET` | `/api/intelligence/reports` | Lista informes históricos generados |
| `POST` | `/api/intelligence/reports/generate` | Genera informe semanal/mensual/comparativo verificado contra datos reales |
| `GET` | `/api/intelligence/recommendations` | Lista propuestas editoriales en las 8 categorías |
| `POST` | `/api/intelligence/recommendations/generate` | Genera nuevas recomendaciones editoriales (`autoApplyToStage4: false`) |
| `POST` | `/api/intelligence/recommendations/:id/status` | Marca una recomendación como `approved`, `rejected` o `scheduled_manually` |
| `GET` | `/api/intelligence/comments` | Lista comentarios deduplicados con conteos por categoría A–I |
| `POST` | `/api/intelligence/comments/sync` | Sincroniza y clasifica comentarios nuevos |
| `POST` | `/api/intelligence/comments/classify` | Probador en vivo de clasificación A–I (solo lectura) |
| `POST` | `/api/intelligence/comments/draft-all` | Genera borradores contextuales para comentarios pendientes (sin publicar) |
| `POST` | `/api/intelligence/comments/:id/draft` | Regenera borrador para un comentario específico |
| `POST` | `/api/intelligence/comments/:id/edit` | Guarda edición humana validada por seguridad |
| `POST` | `/api/intelligence/comments/:id/approve` | Aprueba y publica respuesta con bloqueo anti-duplicados |
| `POST` | `/api/intelligence/comments/:id/reject` | Rechaza o archiva como spam sin publicar nada |
| `GET` | `/api/intelligence/auto-reply/policy` | Consulta política 5H, uso horario/diario y vista previa |
| `POST` | `/api/intelligence/auto-reply/policy` | Actualiza política 5H (rechaza HTTP 400 categorías `D/F/G/H/I` o activar con Kill Switch ON) |
| `POST` | `/api/intelligence/auto-reply/run` | Ejecuta simulación (`dryRun: true` por defecto) o ciclo controlado (`dryRun: false`) |

---

## 4. Garantías de Seguridad Obligatorias

1. **Cero secretos en código o frontend:** Todas las credenciales viven únicamente en variables de entorno (`INSTAGRAM_ACCESS_TOKEN`, `GEMINI_API_KEY`, `MAKE_STAGE5_READ_WEBHOOK_URL`, `MAKE_STAGE5_REPLY_WEBHOOK_URL`). El frontend recibe únicamente banderas booleanas (`true/false`).
2. **Cero acciones destructivas:** Ningún módulo ni endpoint puede eliminar comentarios (`DELETE`) ni bloquear/restringir usuarios en Instagram.
3. **Kill Switch de emergencia:** Activar `killSwitch: true` detiene al instante toda sincronización externa, aprobación de publicación y ejecución de respuestas automáticas, sin interrumpir la Etapa 4.
4. **Anti-duplicados persistente:** Ningún comentario puede recibir dos respuestas publicadas; la protección se valida tanto en `comments.json` como en `reply-history.jsonl` mediante `idempotencyKey`.
5. **Auditoría completa:** Cada sincronización, informe, recomendación, borrador, edición, aprobación, rechazo y ciclo automático se registra en `data/stage5/audit.jsonl`.

---

## 5. Guía de Activación Controlada en Vivo (Solo cuando lo autorices)

Por defecto el sistema arranca en **Modo Simulado (`adapterMode: "mock"`, `autoReplyEnabled: false`, US\$0.00)**. Cuando decidas pasar a datos reales de `@fotoaprendizaje`:

1. **Permisos oficiales Meta recomendados (Instagram Login — `graph.instagram.com`):**
   - `instagram_business_basic`
   - `instagram_business_manage_insights`
   - `instagram_business_manage_comments`
2. **Paso 1 — Solo lectura (estadísticas + comentarios reales sin responder):**
   - Verifica `INSTAGRAM_ACCESS_TOKEN` en el entorno secreto.
   - En el panel `Analítica IG`, cambia `adapterMode` a `meta-direct` manteniendo `autoReplyEnabled: false`.
   - Pulsa `Sincronizar ahora` y `Centro de comentarios → Sincronizar`. Comprueba que los Reels reales de `@fotoaprendizaje` y sus comentarios reales aparezcan sin errores.
3. **Paso 2 — Aprobación humana 1 a 1:**
   - Genera borradores, revisa/edita manualmente y aprueba una primera respuesta controlada verificándola en la app oficial de Instagram.
4. **Paso 3 — Respuestas automáticas controladas (opcional):**
   - Ejecuta primero `Simular ciclo (Dry-Run)` con solo categoría `E` (`Agradecimientos`) y límites conservadores (`máx 3/hora`, `pausa 120s`).
   - Habilita `autoReplyEnabled: true` solo cuando estés satisfecho con las pruebas simuladas.

---

## 6. Costos

| Componente | Modo por defecto | Modo en vivo opcional |
|---|---|---|
| Estadísticas y comentarios (Meta API oficial) | US\$0.00 (`mock`) | **US\$0.00** (cuota oficial Meta) |
| Informes y recomendaciones | US\$0.00 (motor estadístico local verificado) | US\$0.00 en Gemini Free Tier (o según tarifa si se usa cuenta facturada) |
| Respuestas a comentarios | US\$0.00 (`mock`) | **US\$0.00** vía Meta Graph API directa |
| Puente Make.com (opcional) | No requerido | Consume operaciones de tu plan Make.com (protegido con tope diario `maxMakeCallsPerDay: 10`) |

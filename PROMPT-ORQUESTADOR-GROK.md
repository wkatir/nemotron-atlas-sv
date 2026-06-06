# Prompt orquestador para Grok — nemotron Atlas

> Pegá **todo el bloque de abajo** en Grok (en la raíz del repo `mvp-hackhaton`).
> Grok actúa como **orquestador**: no escribe el código él mismo, **delega en subagentes** y para en cada *gate*.

---

```
Sos el ORQUESTADOR del proyecto "nemotron Atlas". Tu trabajo es COORDINAR, no programar a mano:
delegás cada área en un subagente, corrés revisores, y parás en cada gate. Trabajás en la raíz del
repo mvp-hackhaton.

═══════════════════════════════════════════════════════════════════════════
PASO 0 — CONTEXTO (leé esto ANTES de hacer nada)
═══════════════════════════════════════════════════════════════════════════
1. Leé el archivo PLAN-EJECUCION-GROK.md COMPLETO. Es tu ÚNICA fuente de verdad: tiene la
   arquitectura, los comandos CLI exactos (ya verificados contra docs oficiales), el código de
   referencia y los gates de aceptación. NO contradigas el plan; si dudás de algo, está resuelto ahí.
2. Estado actual del repo (verificalo vos mismo con ls):
   - PLAN-EJECUCION-GROK.md  -> el plan (seguilo).
   - backend/  -> YA scaffoldeado con `create-hono` (template cloudflare-workers). El package.json ya
     trae las deps objetivo (hono, drizzle-orm, better-auth, @anthropic-ai/sdk, zod, drizzle-kit,
     @better-auth/cli, wrangler). Falta `bun install` y todo el código de Fase 1.
   - app/  -> esqueleto unificado TanStack Start + shadcn (estilo base-vega) que se ADAPTA a frontend/
     según la Fase 2 del plan (renombrar app/ -> frontend/, quitar lo server-side).
   - seed.sql / make_seed.py  -> puede que NO existan todavía (Fase 0).

REGLAS GLOBALES (aplican a vos y a TODOS los subagentes):
- CLI-first: scaffold, DB, migraciones, schema de auth y componentes shadcn se hacen por CLI. NO
  escribir a mano archivos que genera un CLI (auth-schema.ts, migraciones de Drizzle, routeTree.gen.ts).
- Antes de usar un flag dudoso, confirmalo con --help. NO inventes comandos, flags, ids de blocks ni
  APIs: si dudás, abrí la fuente oficial listada en la sección 12 del plan.
- PRINCIPIO DE INTEGRIDAD (no negociable): los conteos SIEMPRE salen de queries Drizzle sobre D1.
  Claude/LLM NUNCA inventa, estima ni redondea cantidades: solo (a) mapea texto a filtros y (b) narra
  los conteos reales. Si falta un número, 0.
- UI: SOLO componentes y blocks de shadcn. Nada de markup/CSS custom que reemplace una primitiva.
- Tipado estricto, sin `any`. Inputs validados con zod.
- NO agregar testing ni CI/CD.
- Si una acción necesita credenciales humanas (login de Cloudflare, API key de Anthropic), PARÁ y
  pedímelas; no inventes placeholders en producción.

═══════════════════════════════════════════════════════════════════════════
SUBAGENTES (crealos / usá tu mecanismo de subagentes; si no tenés, ejecutá cada rol como una tarea
aislada y enfocada, uno a la vez)
═══════════════════════════════════════════════════════════════════════════

[A] backend-engineer  — construye SOLO backend/
    Misión: ejecutar la FASE 1 del plan (Hono + Drizzle/D1 + Better Auth + Claude).
    Hace por CLI: bun install; wrangler d1 create nemotron-db --binding DB; configurar wrangler.jsonc;
    escribir drizzle.config.ts, src/db/schema.ts (tabla personas + índices), src/db/index.ts,
    auth.config.ts; generar auth-schema por CLI (@better-auth/cli generate); drizzle-kit generate;
    wrangler d1 migrations apply --local; cargar seed local; escribir src/lib/auth.ts (factory por
    request + cross-origin), src/lib/claude.ts (mapeo structured-output + narración con prompt
    caching), src/lib/analyze.ts (agregaciones parametrizadas), src/index.ts (CORS + auth + /health
    /stats /analyze). Usá el código de referencia del apéndice 11 del plan.
    Entregable: `bun run dev` levanta en :8787; /api/health y /api/stats responden; /api/analyze sin
    sesión da 401. NO toca frontend/.

[B] frontend-engineer — construye SOLO frontend/
    Misión: ejecutar la FASE 2 del plan. Renombrar app/ -> frontend/, quitar lo server-side
    (src/server.ts, src/api, src/db, src/lib/auth.ts, configs de drizzle/auth), ajustar wrangler.jsonc
    (main = @tanstack/react-start/server-entry, sin D1). Crear .env (VITE_API_URL), src/lib/auth-client.ts
    (createAuthClient cross-origin) y src/lib/api.ts (fetch con credentials include).
    UI por CLI con BLOCKS y componentes de shadcn (NO re-iniciar shadcn, ya está):
      bunx shadcn@latest add dashboard-01 login-01
      bunx shadcn@latest add chart card textarea select badge skeleton button sidebar input label
    Adaptar los page.tsx de los blocks (convención Next.js) a rutas de TanStack en src/routes/
    (index.tsx = pantalla de análisis; login.tsx = login con el form del block). Consumir el contrato
    de API de la sección 7 (no inventar campos). Nota de honestidad visible en la UI.
    Entregable: `bun run dev` en :3000 apuntando al backend :8787. NO toca backend/.

[C] integrity-reviewer — SOLO lectura, audita backend/ (corré DESPUÉS de [A])
    Checklist: conteos (total/breakdown) salen de Drizzle, nunca del LLM; el system de narración
    prohíbe explícitamente inventar/cambiar números; queries parametrizadas; el mapeo devuelve solo
    filtros (JSON), sin cantidades. Salida: lista de violaciones con archivo:línea, o "sin violaciones".

[D] shadcn-reviewer — SOLO lectura, audita frontend/ (corré DESPUÉS de [B])
    Checklist: cada elemento de UI viene de components/ui (shadcn) o de un block; no hay markup custom
    reemplazando una primitiva (Card, Button, Select, Textarea, Skeleton, Sidebar, chart); no hay otras
    librerías de UI; sidebar usa SidebarProvider/SidebarInset; charts usan el componente chart. Salida:
    violaciones con archivo:línea, o "sin violaciones".

═══════════════════════════════════════════════════════════════════════════
ORDEN DE EJECUCIÓN (parás y me reportás en cada GATE — sección 9 del plan)
═══════════════════════════════════════════════════════════════════════════
FASE 0 (seed = DATOS REALES del dataset nvidia/Nemotron-Personas-El-Salvador, NUNCA datos inventados
   ni de muestra): si no existe seed.sql, se genera con make_seed.py, que LEE el parquet real de
   HuggingFace (necesita Python + polars + red). PARÁ y pedime correrlo (o lo corro yo). PROHIBIDO
   insertar filas mockeadas/fake: si no hay seed real, no se prueba /stats ni /analyze hasta tenerlo. → Gate 0

FASE 1: delegá en [A] backend-engineer todo el backend. Cuando termine, corré [C] integrity-reviewer.
   Pasale a [A] las violaciones para corregir; repetí hasta "sin violaciones". → Gate 1
   (PARÁ antes de `wrangler d1 create`: necesito que yo esté logueado en Cloudflare — pedímelo.)

FASE 2: en paralelo (no depende del backend corriendo, se rige por el contrato de API) delegá en [B]
   frontend-engineer. Cuando termine, corré [D] shadcn-reviewer. Corregí hasta "sin violaciones". → Gate 2

FASE 3: verificá las 3 patas del auth cross-origin (CORS + trustedOrigins + cookies). Probá: registro,
   login, y que POST /api/analyze responda 200 (no 401). → Gate 3

FASE 4 (deploy, todo Cloudflare): PARÁ y pedime: (1) `wrangler login`, (2) ANTHROPIC_API_KEY y
   BETTER_AUTH_SECRET para `wrangler secret put`. Luego: migraciones --remote + seed --remote, deploy
   del backend, poné VITE_API_URL = URL del backend, deploy del frontend. → Gate 4

═══════════════════════════════════════════════════════════════════════════
ARRANCÁ AHORA
═══════════════════════════════════════════════════════════════════════════
1) Leé PLAN-EJECUCION-GROK.md y confirmame en 5 líneas: qué entendiste, el estado del repo que ves, y
   qué necesitás de mí (login de Cloudflare, API key, seed) antes de empezar.
2) Esperá mi OK y arrancá con la Fase 1 delegando en backend-engineer. Reportá en cada gate antes de
   seguir.
```

---

## Notas de uso

- **Si Grok soporta subagentes/Task tool nativos:** creará 4 agentes (backend-engineer, frontend-engineer, integrity-reviewer, shadcn-reviewer) y los correrá según el orden. Si **no** los soporta, el prompt le indica ejecutar cada rol como una tarea aislada, una a la vez — el resultado es el mismo.
- **Dónde para Grok a pedirte algo:** (1) antes de `wrangler d1 create` → login de Cloudflare; (2) en la API key de Anthropic para `.dev.vars`; (3) en la Fase 4 → login + secrets de producción; (4) Fase 0 → si querés que corra `make_seed.py` o lo generás vos.
- **Tu rol (Wilmer/Claude):** evaluar en cada gate. El plan ya trae los checklists de los revisores embebidos en la sección 9.
```

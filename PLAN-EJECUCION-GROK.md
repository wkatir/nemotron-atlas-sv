# nemotron Atlas — Plan de ejecución para Grok

> **Documento de handoff.** Lo escribió Claude (orquestador) para que **Grok** lo ejecute paso a paso.
> Verificado contra documentación oficial el **2026-06-06** mediante 6 agentes en paralelo.
> Arquitectura elegida por Wilmer: **dos repos** — `backend/` (Hono via CLI) + `frontend/` (TanStack Start).
> `app/` (scaffold unificado ya existente) se **reutiliza/adapta** como `frontend/`.

---

## 0. Cómo usar este documento (roles)

- **Claude = orquestador.** No escribe el código de cada fase. Define el plan (este MD), revisa los *gates* y manda a corregir.
- **Grok = ejecutor.** Lee este MD de arriba hacia abajo y ejecuta fase por fase. **No avanza de fase sin pasar el gate** (sección 14).
- **Wilmer = dueño del repo.** Aprueba gates, provee secrets (API key de Anthropic), y decide si se sube a producción.

**Regla de oro del documento:** todo comando aquí ya fue verificado. Si un comando falla, **leé el error y consultá la fuente oficial citada** (sección 17). **No improvises workarounds inventados.**

---

## 1. Qué vas a construir

**nemotron Atlas:** una API + UI que permite a cualquier emprendedor/ONG **dimensionar y perfilar su mercado en El Salvador** en lenguaje natural, cruzando la descripción contra el dataset `nvidia/Nemotron-Personas-El-Salvador` (148k personas, demografía anclada al Censo 2024).

El usuario describe a quién quiere llegar → el sistema responde: **cuántas personas** con ese perfil existen, **en qué departamentos/municipios**, qué **edad/educación/ocupación** predomina, y muestra **personas representativas** con sus textos.

> **Framing honesto (no negociable):** es **dimensionamiento y perfilado**, **no** predicción de demanda. La demografía es censal real; los gustos/intereses son sintéticos. Sirve para estimar tamaño y perfil de audiencia, no para afirmar que un producto se venderá.

### 1.1 PRINCIPIO DE INTEGRIDAD (crítico, no negociable)

> **Los números salen de SQL (Drizzle sobre D1). El lenguaje sale de Claude. Claude NUNCA inventa cantidades.**

Flujo de cada análisis:
1. **Claude (mapeo, Haiku):** texto libre del usuario → filtros estructurados (JSON puro). **No devuelve cantidades.**
2. **Backend (Drizzle sobre D1):** agregaciones reales → conteos verdaderos (total, por departamento, por banda de edad, por educación) + N personas de muestra.
3. **Claude (narración, Sonnet):** recibe esos conteos REALES + muestras y los redacta en español salvadoreño simple. **Prohibido inventar, estimar o redondear.** Si falta un número, devolvé 0.

**Columnas ancladas en censo (para conteos):** `sex`, `age`, `education_level`, `occupation` (119 valores), `area`, `municipality` (44), `department` (14).
**Columnas de texto (solo color cualitativo, NUNCA evidencia cuantitativa):** `hobbies`, `career_goals`, `persona`.

---

## 2. Arquitectura objetivo (dos repos)

```
mvp-hackhaton/
├── backend/                 # NUEVO — bun create hono (template cloudflare-workers)
│   ├── src/
│   │   ├── index.ts         # Hono app: CORS + auth + /health /stats /analyze
│   │   ├── db/
│   │   │   ├── index.ts     # getDb(env) -> drizzle(env.DB, { schema })
│   │   │   ├── schema.ts    # personas + tablas de Better Auth
│   │   │   └── auth-schema.ts  # GENERADO por el CLI de Better Auth (no editar a mano)
│   │   └── lib/
│   │       ├── auth.ts      # createAuth(env) — factory POR REQUEST
│   │       ├── claude.ts    # mapeo (structured output) + narración (prompt caching)
│   │       └── analyze.ts   # WHERE dinámico + agregaciones Drizzle
│   ├── drizzle/             # SQL de migraciones (drizzle-kit generate) = migrations_dir
│   ├── drizzle.config.ts
│   ├── wrangler.jsonc       # binding D1 "DB", migrations_dir "drizzle"
│   ├── auth.config.ts       # config dummy SOLO para el CLI de Better Auth
│   ├── .dev.vars            # secrets locales (en .gitignore)
│   └── package.json
│
├── frontend/                # ADAPTADO desde app/ — TanStack Start + shadcn
│   ├── src/
│   │   ├── routes/          # __root.tsx, index.tsx (análisis), login.tsx, dashboard.tsx
│   │   ├── components/      # ui/ (shadcn) + app-sidebar, login-form, etc. (de los blocks)
│   │   ├── lib/
│   │   │   ├── auth-client.ts  # createAuthClient({ baseURL: VITE_API_URL })
│   │   │   └── api.ts          # fetch helpers (credentials: "include")
│   │   ├── router.tsx
│   │   └── styles.css
│   ├── components.json      # shadcn (ya existe, estilo base-vega)
│   ├── vite.config.ts       # cloudflare() -> tanstackStart() -> viteReact()
│   ├── wrangler.jsonc       # main: @tanstack/react-start/server-entry (SIN D1)
│   └── package.json
│
├── seed.sql                 # INSERTs a personas (lo genera make_seed.py, ver Fase 0)
├── make_seed.py             # genera seed.sql desde el parquet de HuggingFace
└── PLAN-EJECUCION-GROK.md   # este documento
```

- **2 Workers** (backend + frontend), **2 deploys**, comunicación cross-origin con **CORS + credenciales**.
- El backend es dueño de Drizzle + D1 + Better Auth + Claude. El frontend es **solo UI** + auth client.

---

## 3. Reglas de ejecución (leelas antes de cada fase)

1. **CLI-first.** Scaffold, crear DB, generar/aplicar migraciones, generar el schema de auth, agregar componentes/blocks de shadcn: **todo por CLI**. **No escribas a mano un archivo que un CLI genera** (`routeTree.gen.ts`, migraciones de Drizzle, `auth-schema.ts`, config base del scaffold).
2. **Confirmá flags con `--help`** antes de usarlos si dudás (`bunx wrangler d1 --help`, `bunx drizzle-kit --help`, `bunx @better-auth/cli --help`, `bunx shadcn@latest add --help`).
3. **No inventes** comandos, flags, ids de blocks ni APIs. Ante la duda, **abrí la fuente oficial** (sección 17). Las docs de Cloudflare tienen versión markdown: agregá `index.md` a la URL para gastar menos contexto.
4. **Archivos de lógica de app SÍ los escribís vos** (`schema.ts` con `personas`, `index.ts` de Hono, `auth.ts`, `analyze.ts`, `claude.ts`, rutas de TanStack). Este MD te da implementaciones de referencia: adaptalas, no las copies a ciegas.
5. **Tipado estricto, sin `any`.** Validá inputs del usuario con **zod**.
6. **UI: SOLO componentes y blocks de shadcn.** Nada de markup/CSS custom que reemplace una primitiva (Card, Button, Select, Textarea, Skeleton, Sidebar, el componente `chart`).
7. **No agregues testing ni CI/CD.** Si el scaffold trae `vitest`, dejalo pero no construyas pipelines ni suites.
8. **Secrets nunca al repo.** `.dev.vars`, `.env*` en `.gitignore`. Producción con `wrangler secret put`.
9. **Respetá el principio de integridad (1.1)** en cada decisión del backend.

---

## 4. Pre-requisitos (verificá antes de empezar)

| Herramienta | Para qué | Cómo verificar |
|---|---|---|
| **Bun** (1.0+) | runtime + package manager | `bun --version` |
| **Node** (20+) | fallback de algunas CLIs | `node --version` |
| **Wrangler** (4.x) | Cloudflare Workers + D1 | `bunx wrangler --version` |
| **Cuenta Cloudflare** + login | crear D1, deploy | `bunx wrangler login` |
| **Python 3** + `polars` | generar `seed.sql` (una vez) | `python -c "import polars"` |
| **API key de Anthropic** | mapeo + narración | la provee Wilmer (no la pidas en chat) |

> Si falta Wrangler login o la API key, **pará y avisá**. No sigas con placeholders en producción.

---

## 5. Versiones confirmadas (ground truth)

Extraídas del `app/package.json` real (scaffold que funciona) + verificación oficial. Fijá estas versiones; TanStack Start está en **RC, no GA** — no asumas "estable".

| Paquete | Versión | Nota |
|---|---|---|
| `hono` | ^4.12.23 | backend |
| `drizzle-orm` | ^0.45.2 | `drizzle-orm/d1` en runtime |
| `drizzle-kit` | ^0.31.10 | devDep; subcomando `generate` (NO `generate:sqlite`) |
| `better-auth` | ^1.6.14 | adaptador en `better-auth/adapters/drizzle` (ver 10.4) |
| `@better-auth/cli` | ^1.4.21 | `generate --output ...` (sigue publicado, no deprecado) |
| `wrangler` | ^4.98.0 | `wrangler.jsonc` recomendado para proyectos nuevos |
| `@anthropic-ai/sdk` | latest | `new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })` |
| `@tanstack/react-start` | latest (RC) | frontend |
| `@cloudflare/vite-plugin` | ^1.40.0 | plugin `cloudflare()` |
| `shadcn` (CLI) | ^4.10.0 | template TanStack = `start`; estilo actual `base-vega` |
| `react` / `react-dom` | ^19 | |
| `vite` | ^8 | |
| `zod` | agregar | validación de inputs |

**Modelos de Claude vigentes (2026-06-06):**
- Mapeo (barato): **`claude-haiku-4-5`** (alias) o `claude-haiku-4-5-20251001` (pineado). 200k ctx.
- Narración: **`claude-sonnet-4-6`**. 1M ctx.
- ⚠️ Los ids 4.6+ son **dateless pero pineados**: `claude-sonnet-4-6-20251114` daría 404. El único con fecha es Haiku.

---

## 6. Estado actual del repo (qué se reutiliza)

Ya existe `app/` con un esqueleto **unificado funcional** (TanStack Start + Hono montado + D1 + Drizzle + Better Auth, con demo de `todos`). Para los **dos repos** lo separamos así:

| Archivo en `app/` | Destino | Acción |
|---|---|---|
| `src/lib/auth.ts` (`createAuth(env)` factory) | **backend** | Mover/replicar. Quitar `tanstackStartCookies()` (eso es para same-origin). Agregar `trustedOrigins` + cookies cross-site (ver Fase 3). |
| `src/db/index.ts` (`getDb(env)`) | **backend** | Mover tal cual (`drizzle(env.DB, { schema })`). |
| `src/db/schema.ts` (auth tables + `todos`) | **backend** | Mover; **reemplazar `todos` por `personas`**; regenerar tablas de auth con el CLI. |
| `src/api/index.ts` (Hono `/api/*`) | **backend** | Usar de plantilla; reemplazar `todos` CRUD por `/stats` y `/analyze`. |
| `src/server.ts` (worker entry que mezcla Hono + Start) | **se elimina del frontend** | El frontend ya no monta `/api`; usa el server-entry default. |
| `auth.config.ts`, `drizzle.config.ts`, `.dev.vars` | **backend** | Mover/adaptar. |
| `src/routes/*`, `src/components/ui/*`, `src/router.tsx`, `src/styles.css`, `src/lib/auth-client.ts` | **frontend** | Conservar. `auth-client.ts` ahora apunta cross-origin al backend. |
| `components.json`, `vite.config.ts` (frontend) | **frontend** | Conservar; `vite.config` mantiene el orden `cloudflare()→tanstackStart()→viteReact()`. |

> **Cómo separar en la práctica:** lo más limpio para el hackathon es **scaffoldear `backend/` nuevo** (Fase 1) y **renombrar `app/` → `frontend/`** quitándole lo server-side (Fase 2). No intentes editar `app/` en su sitio mientras montás el backend: primero backend nuevo, después adaptás.

---

## 7. Contrato de API (fuente de verdad — frontend y backend se rigen por esto)

```
GET  /api/health   -> { ok: true, ts: number }

GET  /api/stats    -> {                              # PÚBLICO (para section-cards)
        total: number,
        byDepartment: { key: string, count: number }[],
        byArea:       { key: string, count: number }[],
        byEducation:  { key: string, count: number }[]
     }

POST /api/analyze  (PROTEGIDO: requiere sesión Better Auth; 401 si no hay)
     body: { idea: string, department?: string, area?: "urbano" | "rural" | null }
     -> {
        total: number,
        breakdown: {
          byDepartment: { key: string, count: number }[],
          byAgeBand:    { key: "18-25"|"26-35"|"36-50"|"51+", count: number }[],
          byEducation:  { key: string, count: number }[]
        },
        samples: { occupation: string, age: number, municipality: string,
                   persona: string, career_goals: string }[],   # 4 personas
        summary: string                                          # narración (máx ~150 palabras)
     }

# Auth (Better Auth): rutas bajo /api/auth/*  (signUp/email, signIn/email, signOut, getSession)
```

> El frontend **no inventa campos**. Si necesitás un campo nuevo, primero se agrega aquí y al backend.

---

## 8. Correcciones verificadas (qué cambió vs la guía original)

Estas son las diferencias entre la guía `nemotron-mvp-claude-code.md` y lo que confirmó la verificación oficial. **Aplicá las correcciones.**

| # | Tema | Corrección verificada |
|---|---|---|
| C1 | **Scaffold Hono** | `bun create hono@latest <dir>` es **interactivo**: elegí el template **`cloudflare-workers`** en el prompt. El flag `--template cloudflare-workers` no está documentado con certeza (confianza baja) — usá el prompt. |
| C2 | **Binding D1** | `wrangler d1 create <n>` por defecto nombra el binding en snake_case del nombre, **no `DB`**. Pasá `--binding DB` o editá `wrangler.jsonc` a mano. El `database_id` **no se autocompleta** salvo `--update-config`/`-y`. |
| C3 | **drizzle-kit** | El subcomando es **`generate`** (NO `generate:sqlite`; los sufijos de dialecto se eliminaron). El dialecto se infiere de `dialect: "sqlite"` en `drizzle.config.ts`. |
| C4 | **Migraciones D1** | Flujo: `drizzle-kit generate` (escribe SQL en `out`) → `migrations_dir` en `wrangler.jsonc` apunta a ese `out` → `wrangler d1 migrations apply <db> --local/--remote`. **No mezclar** con `drizzle-kit migrate`/`push` (usan otro tracking). |
| C5 | **Adaptador Drizzle de Better Auth** | El scaffold real (`better-auth@1.6.14`) usa `import { drizzleAdapter } from "better-auth/adapters/drizzle"` y **funciona**. La doc actual también menciona el paquete separado `@better-auth/drizzle-adapter`. **Usá el que exponga tu versión instalada** — por defecto, el subpath (ver 11.1). |
| C6 | **Cross-origin auth** | En **dos repos** el frontend y el backend están en orígenes distintos. Necesitás **3 cosas a la vez**: `cors({ credentials: true, origin: <frontend> })` en Hono, `trustedOrigins: [<frontend>]` en Better Auth (CSRF), y cookies `SameSite` correctas (Fase 3). La guía original (un repo) no cubría esto. |
| C7 | **Salida JSON de Claude** | **NO uses prefilling** (turno assistant) para forzar JSON: da **400** en Opus/Sonnet 4.6+. Usá **structured outputs** (`output_config.format` / `client.messages.parse()` con `zodOutputFormat`) o tool use. Ver 10.6. |
| C8 | **Prompt caching** | El mínimo cacheable de **Haiku 4.5 es 4096 tokens**; el system prompt corto del mapeo **no cacheará** (silencioso). En Sonnet 4.6 el mínimo es 1024, así que el system de narración **sí** cachea. `system` debe ser **array de bloques** con `cache_control: { type: "ephemeral" }` en el último bloque estable. |
| C9 | **Orden plugins Vite** | Con Cloudflare: **`cloudflare()` primero**, luego `tanstackStart()`, luego `viteReact()`. `viteReact()` **siempre** después de `tanstackStart()`. (El `app/vite.config.ts` ya está bien.) |
| C10 | **shadcn template** | El id del template TanStack Start es **`start`** (`shadcn init -t start`), NO `tanstack-start`. `--preset` y `--base` existen. En el frontend **no re-inicies** shadcn (ya está); solo `shadcn add`. |
| C11 | **Blocks Next.js** | `dashboard-01` y `login-01` traen `app/.../page.tsx` (convención Next). En TanStack hay que **mover el JSX a `src/routes/`**; los `components/ui/*` sí se reutilizan tal cual. |
| C12 | **Modelos** | Mapeo: `claude-haiku-4-5`. Narración: `claude-sonnet-4-6`. No agregar sufijo de fecha a los 4.6+. |

---

## FASE 0 — Preparación de datos (seed.sql)

> Se corre **una vez**, fuera de Grok-código (Python local). Si `seed.sql` ya existe en la raíz, saltá a la Fase 1.

> **El "seed" NO es data mockeada.** Es el **dataset real** `nvidia/Nemotron-Personas-El-Salvador`
> (demografía del Censo 2024) cargado dentro de D1 vía `INSERT`s. `make_seed.py` lee el parquet real
> de HuggingFace; el `.head(8000)` solo toma las primeras 8.000 filas **reales** (quitalo para las 148k).
> **PROHIBIDO** inventar/mockear filas: todos los conteos deben salir de datos reales o el proyecto pierde sentido.

### 0.1 `make_seed.py` (raíz del repo)

```python
import polars as pl

COLS = ["uuid","sex","age","education_level","occupation","area",
        "municipality","department",
        "hobbies_and_interests_list","career_goals_and_ambitions","persona"]

df = (pl.read_parquet("hf://datasets/nvidia/Nemotron-Personas-El-Salvador/**/*.parquet")
        .select(COLS)
        .head(8000))   # quitá .head() para cargar las 148k filas

def esc(v):
    if v is None: return "NULL"
    return "'" + str(v).replace("'", "''") + "'"

rows = df.to_dicts()
BATCH = 500
with open("seed.sql", "w", encoding="utf-8") as f:
    f.write("DELETE FROM personas;\n")
    cols = "uuid,sex,age,education_level,occupation,area,municipality,department,hobbies,career_goals,persona"
    for i in range(0, len(rows), BATCH):
        f.write(f"INSERT INTO personas ({cols}) VALUES\n")
        vals = []
        for r in rows[i:i+BATCH]:
            vals.append("({},{},{},{},{},{},{},{},{},{},{})".format(
                esc(r["uuid"]), esc(r["sex"]),
                r["age"] if r["age"] is not None else "NULL",
                esc(r["education_level"]), esc(r["occupation"]), esc(r["area"]),
                esc(r["municipality"]), esc(r["department"]),
                esc(r["hobbies_and_interests_list"]),
                esc((r["career_goals_and_ambitions"] or "")[:400]),
                esc((r["persona"] or "")[:400]),
            ))
        f.write(",\n".join(vals) + ";\n")
print("seed.sql listo:", len(rows), "filas")
```

### 0.2 Generar
```bash
pip install polars
python make_seed.py        # produce seed.sql en la raíz
```

> El seed son **solo INSERTs** a `personas` (sin `CREATE TABLE`: de eso se encarga la migración de Drizzle). Los nombres de columna del seed **deben coincidir** con el `schema.ts` (Fase 1.5). Se aplica **después** de las migraciones.

**Gate 0:** `seed.sql` existe en la raíz, empieza con `DELETE FROM personas;` y tiene `INSERT INTO personas (...)`.

---

## FASE 1 — Backend Hono (CLI-first)

### 1.1 Scaffold (C1)
```bash
# Desde la raíz del repo:
bun create hono@latest backend
#   -> en el prompt, elegí el template:  cloudflare-workers
cd backend
```

Confirmá que `src/index.ts`, `wrangler.jsonc` (o `.toml`) y `package.json` existen, y que `package.json` tiene un script `dev` que corre `wrangler dev`.

### 1.2 Dependencias
```bash
bun add @anthropic-ai/sdk zod drizzle-orm better-auth
bun add -d drizzle-kit @better-auth/cli
```

> Si tu versión de Better Auth expone el adaptador en paquete separado, además: `bun add @better-auth/drizzle-adapter` (ver 11.1 para decidir el import).

### 1.3 Crear la base D1 (C2)
```bash
bunx wrangler d1 create nemotron-db --binding DB
```
Copiá el `database_id` (UUID) que imprime y pegalo en `wrangler.jsonc`.

### 1.4 `wrangler.jsonc` (binding DB + migrations_dir + vars)
```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "nemotron-atlas-api",
  "compatibility_date": "2026-06-06",
  "compatibility_flags": ["nodejs_compat"],
  "main": "src/index.ts",
  "observability": { "enabled": true },
  "vars": {
    "BETTER_AUTH_URL": "http://localhost:8787",
    "FRONTEND_URL": "http://localhost:3000"
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "nemotron-db",
      "database_id": "PEGÁ_EL_UUID_DE_d1_create",
      "migrations_dir": "drizzle"
    }
  ]
}
```

Tipos del binding (`worker-configuration.d.ts` o `src/index.ts`):
```ts
type Bindings = {
  DB: D1Database
  ANTHROPIC_API_KEY: string
  BETTER_AUTH_SECRET: string
  BETTER_AUTH_URL: string
  FRONTEND_URL: string
}
```

### 1.5 Drizzle config + schema (C3)

`drizzle.config.ts`:
```ts
import { defineConfig } from "drizzle-kit"

export default defineConfig({
  out: "./drizzle",            // = migrations_dir del wrangler.jsonc
  schema: "./src/db/schema.ts",
  dialect: "sqlite",
})
```
> Para `drizzle-kit generate` basta `dialect + schema + out`. El bloque `driver: "d1-http"` + `dbCredentials` **solo** hace falta si querés `drizzle-kit push/migrate/studio` directo contra D1 (no es nuestro flujo).

`src/db/schema.ts` — **tablas de Better Auth** (las regenerás con el CLI en 1.7) **+ la tabla `personas`**:
```ts
import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core"

// (Las 4 tablas de Better Auth — user/session/account/verification — las inserta
//  el CLI en 1.7. Acá definimos la tabla de aplicación.)

export const personas = sqliteTable(
  "personas",
  {
    uuid: text("uuid").primaryKey(),
    sex: text("sex"),
    age: integer("age"),
    education_level: text("education_level"),
    occupation: text("occupation"),
    area: text("area"),
    municipality: text("municipality"),
    department: text("department"),
    hobbies: text("hobbies"),
    career_goals: text("career_goals"),
    persona: text("persona"),
  },
  (t) => [
    index("idx_personas_occupation").on(t.occupation),
    index("idx_personas_department").on(t.department),
    index("idx_personas_municipality").on(t.municipality),
    index("idx_personas_area").on(t.area),
  ],
)

export type Persona = typeof personas.$inferSelect
```
> El 2º argumento de `sqliteTable` es un **callback que retorna un array** `[]` de índices (sintaxis actual; la forma objeto `{}` está deprecada).

`src/db/index.ts`:
```ts
import { drizzle } from "drizzle-orm/d1"
import * as schema from "./schema"

export function getDb(env: Env) {
  return drizzle(env.DB, { schema })
}
export type DB = ReturnType<typeof getDb>
```

### 1.6 Better Auth — config dummy para el CLI (`auth.config.ts`)
```ts
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"

// SOLO para el CLI `generate`. No conecta a la DB (el binding no existe acá).
export const auth = betterAuth({
  database: drizzleAdapter({} as never, { provider: "sqlite" }),
  emailAndPassword: { enabled: true },
})
```

### 1.7 Generar el schema de auth por CLI (no a mano)
```bash
bunx @better-auth/cli generate --config ./auth.config.ts --output ./src/db/auth-schema.ts --yes
# alternativa equivalente:  bunx auth@latest generate --config ./auth.config.ts --output ./src/db/auth-schema.ts --yes
```
Luego **re-exportá** las tablas de auth desde tu `schema.ts` para que entren en las migraciones de Drizzle. Lo más simple: que `auth-schema.ts` contenga las 4 tablas y en `schema.ts` agregar al inicio:
```ts
export * from "./auth-schema"
```
> Cada vez que cambies plugins/opciones de auth: **re-correr `generate`** y **re-aplicar la migración** (los plugins añaden tablas/columnas).

### 1.8 Generar y aplicar migraciones (C4)
```bash
bunx drizzle-kit generate                                   # escribe SQL en ./drizzle
bunx wrangler d1 migrations apply nemotron-db --local       # DB local (wrangler dev)
# (--remote se corre en deploy, Fase 4)
```

### 1.9 Cargar el seed
```bash
bunx wrangler d1 execute nemotron-db --local --file=../seed.sql
# verificar:
bunx wrangler d1 execute nemotron-db --local --command="SELECT COUNT(*) FROM personas;"
```

### 1.10 Auth factory POR REQUEST (`src/lib/auth.ts`) — con cross-origin (C5, C6)
```ts
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { getDb } from "../db"
import * as schema from "../db/schema"

// En Workers el binding D1 SOLO existe dentro del request -> factory por request.
export function createAuth(env: Env) {
  const isProd = env.BETTER_AUTH_URL.startsWith("https://")
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(env), { provider: "sqlite", schema }),
    emailAndPassword: { enabled: true },
    trustedOrigins: [env.FRONTEND_URL],            // CSRF whitelist (cross-origin)
    advanced: isProd
      ? { defaultCookieAttributes: { sameSite: "none", secure: true } } // cross-site en prod (https)
      : {},                                        // local: localhost:3000<->8787 es same-site (Lax sirve)
  })
}
export type Auth = ReturnType<typeof createAuth>
```
> **No** uses `tanstackStartCookies()` acá: ese plugin es para una app TanStack Start same-origin, no para un backend Hono separado.

### 1.11 Cliente de Claude (`src/lib/claude.ts`) — mapeo + narración (C7, C8, C12)

Ver implementaciones de referencia en **sección 11.2**. Resumen:
- **Mapeo** (Haiku): structured output con zod → `{ occupation_keywords, age_min, age_max, area, interest_keywords }`. **Sin cantidades.**
- **Narración** (Sonnet): recibe conteos REALES + muestras; system block con `cache_control: ephemeral` y la instrucción explícita *"los números que te paso son los únicos válidos; no inventes ni cambies cantidades"*.

### 1.12 Agregaciones Drizzle (`src/lib/analyze.ts`)

Ver referencia en **sección 11.3**. WHERE dinámico **parametrizado** (nunca concatenar input): `occupation LIKE` con OR de keywords, `age BETWEEN`, `area`, `department`. Conteos con `count()` + `GROUP BY`. Muestras con `ORDER BY RANDOM() LIMIT 4`.

### 1.13 Hono app (`src/index.ts`) — CORS + auth + endpoints

```ts
import { Hono } from "hono"
import { cors } from "hono/cors"
import { createAuth } from "./lib/auth"
import { getStats } from "./lib/analyze"
import { runAnalysis } from "./lib/analyze"

type AppEnv = {
  Bindings: Bindings
  Variables: {
    user: { id: string; email: string; name: string } | null
    session: Record<string, unknown> | null
  }
}

const app = new Hono<AppEnv>()

// 1) CORS para TODO /api/* (analyze y auth necesitan credenciales). ANTES de las rutas.
app.use("/api/*", (c, next) =>
  cors({
    origin: c.env.FRONTEND_URL,           // explícito, NO "*", porque credentials:true
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "OPTIONS"],
    credentials: true,
  })(c, next),
)

// 2) Better Auth handler — ANTES del middleware de sesión.
app.on(["POST", "GET"], "/api/auth/*", (c) => createAuth(c.env).handler(c.req.raw))

// 3) Middleware de sesión: adjunta user/session al contexto.
app.use("/api/*", async (c, next) => {
  const session = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers })
  c.set("user", (session?.user as AppEnv["Variables"]["user"]) ?? null)
  c.set("session", session?.session ?? null)
  await next()
})

// 4) Health (público)
app.get("/api/health", (c) => c.json({ ok: true, ts: Date.now() }))

// 5) Stats (público)
app.get("/api/stats", async (c) => c.json(await getStats(c.env)))

// 6) Analyze (protegido)
app.post("/api/analyze", async (c) => {
  if (!c.get("user")) return c.json({ error: "unauthorized" }, 401)
  try {
    const body = await c.req.json()
    return c.json(await runAnalysis(c.env, body))   // valida con zod adentro; 422 si el mapeo falla
  } catch (e) {
    return c.json({ error: "analyze_failed", detail: String(e) }, 500)
  }
})

export default app
```

### 1.14 Secrets locales (`.dev.vars`, en `.gitignore`)
```
ANTHROPIC_API_KEY="sk-ant-..."
BETTER_AUTH_SECRET="generá-uno-de-32+-chars"   # openssl rand -base64 32
```
Confirmá que `.gitignore` incluye `.dev.vars` y `.env*`.

### 1.15 Levantar y probar
```bash
bun run dev      # -> http://localhost:8787
```
- `GET http://localhost:8787/api/health` → `{ ok: true, ... }`
- `GET http://localhost:8787/api/stats` → distribución real (total > 0, byDepartment con 14 entradas, etc.)

**Gate 1 (backend):** ver sección 9.

---

## FASE 2 — Frontend (adaptar `app/` → `frontend/`)

### 2.1 Renombrar y limpiar
```bash
# desde la raíz:
mv app frontend          # PowerShell: Rename-Item app frontend
cd frontend
```
Eliminá lo server-side (ahora vive en el backend):
- `src/server.ts`  (el worker entry custom que montaba Hono)
- `src/api/`       (el Hono interno)
- `src/db/`        (schema/getDb)
- `src/lib/auth.ts` (auth server)
- `auth.config.ts`, `drizzle.config.ts`, `.dev.vars` server, y del `package.json` los scripts `db:*` y `db:auth`.
- Del `package.json`, las deps server-only: `hono`, `drizzle-orm`, `drizzle-kit`, `@better-auth/cli`. **Conservá `better-auth`** (lo usa el auth-client).

Ajustá `wrangler.jsonc` del frontend:
```jsonc
{
  "name": "nemotron-atlas-web",
  "compatibility_date": "2026-06-06",
  "compatibility_flags": ["nodejs_compat"],
  "main": "@tanstack/react-start/server-entry"
  // SIN d1_databases: el frontend no toca la base.
}
```
> Dejá `vite.config.ts` como está (orden `cloudflare()→tanstackStart()→viteReact()` ya es correcto, C9). **No edites `routeTree.gen.ts`.**

### 2.2 Variable de entorno del API
Creá `frontend/.env`:
```
VITE_API_URL=http://localhost:8787
```

### 2.3 Auth client cross-origin (`src/lib/auth-client.ts`)
```ts
import { createAuthClient } from "better-auth/react"

export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_API_URL,   // backend, NO same-origin
  fetchOptions: { credentials: "include" }, // manda/recibe cookies cross-origin
})
export const { signIn, signUp, signOut, useSession } = authClient
```

### 2.4 Helper de API (`src/lib/api.ts`)
```ts
const BASE = import.meta.env.VITE_API_URL

export async function getStats() {
  const r = await fetch(`${BASE}/api/stats`, { credentials: "include" })
  if (!r.ok) throw new Error("stats failed")
  return r.json()
}

export async function analyze(body: { idea: string; department?: string; area?: string | null }) {
  const r = await fetch(`${BASE}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  })
  if (r.status === 401) throw new Error("unauthorized")
  if (!r.ok) throw new Error("analyze failed")
  return r.json()
}
```

### 2.5 UI con BLOCKS de shadcn (no re-iniciar; ya está inicializado) (C10, C11)
```bash
bunx shadcn@latest add dashboard-01 login-01
bunx shadcn@latest add chart card textarea select badge skeleton button sidebar
```
- Los `components/ui/*` y componentes de los blocks (`app-sidebar.tsx`, `login-form.tsx`, `chart-*`, `data-table.tsx`, etc.) se reutilizan tal cual.
- **GOTCHA Next.js (C11):** los blocks escriben `app/dashboard/page.tsx` y `app/login/page.tsx` (convención Next). **Mové el JSX de esos `page.tsx` a rutas TanStack** en `src/routes/` y borrá las carpetas `app/...` que dejó el block. El alias `@/` ya apunta a `src/` (verificá `tsconfig.json` → `paths`).
- `add chart` instala `recharts` automáticamente. `add dashboard-01` puede traer `@tabler/icons-react`; unificá iconos con `lucide` si querés evitar dos librerías.

### 2.6 Rutas (TanStack Start)
- `src/routes/__root.tsx`: shell/providers (ya existe; actualizá `<title>` a "nemotron Atlas").
- `src/routes/index.tsx`: **pantalla de análisis** (formulario + resultados). Protegida: si `!authClient.useSession().data`, redirigí a `/login`.
- `src/routes/login.tsx`: el `login-form` del block conectado a `authClient.signIn.email(...)` / `signUp.email(...)`.
- `src/routes/dashboard.tsx`: opcional, panel con las section-cards de `/api/stats`.

Pantalla principal (todo con componentes shadcn, español):
1. Encabezado: **"Dimensioná tu mercado en El Salvador con datos del Censo 2024"**.
2. Formulario: `<Textarea>` ("¿Qué vendés o a quién querés llegar?"), `<Select>` departamento (14 + "Todos"), `<Select>` área (urbano/rural/ambos), `<Button>` "Analizar". **Sin `<form>` que recargue**: submit por `onClick`/estado.
3. Al enviar → `analyze(...)`. `<Skeleton>` mientras carga.
4. Resultados: número grande en una `<Card>` ("X personas encajan con tu mercado", de `total`); el `summary` en una `<Card>` destacada; el componente `chart` para `breakdown` (departamento, banda de edad, educación); 4 `<Card>`/`data-table` con `samples`.
5. Al montar → `getStats()` para las section-cards.

### 2.7 Nota de honestidad en la UI (visible)
> "Datos demográficos basados en el Censo 2024 de El Salvador (dataset sintético de NVIDIA). Estimación de tamaño de mercado, no de demanda real."

### 2.8 Levantar
```bash
bun run dev       # -> http://localhost:3000  (apuntando al backend en :8787)
```

**Gate 2 (frontend):** ver sección 9.

---

## FASE 3 — Auth cross-origin (checklist crítico)

En dos repos esto es lo que más falla. Verificá **las tres patas**:

1. **CORS (Hono, backend):** `cors({ origin: env.FRONTEND_URL, credentials: true })` sobre `/api/*`, **antes** de las rutas. Con `credentials:true` el `origin` **debe ser explícito** (no `"*"`). → 1.13.
2. **CSRF (Better Auth):** `trustedOrigins: [env.FRONTEND_URL]`. Sin esto, Better Auth rechaza por Origin. → 1.10.
3. **Cookies:** el cliente manda `credentials: "include"` (auth-client + fetch helpers). → 2.3/2.4.
   - **Local:** `localhost:3000` ↔ `localhost:8787` son **same-site** (mismo `localhost`), así que las cookies `SameSite=Lax` (default) viajan. Funciona sin tocar nada.
   - **Producción** (dominios distintos `*.workers.dev`): son **cross-site** → necesitás `sameSite: "none"` + `secure: true` (requiere **https**, que Workers da). Eso lo activa el `isProd` de 1.10 cuando `BETTER_AUTH_URL` empieza con `https://`.

**Prueba manual del flujo:** registrarte en `/login` → ver sesión activa → `POST /api/analyze` responde 200 (no 401). Si da 401 tras loguear, el problema casi siempre es una de las 3 patas de arriba.

---

## FASE 4 — Deploy (todo Cloudflare, gratis)

```bash
# 1) BACKEND
cd backend
bunx wrangler d1 migrations apply nemotron-db --remote
bunx wrangler d1 execute nemotron-db --remote --file=../seed.sql
bunx wrangler secret put ANTHROPIC_API_KEY        # pegá la key
bunx wrangler secret put BETTER_AUTH_SECRET       # 32+ chars
# Actualizá vars de producción en wrangler.jsonc ANTES de deploy:
#   BETTER_AUTH_URL = https://nemotron-atlas-api.<tu-subdominio>.workers.dev
#   FRONTEND_URL    = https://nemotron-atlas-web.<tu-subdominio>.workers.dev
bunx wrangler deploy                              # te da la URL del backend

# 2) FRONTEND (poné VITE_API_URL = URL del backend ANTES de buildear)
cd ../frontend
# .env (o variable de build):  VITE_API_URL=https://nemotron-atlas-api.<...>.workers.dev
bun run deploy                                    # vite build && wrangler deploy
```

> Orden importa: primero conocés la URL del backend, la ponés como `VITE_API_URL` y `FRONTEND_URL`/`BETTER_AUTH_URL`, y recién ahí deployás el frontend. Si cambian las URLs, re-deployá ambos.

**Gate 4 (deploy):** ver sección 9.

---

## 9. Gates de verificación (criterios de aceptación)

> Grok **no avanza** sin pasar el gate. En cada gate, reportá a Claude/Wilmer para revisión.

**Gate 0 — Seed**
- [ ] `seed.sql` existe, empieza con `DELETE FROM personas;` y tiene `INSERT INTO personas (...)`.

**Gate 1 — Backend**
- [ ] `GET /api/health` → `{ ok: true }`.
- [ ] `GET /api/stats` → `total > 0`, `byDepartment` con ~14 entradas reales.
- [ ] `POST /api/analyze` **sin** sesión → **401**.
- [ ] **Integridad (revisión obligatoria):** los conteos (`total`, `breakdown`) salen de queries Drizzle, **nunca** del LLM. El system de narración prohíbe explícitamente inventar/cambiar números. El paso de mapeo devuelve **solo filtros** (JSON), sin cantidades. Queries **parametrizadas** (sin concatenar input).
- [ ] No hay `any`; inputs validados con zod.
- [ ] `auth-schema.ts` fue **generado por CLI** (no escrito a mano). Migraciones generadas por `drizzle-kit`.

**Gate 2 — Frontend**
- [ ] `bun run dev` levanta en `:3000` apuntando a `:8787`.
- [ ] **shadcn-only (revisión obligatoria):** cada elemento de UI viene de `src/components/ui` (primitivas shadcn) o de un block instalado. **No** hay `<div>`/markup custom reemplazando una primitiva (Card, Button, Select, Textarea, Skeleton, Sidebar, `chart`). No hay otras librerías de UI ni componentes inventados. Sidebar usa `SidebarProvider`/`SidebarInset`; los charts usan el componente `chart`.
- [ ] Los `page.tsx` de los blocks fueron **migrados a `src/routes/`** (no quedaron carpetas `app/...` colgando).
- [ ] Nota de honestidad visible en la UI.
- [ ] `routeTree.gen.ts` no fue editado a mano.

**Gate 3 — Auth cross-origin**
- [ ] Registro + login funcionan; tras login, `POST /api/analyze` responde 200 (no 401).
- [ ] Las 3 patas de la Fase 3 están configuradas.

**Gate 4 — Deploy**
- [ ] Migraciones `--remote` aplicadas y seed remoto cargado (`SELECT COUNT(*)` > 0).
- [ ] Secrets de producción puestos con `wrangler secret put` (no en el repo).
- [ ] Backend y frontend deployados; el flujo completo funciona contra las URLs públicas.

---

## 10. Troubleshooting (gotchas verificados)

- **`drizzle-kit generate` produce SQL vacío:** el campo `schema` del config no apunta al archivo correcto (`./src/db/schema.ts`) o las tablas no se exportan. Verificá `export * from "./auth-schema"`.
- **`wrangler d1 migrations apply` no ve las migraciones de Drizzle:** `migrations_dir` en `wrangler.jsonc` debe ser el mismo `out` de `drizzle.config.ts` (`drizzle`). Por defecto Wrangler busca en `./migrations`.
- **Migré prod y no pasó nada:** `migrations apply` por defecto es **`--local`**. Para producción **tenés que** pasar `--remote` explícito. Local y remoto son **bases distintas**.
- **`database_id` quedó como placeholder:** no se autocompleta; pegá el UUID de `d1 create` (o usá `--update-config`).
- **Binding `undefined` en runtime:** instanciaste auth/db a nivel módulo. En Workers el `env` solo existe dentro del request → usá las **factories** `createAuth(env)` / `getDb(env)`.
- **401 en `/api/analyze` después de loguear:** falló una de las 3 patas cross-origin (Fase 3). Revisá `credentials:"include"`, `cors credentials:true` con origin explícito, y `trustedOrigins`.
- **Cookies no se setean en producción:** faltó `sameSite:"none"` + `secure:true` (cross-site requiere https). En local con `localhost` no aplica (es same-site).
- **Claude devuelve JSON inválido / 400 al forzar JSON:** no uses **prefilling** (turno assistant) en modelos 4.6+. Usá **structured outputs** (`output_config.format` / `messages.parse()` con `zodOutputFormat`). Si `stop_reason` es `max_tokens`, subí `max_tokens` y reintentá; si es `refusal`, no reintentes con el mismo prompt.
- **Prompt caching no pega (cache_read = 0):** hay un invalidador silencioso (un `Date.now()`/UUID dentro del bloque cacheado, o el prefijo es más corto que el mínimo: **Haiku 4.5 = 4096 tokens**, Sonnet 4.6 = 1024). El system **debe** ser array de bloques con `cache_control` en el último bloque estable.
- **`process.env` undefined en el Worker:** no existe en Workers. Leé del binding: `new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })`.
- **Build/SSR roto en el frontend:** orden de plugins en `vite.config.ts` — `cloudflare()` primero, `viteReact()` **después** de `tanstackStart()`. Sin `nodejs_compat` falla en runtime.
- **`bun create hono` no toma `--template`:** es interactivo; elegí `cloudflare-workers` en el prompt (el flag no está garantizado).

---

## 11. Apéndice — implementaciones de referencia

> Son **referencia** para que Grok adapte (tipado real, nombres de tus archivos). No son archivos generados por CLI.

### 11.1 Decisión del import del adaptador Drizzle (Better Auth)
La verificación encontró dos formas válidas según versión:
```ts
// A) Subpath (lo que usa el scaffold real con better-auth@1.6.14, y FUNCIONA):
import { drizzleAdapter } from "better-auth/adapters/drizzle"

// B) Paquete separado (doc actual; algunas versiones lo exponen así):
import { drizzleAdapter } from "@better-auth/drizzle-adapter"   // requiere: bun add @better-auth/drizzle-adapter
```
**Regla:** usá **A** por defecto (coincide con el scaffold que ya funciona). Si tu versión instalada no exporta el adaptador en el subpath (error de import), instalá el paquete separado y usá **B**. Confirmá con un import rápido antes de seguir.

### 11.2 `src/lib/claude.ts` — mapeo (structured output) + narración (prompt caching)

```ts
import Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"

export const MapSchema = z.object({
  occupation_keywords: z.array(z.string()),
  age_min: z.number().int().min(0).max(120),
  age_max: z.number().int().min(0).max(120),
  area: z.enum(["urbano", "rural"]).nullable(),
  interest_keywords: z.array(z.string()),
})
export type MapResult = z.infer<typeof MapSchema>

const MAP_SYSTEM = `Sos un mapeador. Convertís la idea de mercado del usuario en filtros para una base
demográfica de El Salvador. Columnas: occupation (texto libre), age (int), area ("urbano"|"rural"),
department (14 deptos). Devolvé SOLO los filtros pedidos. NO devuelvas cantidades, conteos ni estimaciones.`

// 1) MAPEO con Haiku — structured output (NO prefilling).
export async function mapIdea(env: Env, idea: string): Promise<MapResult> {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
  // Opción preferida: structured outputs nativos.
  // Si tu SDK no expone messages.parse/output_config, caé al fallback de abajo.
  const res = await client.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 400,
    system: MAP_SYSTEM,
    // @ts-expect-error según versión del SDK: output_config es el parámetro canónico
    output_config: {
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["occupation_keywords", "age_min", "age_max", "area", "interest_keywords"],
          properties: {
            occupation_keywords: { type: "array", items: { type: "string" } },
            age_min: { type: "integer" },
            age_max: { type: "integer" },
            area: { type: ["string", "null"], enum: ["urbano", "rural", null] },
            interest_keywords: { type: "array", items: { type: "string" } },
          },
        },
      },
    },
    messages: [{ role: "user", content: idea }],
  })
  const text = res.content.find((b) => b.type === "text")?.text ?? "{}"
  return MapSchema.parse(JSON.parse(text))
}

// Fallback si tu SDK no soporta structured outputs: instrucción + parse + 1 reintento.
// (Pedí "respondé SOLO con JSON {...}", parseá con JSON.parse en try/catch, reintentá una vez, luego 422.)

const NARRATE_SYSTEM = `Sos un analista de mercado salvadoreño. Te paso conteos REALES (de una base de datos)
y personas de muestra. Redactá un resumen en español salvadoreño simple, máximo 150 palabras.
REGLA ABSOLUTA: los números que te paso son los ÚNICOS válidos. NO inventes, NO estimes, NO redondees,
NO cambies ninguna cantidad. Si un número es 0, decilo. Es dimensionamiento de mercado, no predicción de demanda.`

// 2) NARRACIÓN con Sonnet — system como array de bloques con cache_control.
export async function narrate(
  env: Env,
  payload: { total: number; breakdown: unknown; samples: unknown },
): Promise<string> {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
  const res = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 500,
    system: [{ type: "text", text: NARRATE_SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: [
      {
        role: "user",
        content: `Conteos reales y muestras (JSON):\n${JSON.stringify(payload)}\n\nRedactá el resumen.`,
      },
    ],
  })
  return res.content.find((b) => b.type === "text")?.text ?? ""
}
```
> El `@ts-expect-error` es por si la versión instalada del SDK tipa distinto `output_config`. Verificá la firma real con el SDK que instalaste; si `messages.parse()` con `zodOutputFormat` está disponible, es aún más limpio (`response.parsed_output`). Si nada de structured outputs está, usá el fallback comentado (instrucción + `JSON.parse` + 1 reintento + 422).

### 11.3 `src/lib/analyze.ts` — agregaciones Drizzle (parametrizado)

```ts
import { and, or, like, gte, lte, eq, sql, count } from "drizzle-orm"
import { getDb } from "../db"
import { personas } from "../db/schema"
import { mapIdea, narrate } from "./claude"

export async function getStats(env: Env) {
  const db = getDb(env)
  const [{ total }] = await db.select({ total: count() }).from(personas)
  const byDepartment = await db
    .select({ key: personas.department, count: count() })
    .from(personas).groupBy(personas.department)
  const byArea = await db
    .select({ key: personas.area, count: count() })
    .from(personas).groupBy(personas.area)
  const byEducation = await db
    .select({ key: personas.education_level, count: count() })
    .from(personas).groupBy(personas.education_level)
  return { total, byDepartment, byArea, byEducation }
}

export async function runAnalysis(
  env: Env,
  body: { idea: string; department?: string; area?: string | null },
) {
  const db = getDb(env)
  const map = await mapIdea(env, body.idea)   // valida con zod; lanza si falla -> 422 en el handler

  // WHERE dinámico PARAMETRIZADO (Drizzle escapa; nunca concatenes strings de usuario).
  const filters = []
  if (map.occupation_keywords.length) {
    filters.push(or(...map.occupation_keywords.map((k) => like(personas.occupation, `%${k}%`))))
  }
  filters.push(gte(personas.age, map.age_min), lte(personas.age, map.age_max))
  const area = body.area ?? map.area
  if (area) filters.push(eq(personas.area, area))
  if (body.department && body.department !== "Todos") {
    filters.push(eq(personas.department, body.department))
  }
  const where = filters.length ? and(...filters) : undefined

  const [{ total }] = await db.select({ total: count() }).from(personas).where(where)

  const byDepartment = await db
    .select({ key: personas.department, count: count() })
    .from(personas).where(where).groupBy(personas.department)

  const byEducation = await db
    .select({ key: personas.education_level, count: count() })
    .from(personas).where(where).groupBy(personas.education_level)

  // Bandas de edad por CASE (parametrizado con el mismo where).
  const ageRows = await db
    .select({
      band: sql<string>`CASE
        WHEN ${personas.age} BETWEEN 18 AND 25 THEN '18-25'
        WHEN ${personas.age} BETWEEN 26 AND 35 THEN '26-35'
        WHEN ${personas.age} BETWEEN 36 AND 50 THEN '36-50'
        ELSE '51+' END`,
      count: count(),
    })
    .from(personas).where(where)
    .groupBy(sql`1`)
  const byAgeBand = ageRows.map((r) => ({ key: r.band, count: r.count }))

  const samples = await db
    .select({
      occupation: personas.occupation, age: personas.age, municipality: personas.municipality,
      persona: personas.persona, career_goals: personas.career_goals,
    })
    .from(personas).where(where).orderBy(sql`RANDOM()`).limit(4)

  const breakdown = { byDepartment, byAgeBand, byEducation }
  const summary = await narrate(env, { total, breakdown, samples })   // narración con números REALES
  return { total, breakdown, samples, summary }
}
```

---

## 12. Fuentes oficiales (consultá, no asumas)

- Hono — Cloudflare Workers: https://hono.dev/docs/getting-started/cloudflare-workers
- Hono — Better Auth en Cloudflare: https://hono.dev/examples/better-auth-on-cloudflare
- Hono — integración Better Auth: https://www.better-auth.com/docs/integrations/hono
- Better Auth — docs / CLI / Drizzle: https://www.better-auth.com/docs · /concepts/cli · /adapters/drizzle
- Drizzle — Cloudflare D1: https://orm.drizzle.team/docs/connect-cloudflare-d1
- Drizzle — get-started D1: https://orm.drizzle.team/docs/get-started/d1-new
- Drizzle Kit — overview: https://orm.drizzle.team/docs/kit-overview
- Drizzle — índices: https://orm.drizzle.team/docs/indexes-constraints
- Cloudflare D1 — get-started: https://developers.cloudflare.com/d1/get-started/  (agregá `index.md`)
- Cloudflare — comandos D1: https://developers.cloudflare.com/d1/wrangler-commands/
- Cloudflare — Wrangler config: https://developers.cloudflare.com/workers/wrangler/configuration/
- Cloudflare — secrets: https://developers.cloudflare.com/workers/configuration/secrets/
- TanStack Start — hosting Cloudflare: https://tanstack.com/start/latest/docs/framework/react/guide/hosting
- TanStack Start — routing: https://tanstack.com/start/latest/docs/framework/react/guide/routing
- TanStack Router — file-based routing: https://tanstack.com/router/latest/docs/api/file-based-routing
- shadcn — instalación TanStack: https://ui.shadcn.com/docs/installation/tanstack
- shadcn — CLI v4 changelog: https://ui.shadcn.com/docs/changelog/2026-03-cli-v4
- shadcn — CLI: https://ui.shadcn.com/docs/cli  ·  Sidebar: https://ui.shadcn.com/docs/components/sidebar  ·  Blocks: https://ui.shadcn.com/blocks
- Anthropic SDK TypeScript: https://platform.claude.com/docs/en/api/sdks/typescript
- Anthropic — prompt caching: https://platform.claude.com/docs/en/docs/build-with-claude/prompt-caching
- Anthropic — modelos: https://docs.claude.com/en/docs/about-claude/models/overview
- Dataset: https://huggingface.co/datasets/nvidia/Nemotron-Personas-El-Salvador

---

## 13. Orden de construcción (resumen ejecutable)

1. **Fase 0** — `seed.sql` (Python, una vez). → Gate 0
2. **Fase 1** — Backend Hono: scaffold → D1 → Drizzle schema (`personas`) → auth CLI → migración → seed local → endpoints (`health`/`stats`/`analyze`) → auth cross-origin. Probar `:8787`. → Gate 1
3. **Fase 2** — Adaptar `app/` → `frontend/`: limpiar server-side → auth-client + api helpers → blocks shadcn → rutas (análisis/login) → probar `:3000`. → Gate 2
4. **Fase 3** — Verificar las 3 patas cross-origin. → Gate 3
5. **Fase 4** — Deploy backend (migración + seed `--remote`, secrets) → deploy frontend con `VITE_API_URL`. → Gate 4

> En cada gate: Grok reporta, Claude/Wilmer revisa (integridad + shadcn-only), se corrige y recién se avanza.
```

# Nemotron Atlas SV

Herramienta de dimensionamiento de mercado para El Salvador, basada en datos del Censo 2024 (dataset sintético NVIDIA Nemotron). Permite a emprendedores y analistas estimar el tamaño de mercado de una idea de negocio usando datos demográficos reales + narrativa generada por IA.

## Live Demo

| Servicio | URL |
|----------|-----|
| Frontend | https://nemotron-atlas-web.contact-862.workers.dev |
| Backend API | https://nemotron-atlas-api.contact-862.workers.dev |
| Health check | https://nemotron-atlas-api.contact-862.workers.dev/api/health |

## Stack

| Capa | Tecnologías |
|------|-------------|
| **Frontend** | React 19, TanStack Start, Tailwind CSS v4, shadcn/ui, Recharts, i18next (ES/EN) |
| **Backend** | Hono, Drizzle ORM, better-auth, Zod |
| **IA** | DeepSeek v4-flash (via Anthropic SDK compatible) |
| **Base de datos** | Cloudflare D1 (SQLite edge) — 15,000 personas |
| **Infra** | Cloudflare Workers (serverless edge) |

## Arquitectura

```
Browser ──► CF Worker (SSR frontend) ──► CF Worker (API backend) ──► D1 + DeepSeek
                                              │
                                         better-auth
                                        (email/password)
```

## Funcionalidades

- **Autenticación** — registro e inicio de sesión con email/password (better-auth, cookies cross-origin)
- **Dashboard de stats** — visualizacion de la base demográfica: por departamento, area, educación, sexo, edad, municipio
- **Análisis de mercado** — describe tu idea de negocio y obtenés:
  - Filtros AI-generated (ocupación, rango de edad, area)
  - Conteos reales via SQL sobre D1
  - Desglose por departamento, educación, banda de edad
  - Muestras de personas representativas
  - Narrativa en español generada por DeepSeek
- **i18n** — interfaz en español e ingles
- **Dark mode** — tema claro/oscuro
- **Responsive** — mobile-first

## API Endpoints

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| GET | `/api/health` | No | Health check |
| GET | `/api/stats` | No | Estadísticas agregadas de la base |
| POST | `/api/analyze` | Sí | Análisis de mercado con IA |
| POST/GET | `/api/auth/*` | No | Autenticación (better-auth) |

## Desarrollo local

```bash
# Backend (puerto 8787)
cd backend
bun install
bun run db:migrate:local
bun run db:seed:local
bun run dev

# Frontend (puerto 3000)
cd frontend
bun install
bun run dev
```

Requiere `.dev.vars` en `backend/` con:
```
DEEPSEEK_API_KEY=sk-...
BETTER_AUTH_SECRET=...
```

## Deploy (Cloudflare Workers)

```bash
# Backend
cd backend
bun run db:migrate:remote
bun run db:seed:remote
wrangler secret put DEEPSEEK_API_KEY
wrangler secret put BETTER_AUTH_SECRET
bun run deploy

# Frontend (actualizar VITE_API_URL en .env primero)
cd frontend
bun run deploy
```

## Estructura del proyecto

```
├── backend/
│   ├── src/
│   │   ├── index.ts          # Hono app + rutas
│   │   ├── db/               # Drizzle schema + conexión D1
│   │   └── lib/
│   │       ├── analyze.ts    # Lógica de stats + análisis
│   │       ├── auth.ts       # better-auth config
│   │       └── claude.ts     # DeepSeek integration (mapIdea + narrate)
│   ├── drizzle/              # Migraciones SQL
│   └── wrangler.jsonc        # Config Cloudflare Worker
├── frontend/
│   ├── src/
│   │   ├── routes/           # TanStack file-based routes
│   │   ├── components/       # UI components (shadcn)
│   │   ├── lib/              # API client, auth client
│   │   └── locales/          # i18n (es.json, en.json)
│   └── wrangler.jsonc        # Config Cloudflare Worker
└── seed.sql                  # 15,000 personas sintéticas
```

## Licencia

MIT

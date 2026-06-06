import { Hono } from "hono"
import { cors } from "hono/cors"
import { createAuth } from "./lib/auth"
import { getStats, runAnalysis } from "./lib/analyze"

/**
 * Env (Bindings) shape from wrangler.jsonc (D1 + vars) + secrets (.dev.vars)
 * + runtime types from `bun run cf-typegen` (generates worker-configuration.d.ts
 * with `interface Env` + D1Database etc). No `any` used anywhere.
 *
 * AppEnv wires it for Hono context (c.env is Env, c.get("user") etc).
 */
type AppEnv = {
  Bindings: Env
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

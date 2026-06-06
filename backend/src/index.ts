import { Hono } from "hono"
import { cors } from "hono/cors"
import { createAuth } from "./lib/auth"
import { getStats, runAnalysis } from "./lib/analyze"

type AppEnv = {
  Bindings: Env
  Variables: {
    user: { id: string; email: string; name: string } | null
    session: Record<string, unknown> | null
  }
}

const app = new Hono<AppEnv>()

app.use("/api/*", (c, next) =>
  cors({
    origin: c.env.FRONTEND_URL,
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "OPTIONS"],
    credentials: true,
  })(c, next),
)

app.on(["POST", "GET"], "/api/auth/*", (c) => createAuth(c.env).handler(c.req.raw))

app.use("/api/*", async (c, next) => {
  const session = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers })
  c.set("user", (session?.user as AppEnv["Variables"]["user"]) ?? null)
  c.set("session", session?.session ?? null)
  await next()
})

app.get("/api/health", (c) => c.json({ ok: true, ts: Date.now() }))

app.get("/api/stats", async (c) => c.json(await getStats(c.env)))

app.post("/api/analyze", async (c) => {
  if (!c.get("user")) return c.json({ error: "unauthorized" }, 401)
  try {
    const body = await c.req.json()
    return c.json(await runAnalysis(c.env, body))
  } catch (e) {
    return c.json({ error: "analyze_failed", detail: String(e) }, 500)
  }
})

export default app

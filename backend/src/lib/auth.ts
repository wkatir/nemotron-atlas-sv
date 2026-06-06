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

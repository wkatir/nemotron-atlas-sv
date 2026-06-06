import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { getDb } from "../db"
import * as schema from "../db/schema"

export function createAuth(env: Env) {
  const isProd = env.BETTER_AUTH_URL.startsWith("https://")
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(env), { provider: "sqlite", schema }),
    emailAndPassword: { enabled: true },
    trustedOrigins: [env.FRONTEND_URL],
    advanced: isProd
      ? { defaultCookieAttributes: { sameSite: "none", secure: true } }
      : {},
  })
}
export type Auth = ReturnType<typeof createAuth>

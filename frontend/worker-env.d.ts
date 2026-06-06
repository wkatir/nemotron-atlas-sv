// Augments the wrangler-generated `Env` (worker-configuration.d.ts) with
// secrets that live in `.dev.vars` / `wrangler secret`, which `wrangler types`
// does not know about.
interface Env {
  BETTER_AUTH_SECRET: string
}

import { defineConfig } from "drizzle-kit"

export default defineConfig({
  out: "./drizzle",            // = migrations_dir del wrangler.jsonc
  schema: "./src/db/schema.ts",
  dialect: "sqlite",
})

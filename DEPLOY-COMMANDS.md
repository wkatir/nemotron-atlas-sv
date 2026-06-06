# DEPLOY-COMMANDS.md — nemotron Atlas Fase 4 / Gate 4

> **Prepared by deploy-preparer subagent (Grok).**  
> This is the **exact** step-by-step extracted + expanded from `PLAN-EJECUCION-GROK.md` (Fase 4, Gate 4, pre-reqs section 4, deploy notes in 10/13).  
> **Do NOT run these commands yourself yet.** Hand off to user (Wilmer) + orquestador (Claude) who will provide real secrets.  
> **NEVER commit secrets.** All production secrets go via `wrangler secret put` (or dashboard).  
> Order is **critical**: backend first (to obtain its prod URL), update frontend envs, then frontend deploy.

**Target stack (from plan):**  
- Backend worker: `nemotron-atlas-api` → https://nemotron-atlas-api.<sub>.workers.dev  
- Frontend worker: `nemotron-atlas-web` → https://nemotron-atlas-web.<sub>.workers.dev  
- D1: `nemotron-db` (remote)  
- Cross-origin Better Auth + CORS + cookies (the `isProd` logic in `backend/src/lib/auth.ts` already switches to `sameSite: "none", secure: true` when `BETTER_AUTH_URL` starts with `https://`).

---

## Pre-requisites (verify before starting — from PLAN section 4)

| Tool / Item                  | Command to verify                  | Notes |
|------------------------------|------------------------------------|-------|
| Bun (1.0+)                   | `bun --version`                    | Required. |
| Node 20+ (fallback)          | `node --version`                   | |
| Wrangler 4.x                 | `bunx wrangler --version`          | |
| Cloudflare account + login   | `bunx wrangler login`              | Required for `d1`, `deploy`, `secret`. If multi-account, wrangler will prompt or use `CLOUDFLARE_ACCOUNT_ID`. |
| Real ANTHROPIC_API_KEY       | (provided by Wilmer)               | **CRITICAL** — never placeholder in prod. |
| BETTER_AUTH_SECRET (32+ chars) | Generate yourself or via Wilmer   | e.g. `openssl rand -base64 32` (Linux/Mac) or PowerShell equivalent below. |
| `seed.sql` in repo root      | `ls seed.sql` (or `Get-ChildItem`) | Must exist (from Fase 0). |
| Local dev working            | `cd backend && bun run dev` + `cd ../frontend && bun run dev` | Sanity: health/stats/analyze + login flow. |

**If login or key missing: STOP.** Do not proceed with prod placeholders only.

PowerShell/Windows notes:
- Most `bunx wrangler ...` and `bun ...` commands are identical in PowerShell.
- `cd backend` works the same.
- Paths in commands below use forward slashes (works in pwsh + bun).
- For generating secret in pwsh (no openssl):
  ```powershell
  [Convert]::ToBase64String((1..32 | % { Get-Random -Maximum 256 }))
  ```
- To run a specific script from package.json: `bun run db:migrate:remote` (preferred over raw bunx when available).

---

## Exact Deploy Sequence (Fase 4 — backend FIRST)

**From PLAN (verbatim structure + scripts expanded):**

```bash
# === 1) BACKEND (run from repo ROOT) ===
cd backend

# 1a. Apply migrations to REMOTE D1 (local and remote are SEPARATE DBs — C10/C4)
bun run db:migrate:remote
# (equivalent raw: bunx wrangler d1 migrations apply nemotron-db --remote)

# 1b. Seed the REMOTE D1 (after migrations)
bun run db:seed:remote
# (equivalent raw: bunx wrangler d1 execute nemotron-db --remote --file=../seed.sql)

# Verify seed (remote)
bunx wrangler d1 execute nemotron-db --remote --command="SELECT COUNT(*) FROM personas;"

# 1c. Put PRODUCTION secrets (interactive — paste real values here)
#    These go to Cloudflare encrypted storage, NOT wrangler.jsonc / .env / git.
bunx wrangler secret put ANTHROPIC_API_KEY
#   (paste the real sk-ant-... key from Wilmer)

bunx wrangler secret put BETTER_AUTH_SECRET
#   (paste a 32+ char secret — generate one if needed)

# 1d. UPDATE prod vars in wrangler.jsonc **BEFORE** deploy
#     (we pre-placed comments + placeholders in the file during prep)
#     Open backend/wrangler.jsonc and set the real values:
#       "BETTER_AUTH_URL": "https://nemotron-atlas-api.<YOUR_SUB>.workers.dev",
#       "FRONTEND_URL": "https://nemotron-atlas-web.<YOUR_SUB>.workers.dev",
#
#     You will discover the exact <sub> (and full URL) on the FIRST `wrangler deploy` output.
#     If you don't know the subdomain yet, deploy first (it will create + print the URL),
#     THEN edit the vars + re-deploy the backend (cheap + idempotent).

# 1e. Deploy backend (this prints the live URL)
bun run deploy
# (equivalent raw: bunx wrangler deploy --minify)
# → Note the printed URL, e.g. https://nemotron-atlas-api.<sub>.workers.dev
#   Use this exact URL for:
#     - backend/wrangler.jsonc (BETTER_AUTH_URL + FRONTEND_URL for the other)
#     - frontend/.env (VITE_API_URL)
#     - Re-deploy backend if you edited vars after first deploy.
```

**PowerShell equivalents (same folder):**
```powershell
cd backend
bun run db:migrate:remote
bun run db:seed:remote
bunx wrangler d1 execute nemotron-db --remote --command="SELECT COUNT(*) FROM personas;"
bunx wrangler secret put ANTHROPIC_API_KEY
bunx wrangler secret put BETTER_AUTH_SECRET
# ... edit wrangler.jsonc with real prod URLs ...
bun run deploy
```

**Important:** After this step you **must** have the backend prod URL. Do not continue until you copy it.

---

```bash
# === 2) FRONTEND (run from repo ROOT) ===
cd ../frontend

# 2a. Set VITE_API_URL to the **backend prod URL** you just got.
#     Edit frontend/.env (we pre-placed a comment block there).
#     Change the line to:
#       VITE_API_URL=https://nemotron-atlas-api.<sub>.workers.dev
#
#     (Vite replaces `import.meta.env.VITE_API_URL` at build time — this is why
#      you must set it BEFORE the build inside `bun run deploy`.)

# 2b. (Optional but recommended) Also update the commented placeholders in
#     backend/wrangler.jsonc FRONTEND_URL and BETTER_AUTH_URL if not done yet.

# 2c. Deploy frontend (builds with the prod VITE_API_URL + deploys)
bun run deploy
# (does: vite build && wrangler deploy)
# → Note the printed frontend URL, e.g. https://nemotron-atlas-web.<sub>.workers.dev
```

**PowerShell:**
```powershell
cd ..\frontend
# edit .env + (optionally) backend/wrangler.jsonc
bun run deploy
```

---

## Post-deploy verification (Gate 4 criteria)

1. Run against prod URLs (use browser or curl/pwsh Invoke-WebRequest):
   - `GET https://<backend-url>/api/health` → `{ "ok": true, "ts": ... }`
   - `GET https://<backend-url>/api/stats` → real counts (total > 0, byDepartment ~14 entries from real seed)
   - Browser: visit `https://<frontend-url>/` → should load, show section cards from stats.
   - Register/login at `/login` (or the route) → session works.
   - Submit an `/analyze` idea (after login) → 200 + real SQL counts + Claude narration (no invented numbers).

2. Confirm:
   - Remote migrations + seed succeeded (COUNT(*) > 0).
   - Secrets were set via `wrangler secret` (not left in files).
   - Full flow works on public URLs (auth cross-origin cookies etc. — the isProd logic handles https).

3. If URLs change later (rare): re-edit the three places (backend vars, frontend .env), re-deploy both (backend first).

---

## Required user inputs (you must provide these to execute)

- Real `ANTHROPIC_API_KEY` (sk-ant-...)
- Real `BETTER_AUTH_SECRET` (32+ random chars) — or run the generator above and share.
- Cloudflare login status / account selection (if you have multiple accounts in wrangler).
- The actual `<sub>` subdomain(s) — discovered automatically on first `wrangler deploy` of backend. Copy-paste the full `https://...workers.dev` URL into the placeholders.
- Confirmation to proceed with real prod data/seed (the 8k or full 148k rows).

**After you provide the above, the exact commands to run (copy-paste ready):**

```powershell
# 1. From repo root (C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton)
bunx wrangler login   # if not already
cd backend
bun run db:migrate:remote
bun run db:seed:remote
bunx wrangler d1 execute nemotron-db --remote --command="SELECT COUNT(*) FROM personas;"
bunx wrangler secret put ANTHROPIC_API_KEY   # <--- paste real key when prompted
bunx wrangler secret put BETTER_AUTH_SECRET  # <--- paste real secret
# NOW: manually edit backend/wrangler.jsonc — set the two prod https://... lines (use the URL that the NEXT command will print, or run once to discover)
bun run deploy   # <--- note the printed backend URL

# 2. Then:
cd ..\frontend
# manually edit frontend/.env — set VITE_API_URL= the backend URL from above
bun run deploy   # <--- note the printed frontend URL
```

(Equivalent bash commands are in the sections above.)

---

## Remaining code / config notes for prod (investigated)

- **isProd logic already handles https perfectly:** `backend/src/lib/auth.ts:8` → `const isProd = env.BETTER_AUTH_URL.startsWith("https://")` then sets `sameSite: "none", secure: true`. No code change needed. Same for CORS in `src/index.ts` (uses `c.env.FRONTEND_URL` explicitly — will be the prod frontend URL).
- `frontend/src/lib/auth-client.ts` + `api.ts`: use `import.meta.env.VITE_API_URL` + `credentials: "include"` — correct for cross-origin. Build-time replacement is the mechanism (hence .env update before deploy).
- No hardcoded localhost left in source (only in current .env / wrangler vars for local dev, which is correct).
- Frontend wrangler has no d1 (good). Backend has correct D1 binding + migrations_dir.
- Generated files (`worker-configuration.d.ts`, routeTree.gen.ts) are ignored in .gitignore or not to be hand-edited.
- No other prod-specific changes required per current PLAN (e.g. no extra trustedOrigins arrays, no process.env, no direct D1 in frontend).
- Minor non-blocking: `frontend/package.json` still has `"name": "app"` (cosmetic); frontend's `worker-configuration.d.ts` looks stale (contains old DB/BETTER_* from pre-split scaffold) — re-run `bun run cf-typegen` in frontend/ after changes if you want fresh types (it is gitignored anyway).
- `.dev.vars` (local only) stays gitignored. Prod secrets via wrangler only.

If any of the above needs a tweak later (e.g. after real first deploy), re-prep or edit manually.

---

## Files touched during this prep (for audit)

- Updated: `backend/wrangler.jsonc` (added prod placeholder comments)
- Updated: `frontend/wrangler.jsonc` (added VITE_API_URL prod note)
- Updated: `frontend/.env` (added prod placeholder comment block)
- Created: `DEPLOY-COMMANDS.md` (this file — root of repo)

**DEPLOY PREP COMPLETE** (see final summary in the subagent response).

Run the commands above **only after** providing the real ANTHROPIC_API_KEY + BETTER_AUTH_SECRET + confirming login.
```

The file was created successfully. Now, to make sure, I should verify the created file and perhaps the updates by reading key parts.

Also, maybe check if we need to update anything else, like regenerate types? No, because task says do not deploy, just prepare files.

Task: "List any remaining code changes for prod ... " — we'll do in the writeup.

Now, since the write included the "DEPLOY PREP COMPLETE" inside the md? Wait, no, the instruction: "At end: output "DEPLOY PREP COMPLETE" + summary..."

The md has a placeholder, but in my response after tools I will output it.

I should verify the md file was written correctly by reading the end or beginning.
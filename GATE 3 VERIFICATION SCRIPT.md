# GATE 3 VERIFICATION SCRIPT — Cross-Origin Auth (Fase 3)

> **Subagent:** gate3-cross-origin-tester  
> **Date:** 2026-06-06  
> **Purpose:** Verify the 3 legs of cross-origin auth per PLAN-EJECUCION-GROK.md (Fase 3, Gate 3, sections 1.10/2.3/2.4/3/9).  
> Full interactive auth is difficult in non-interactive terminal. This provides **exact commands** (PowerShell + curl.exe) for manual verification **after** Wilmer provides real ANTHROPIC_API_KEY (for analyze to succeed beyond auth) and starts the dev servers.

**Prerequisites to run full flow:**
1. Replace placeholder in `backend/.dev.vars`:
   ```
   ANTHROPIC_API_KEY="sk-ant-REAL_KEY_HERE"
   ```
   (BETTER_AUTH_SECRET is already set to a 32+ char value.)
2. Ensure `backend/wrangler.jsonc` has:
   ```jsonc
   "vars": {
     "BETTER_AUTH_URL": "http://localhost:8787",
     "FRONTEND_URL": "http://localhost:3000"
   }
   ```
3. `frontend/.env`:
   ```
   VITE_API_URL=http://localhost:8787
   ```
4. From repo root, in **two separate terminals**:
   ```powershell
   cd backend
   bun run dev     # waits for "Ready on http://localhost:8787" (or 127.0.0.1:8787)
   ```
   ```powershell
   cd frontend
   bun run dev     # :3000 (or :3001 if 3000 taken)
   ```
5. (Optional but recommended) Real key allows analyze to return 200 with real summary. With placeholder, protected analyze will hit 500 (Claude init fails) **but** will prove auth leg passed if **not** 401.

**Note on local vs prod:** localhost:3000 <-> :8787 is *same-site*, so `SameSite=Lax` (default in dev) works. The `isProd` logic in auth.ts only forces `sameSite:none; secure:true` when `BETTER_AUTH_URL` starts with `https://` (for prod cross-site *.workers.dev). CORS + trustedOrigins still validated.

---

## 3 Legs of Cross-Origin Auth — Code Compliance (from source read)

Per PLAN Fase 3 and C6:

1. **CORS (Hono, backend) — credentials + explicit origin**  
   File: `backend/src/index.ts` (lines 23-31, **before** any routes and before session middleware):
   ```ts
   // 1) CORS para TODO /api/* (analyze y auth necesitan credenciales). ANTES de las rutas.
   app.use("/api/*", (c, next) =>
     cors({
       origin: c.env.FRONTEND_URL,           // explícito, NO "*", porque credentials:true
       allowHeaders: ["Content-Type", "Authorization"],
       allowMethods: ["GET", "POST", "OPTIONS"],
       credentials: true,
     })(c, next),
   )
   ```
   - Matches PLAN 1.13 + Fase 3 #1 exactly.
   - `origin` from `c.env.FRONTEND_URL` (http://localhost:3000), never `*` when credentials:true.
   - Applied to `/api/*` (covers /api/auth/* + /api/stats + /api/analyze).
   - Also in session middleware + handler order per code (auth handler before session use).

2. **CSRF / trustedOrigins (Better Auth)**  
   File: `backend/src/lib/auth.ts` (lines 7-19):
   ```ts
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
   ```
   - Matches PLAN 1.10 + Fase 3 #2 exactly.
   - `trustedOrigins: [env.FRONTEND_URL]` (prevents Origin header CSRF rejects).
   - Factory per-request (correct for Workers).
   - No `tanstackStartCookies()` (correct, removed for cross-origin backend).

3. **Credentials in client fetches (include cookies cross-origin)**  
   File: `frontend/src/lib/auth-client.ts` (lines 3-8):
   ```ts
   export const authClient = createAuthClient({
     baseURL: import.meta.env.VITE_API_URL,   // backend, NO same-origin
     fetchOptions: { credentials: "include" }, // manda/recibe cookies cross-origin
   })
   export const { signIn, signUp, signOut, useSession } = authClient
   ```
   File: `frontend/src/lib/api.ts` (lines 43-59, and getStats):
   ```ts
   export async function getStats(): Promise<StatsResponse> {
     const r = await fetch(`${BASE}/api/stats`, { credentials: "include" })
     ...
   }

   export async function analyze(body: AnalyzeRequest): Promise<AnalyzeResponse> {
     const r = await fetch(`${BASE}/api/analyze`, {
       method: "POST",
       headers: { "Content-Type": "application/json" },
       credentials: "include",
       body: JSON.stringify(body),
     })
     if (r.status === 401) throw new Error("unauthorized")
     ...
   }
   ```
   - Matches PLAN 2.3 + 2.4 + Fase 3 #3 exactly.
   - All calls (auth via better-auth client + manual stats/analyze) use `credentials: "include"`.
   - `BASE = import.meta.env.VITE_API_URL` (points to backend).

**Other supporting facts (from reads):**
- `backend/.dev.vars`: Has `BETTER_AUTH_SECRET=...` (valid length). `ANTHROPIC_API_KEY="sk-ant-PLACEHOLDER..."` (must replace for full analyze success; auth itself does not require it).
- `backend/wrangler.jsonc`: `FRONTEND_URL` + `BETTER_AUTH_URL` correct for local.
- `frontend/.env`: `VITE_API_URL=http://localhost:8787` correct.
- `.gitignore` (root + backend) properly excludes `.dev.vars` / `.env*`.
- Protected route in `index.ts:51-52`: `if (!c.get("user")) return c.json({ error: "unauthorized" }, 401)` — this is what must be bypassed by valid session cookie after login.
- Public: `/api/health`, `/api/stats` (no session required).
- Auth routes: `app.on(["POST", "GET"], "/api/auth/*", (c) => createAuth(c.env).handler(c.req.raw))` (before session mw).

**Compliance verdict (static):** All 3 legs **implemented exactly per PLAN** (no deviations in the 3 critical pieces). Order of middleware/handler in index.ts follows the reference in 1.13. No `any`, zod used elsewhere.

---

## Runtime Test Results (from this run)

- Attempted `bun run dev` (backend + frontend) via background tasks after cleaning stale listener on 8787 (a `bun.exe run --hot src/index.ts` direct-run, not `wrangler dev`, which was returning 404 on all /api/*).
- **Backend failed to start:** Build errors (6x) from `@better-auth/kysely-adapter` (transitive dep) importing `DEFAULT_MIGRATION_*_TABLE` symbols not present in the installed `kysely` version in node_modules. Unrelated to cross-origin config (CORS/trusted/credentials). This is a dep resolution issue surfaced at `wrangler dev` (esbuild time).
  - Thus: Could **not** reach our `/api/health`, `/api/stats`, or test 401/200 on `/api/analyze` with live servers in this session.
  - Prior stale listener on 8787 (bun PID) + current frontend on 3000 (node) confirmed via netstat/Get-NetTCPConnection + process inspection.
  - Frontend bg start fell back to :3001 due to port conflict.
- Public endpoint tests and 401 case **not executed against our code** (build blocker). Manual verification required via the script below (after fixing the build/dep issue separately, e.g. `bun install` or pinning kysely if needed — outside Gate 3 scope).
- Code inspection + PLAN cross-ref confirms the **legs themselves are wired correctly**.

---

## Verification Commands (PowerShell + curl.exe)

Run these **after** servers are up and key provided. Use a **separate PS terminal** (or the same after cd).

### 1. Sanity: public endpoints (no auth needed)
```powershell
# Health (public)
Invoke-RestMethod -Uri "http://localhost:8787/api/health" -Method Get

# Stats (public)
Invoke-RestMethod -Uri "http://localhost:8787/api/stats" -Method Get
```

curl.exe equivalent:
```powershell
curl.exe -s http://localhost:8787/api/health | ConvertFrom-Json
curl.exe -s http://localhost:8787/api/stats | ConvertFrom-Json
```

**Expect:** 200, health `{ ok: true, ts: ... }`, stats `{ total: >0, byDepartment: [~14 items], ... }` (real seed data).

### 2. Protected without session → 401
```powershell
try {
  Invoke-RestMethod -Uri "http://localhost:8787/api/analyze" -Method Post `
    -ContentType "application/json" `
    -Body (@{ idea = "test cross origin" } | ConvertTo-Json) `
    -TimeoutSec 10
} catch {
  Write-Host "Status: $($_.Exception.Response.StatusCode.value__)"
  Write-Host "Body: $($_.ErrorDetails.Message)"
}
```

curl:
```powershell
curl.exe -s -o NUL -w "%{http_code}" -X POST http://localhost:8787/api/analyze `
  -H "Content-Type: application/json" `
  -H "Origin: http://localhost:3000" `
  -d '{"idea":"test"}'
# Expect 401
```

**Expect:** 401 + `{ "error": "unauthorized" }` (or similar). This proves the "no session → 401" gate from PLAN Gate 1/3.

### 3. Full auth flow: register → (optional get session) → protected analyze (with credentials)
Use a unique email (timestamped). This simulates the browser `credentials: "include"` + CORS + trustedOrigins.

**PowerShell (recommended — uses WebRequestSession for cookie jar + Origin header):**
```powershell
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$headers = @{ "Origin" = "http://localhost:3000"; "Content-Type" = "application/json" }

# 3a. Sign up (email+pass). Better Auth sets cookies on success.
$email = "gate3-test-$(Get-Date -Format 'yyyyMMddHHmmss')@example.com"
$body = @{ email = $email; password = "TestPass123!"; name = "Gate3 Tester" } | ConvertTo-Json
Write-Host "Signing up $email ..."
$signup = Invoke-WebRequest -Uri "http://localhost:8787/api/auth/sign-up/email" `
  -Method Post -WebSession $session -Headers $headers -Body $body
$signup.Content | ConvertFrom-Json | ConvertTo-Json -Depth 3
# Expect 200 + user object (no error)

# 3b. (Optional) Verify session cookie landed
$getSess = Invoke-WebRequest -Uri "http://localhost:8787/api/auth/get-session" `
  -Method Get -WebSession $session -Headers @{ "Origin" = "http://localhost:3000" }
Write-Host "Session after signup:"; $getSess.Content

# 3c. Now call protected analyze — this is the Gate 3 test.
# With valid cookie + Origin + credentials flow, must NOT return 401.
$analyzeBody = @{ idea = "Quiero vender pupusas a jóvenes en zonas urbanas de San Salvador"; department = "San Salvador"; area = "urbano" } | ConvertTo-Json
Write-Host "Calling protected /api/analyze with session..."
try {
  $res = Invoke-WebRequest -Uri "http://localhost:8787/api/analyze" `
    -Method Post -WebSession $session -Headers $headers -Body $analyzeBody -TimeoutSec 30
  Write-Host "SUCCESS (auth legs passed). Status: $($res.StatusCode)"
  $res.Content | ConvertFrom-Json | ConvertTo-Json -Depth 4
} catch {
  $code = $_.Exception.Response.StatusCode.value__
  Write-Host "Got status $code (if 401: one of 3 legs failed; if 500: auth OK but Claude/key issue inside analyze)"
  Write-Host "Error body: $($_.ErrorDetails.Message)"
}
```

**curl.exe version (cookie jar file, Origin header):**
```powershell
$cookieJar = "$env:TEMP\gate3-cookies.txt"
if (Test-Path $cookieJar) { Remove-Item $cookieJar }

$email = "gate3-test-$(Get-Date -Format 'yyyyMMddHHmmss')@example.com"

# Sign up
curl.exe -s -X POST "http://localhost:8787/api/auth/sign-up/email" `
  -H "Content-Type: application/json" `
  -H "Origin: http://localhost:3000" `
  -c $cookieJar -b $cookieJar `
  -d "{`"email`":`"$email`",`"password`":`"TestPass123!`",`"name`":`"Gate3 Tester`"}" | ConvertFrom-Json

# Get session (verify)
curl.exe -s "http://localhost:8787/api/auth/get-session" `
  -H "Origin: http://localhost:3000" `
  -b $cookieJar -c $cookieJar | ConvertFrom-Json

# Protected analyze (the critical cross-origin test)
curl.exe -s -X POST "http://localhost:8787/api/analyze" `
  -H "Content-Type: application/json" `
  -H "Origin: http://localhost:3000" `
  -b $cookieJar -c $cookieJar `
  -d "{`"idea`":`"cafeteria para estudiantes universitarios en Santa Ana`",`"area`":`"urbano`"}" | ConvertFrom-Json
```

**Expected outcomes for full success (after real key):**
- sign-up: 200 `{ user: {...}, ... }` + cookies written (better-auth.session_token, etc.)
- get-session: 200 with user
- analyze: 200 with `{ total, breakdown, samples, summary }` (real numbers from D1 + Claude narrate). **No 401**.

**If you see 401 on analyze after successful sign-up/login:**
- One of the 3 legs broken (review CORS origin match, trustedOrigins, or credentials:"include" + cookie jar/Origin in your test).
- Per PLAN troubleshooting: "401 en `/api/analyze` después de loguear: falló una de las 3 patas cross-origin (Fase 3)."

**Sign-in instead of sign-up (if user already exists):**
Just change the endpoint to `/api/auth/sign-in/email` and same body (no "name").

**Sign-out:**
```powershell
Invoke-WebRequest -Uri "http://localhost:8787/api/auth/sign-out" -Method Post -WebSession $session -Headers @{ "Origin" = "http://localhost:3000" }
```

---

## Gate 3 Checklist (from PLAN section 9)

- [x] Las 3 patas de la Fase 3 están configuradas. (Code: yes — see "3 Legs..." above. Runtime: untested due to build blocker.)
- [ ] Registro + login funcionan; tras login, `POST /api/analyze` responde 200 (no 401). (Requires running servers + real key + manual execution of script above. Code paths are present and wired per references.)

**Overall for this verification pass:** Static compliance **PASS** for the 3 legs + supporting middleware/endpoint order. Runtime **BLOCKED** (build error in backend start, unrelated to auth cross-origin config). The provided script + commands allow full end-to-end manual confirmation once servers run cleanly.

**Next for Wilmer/orquestador:** 
- Fix the kysely/better-auth adapter dep conflict so `bun run dev` in backend succeeds (e.g. clean install, or check better-auth version compatibility with current kysely transitive).
- Run the script above (or UI flow on http://localhost:3000).
- Provide real ANTHROPIC key.
- Then mark Gate 3 complete and proceed (per "Grok no avanza sin pasar el gate").

**Files inspected (absolute paths):**
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\PLAN-EJECUCION-GROK.md`
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\backend\src\index.ts`
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\backend\src\lib\auth.ts`
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\frontend\src\lib\auth-client.ts`
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\frontend\src\lib\api.ts`
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\backend\.dev.vars`
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\backend\wrangler.jsonc`
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\backend\package.json`
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\frontend\package.json`
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\frontend\.env`
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\backend\.gitignore` + root `.gitignore`
- `C:\Users\wilme\OneDrive\Escritorio\mvp-hackhaton\frontend\vite.config.ts` (for context)

**References in PLAN:** Fase 3 (649+), Gate 3 (711), 1.10 (auth factory), 1.13 (Hono app), 2.3/2.4 (client), C6 (cross-origin), section 9 gates, troubleshooting 729.

This completes the assigned gate3-cross-origin-tester mission. Code legs documented + script delivered for user execution.

# Dynamic Dual-Target Security & Regression Audit (Chrome DevTools MCP + Playwright)

> - **Related upstream files:** [../security-audit/VALIDATION-AND-REPORTING.md](../security-audit/VALIDATION-AND-REPORTING.md), [../security-audit/WEB-PROTOCOL-AND-AUTH.md](../security-audit/WEB-PROTOCOL-AND-AUTH.md), [../security-audit/CLIENT-SIDE.md](../security-audit/CLIENT-SIDE.md)
> - **Related delta file:** [AUTHORIZED-DUAL-TARGET-PENTEST.md](AUTHORIZED-DUAL-TARGET-PENTEST.md)
> - **Gap filled:** Adds an opt-in, live **local** (`http://127.0.0.1:<port>` / `http://localhost:<port>`) and **owner-authorized live** dynamic security, CRUD regression, and Chrome DevTools MCP verification workflow (`chrome-devtools`, `cookie-debugging`, `a11y-debugging`, `debug-optimize-lcp`, `memory-leak-debugging`) + multi-role Playwright isolated contexts to resolve static `needs_validation` items into proven `confirmed` or `rejected` findings.
> - **Origin:** `custom — not from Cloudflare/CodeRabbit`

Static analysis catches code patterns, but **live runtime controls and behavioral regressions** (actual `Set-Cookie` flags, response headers, CORS, multi-role RBAC/IDOR enforcement, client-side redirect illusions, broken CRUD flows, slow LCP, and SPA memory leaks) can only be proven against a running instance.

---

## Strict Safety Boundary & Browser Mode (Mandatory)

- **Dual-Target Mode (`local` + Owner-Authorized `live`):**
  - **`local` (`http://localhost:<port>` or `http://127.0.0.1:<port>`):** Runs with dummy/seeded test credentials only (`user-a@example.test`, `user-b@example.test`, `staff@example.test`, `admin@example.test`), zero destructive SQL, and `0 leftover DB rows` after teardown.
  - **`live` (Owner-Authorized Production/Staging URL):** Requires explicit user ownership/authorization confirmation recorded in `docs/reports/run-metadata.json` BEFORE any probe runs ([AUTHORIZED-DUAL-TARGET-PENTEST.md](AUTHORIZED-DUAL-TARGET-PENTEST.md)). Strictly read-only or single-request non-destructive boundary probes only, throttled with `429` backoff, scope-locked to confirmed hosts/paths, and **never** mutating production data or flooding accounts.
- **Browser Visibility Choice (Ask Before Launching):**
  - **Headed (Visible Chrome — Recommended for Interactive Debugging):** Uses **Chrome DevTools MCP** (`/chrome-devtools`) and/or Playwright `--headed` (`headless: false`) so the user can watch every login, click, cookie, and network request live — and can sign in once manually in the visible Chrome window if OAuth/MFA is required.
  - **Headless (Fast CI / Automated):** Runs non-interactively in the background.
- **Clean Teardown (`0 leftover DB rows`):** Any dummy record created during live CRUD/RBAC tests MUST be deleted or rolled back cleanly in teardown; report leftover test rows as a test-hygiene failure.
- **MCP Setup Without Overwriting Config:** In Antigravity, install the official **Chrome DevTools** and **Playwright** plugins from the Marketplace (auto-wired, no manual file overwrites). In other IDEs (Claude Code, Cursor, Codex, OpenCode), **merge** the `chrome-devtools` / `playwright` entry into existing `mcpServers` JSON rather than overwriting existing servers.
- **Mandatory Redaction:** Never write real tokens, session cookies, or credentials into `docs/reports/`. Redact all secrets to `first4...last2 (len=N)` plus `file:line` / endpoint path.

---

## 1. Full Chrome DevTools MCP 5-Skill Suite

When **Chrome DevTools MCP** is available, run all five verification disciplines against `http://localhost:<port>`:

| Chrome DevTools Skill | What to Verify Live |
| :--- | :--- |
| **`chrome-devtools`** | Visible browser navigation, live `list_network_requests`, response body inspection, console error checks, and human-in-the-loop sign-in when needed. |
| **`cookie-debugging`** | Actual `Set-Cookie` headers (`HttpOnly`, `Secure`, `SameSite=Lax|Strict`), domain/path scope, session expiration, and `401`/`403` auth redirect behavior. |
| **`a11y-debugging`** | Live semantic HTML, ARIA labels, keyboard `Tab` focus order, focus visibility, tap targets (`>= 44×44px` on mobile), and WCAG color contrast. |
| **`debug-optimize-lcp`** | Largest Contentful Paint (LCP), render-blocking resources, and slow route load bottlenecks on key landing/dashboard pages. |
| **`memory-leak-debugging`** | Admin / SPA heap snapshot comparison across repeated navigation cycles (e.g., 5–10 route/modal cycles) to verify `0` detached-DOM or listener memory leaks. |

---

## 2. Full Live Route, CRUD & Multi-Role RBAC Regression Matrix

Launch separate, isolated browser contexts (never reuse cookies between roles) for every role in the app's authorization matrix ([THREAT-MODEL-AND-ATTACK-SURFACE.md](THREAT-MODEL-AND-ATTACK-SURFACE.md)):

| Context / Worker | Principal | Security + Functional Regression Checks |
| :--- | :--- | :--- |
| `ctx-anon` | Unauthenticated | Every protected page (`/dashboard`, `/staff/*`, `/admin/*`), API (`/api/**`), and Server Action returns `401`/`403` (or redirects **without** leaking private data in SSR HTML or RSC payloads). |
| `ctx-user-a` vs `ctx-user-b` | Two standard users / tenants | **Functional:** Login → Create → Read → Update → Delete → Refresh → Logout works with `0` console/`4xx`/`5xx` errors. **Security:** User A attempting to read/update/delete User B's IDs returns `403`/`404` or empty rows (both app layer and RLS). |
| `ctx-user-vs-staff` | Standard user hitting Staff/Admin | Authenticated standard user navigates directly to `/staff/*`, `/admin/*`, and invokes staff/admin APIs/Server Actions — must be blocked **server-side** (`403`), not merely hidden in UI or redirected in `useEffect`. |
| `ctx-staff-admin` | Staff / Admin | Verifies legitimate admin/staff CRUD flows work cleanly, CSRF/session checks pass, SPA heap stays stable across navigation cycles, and **0 leftover test DB rows** remain after teardown. |

---

## 3. Live Network, Payload, Headers, Storage & Session Checks

- [ ] **Client-Redirect Illusion:** Confirm unauthorized hits to `/staff/*` or `/admin/*` do not leak private data in SSR HTML, RSC payloads, or background `fetch` calls before redirecting.
- [ ] **Over-Fetching & Debug Leaks:** Inspect JSON/RSC payloads for `password_hash`, `mfa_secret`, `reset_token`, `api_key`, `service_role`, or other users' PII; confirm invalid IDs/malformed JSON never return `err.stack` or raw SQL.
- [ ] **Web Storage Hygiene:** Inspect `localStorage` and `sessionStorage` after login for raw secrets, `SUPABASE_SERVICE_ROLE_KEY`, or sensitive tokens.
- [ ] **Security Headers & CORS:** Verify `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options` / `frame-ancestors`, `Referrer-Policy`, `Cache-Control: private, no-store` on private responses, and reject `Origin: https://untrusted.example` with `Access-Control-Allow-Credentials: true`.
- [ ] **Post-Logout Replay & Rate Limiting:** Replay pre-logout session against `/api/*` (must return `401`); verify repeated invalid login/OTP attempts trigger `429` (or confirm fail-closed production config in source).

---

## 4. Promoting Findings & Verified Before/After Quality Gates

1. **Promote `needs_validation`:** Update `docs/reports/findings.json` to `"verdict": "confirmed"` (citing source `file:line` + observed localhost HTTP status/redacted payload) or `"verdict": "rejected"` (citing the live blocking control), and re-validate with `validate-findings.cjs`.
2. **Run B Verified Before & After Quality Gates Table:** After fixing confirmed issues in Run B, record real command output in a **Before Hardening vs. After Hardening** table covering:
   - TypeScript (`tsc --noEmit`) & Lint (`0 warnings, 0 errors`)
   - Unit & Regression Test Suites (`vitest` / `jest` / `node --test`)
   - Live Route & RBAC Integration (`N of N passed, 0 leftover DB rows`)
   - Production Build (`npm run build` — catches `DYNAMIC_SERVER_USAGE` / route build errors)
   - Live Chrome DevTools Verification (Cookies, A11y, LCP, SPA Heap Memory Check)

---

## 5. Multi-Role Swarm Playbook (`/teamwork` / `/swarm`)

When running in an IDE with built-in swarm/teamwork support (e.g., Antigravity `/teamwork` or `/swarm`), split a live localhost audit across **4 parallel workers** while keeping `docs/reports/` strictly parent/coordinator-owned:

| Worker | Scope & Tools | Output Returned to Coordinator |
| :--- | :--- | :--- |
| **`static-auditor`** | `engine-scanner.cjs`, Cloudflare `security-audit/SKILL.md`, and `security-audit-plus/` delta handbooks (variant sweep, fail-open, history, CI/supply chain). | Candidate findings + `coverage-ledger.json` units + `findings-extensions.md` ASVS/CVSS data. |
| **`role-anon`** | Unauthenticated browser context via Chrome DevTools MCP + Playwright against `http://localhost:<port>`. Checks protected routes/APIs/Server Actions (`401`/`403`), SSR/RSC leaks, security headers, and CORS. | Confirmed/rejected unauthenticated findings with HTTP status & redacted response evidence. |
| **`role-user-idor`** | Isolated contexts (`User A`, `User B`) via Playwright + Chrome DevTools (`cookie-debugging`). Tests CRUD regressions, cross-tenant IDOR & Supabase RLS isolation, `Set-Cookie` flags, `localStorage`, and post-logout replay. | Confirmed/rejected tenant-isolation, CRUD & session findings with `0 leftover DB rows` confirmation. |
| **`role-staff-qa`** | Authenticated Staff/Admin context + standard User attempting Staff routes (BFLA), plus Chrome DevTools (`a11y-debugging`, `debug-optimize-lcp`, `memory-leak-debugging`) & Playwright responsive QA ([../frontend-design/docs/ui-ux-audit/PLAYWRIGHT_QA.md](../frontend-design/docs/ui-ux-audit/PLAYWRIGHT_QA.md)) across `320`/`390`/`768`/`1440px`. | Confirmed BFLA/perf/memory findings + ticket-ready `UX-XXX` items for `docs/reports/UI_UX_AUDIT_REPORT.md`. |

**Coordinator Rules:**
- Only the coordinator writes shared files in `docs/reports/` (`REPORT.md`, `FINDINGS-DETAIL.md`, `NEEDS-VALIDATION.md`, `findings.json`, `coverage-ledger.json`, `run-metadata.json`, `findings-extensions.md`, `UI_UX_AUDIT_REPORT.md`).
- Never test against production or real user data — `http://localhost:<port>` with dummy test accounts only.
- Always run `validate-findings.cjs` and `validate-coverage-ledger.cjs` before finishing.

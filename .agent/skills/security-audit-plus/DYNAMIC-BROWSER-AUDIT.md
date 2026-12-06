# Dynamic Localhost Security Audit (Chrome DevTools + Playwright)

> - **Related upstream files:** [../security-audit/VALIDATION-AND-REPORTING.md](../security-audit/VALIDATION-AND-REPORTING.md), [../security-audit/WEB-PROTOCOL-AND-AUTH.md](../security-audit/WEB-PROTOCOL-AND-AUTH.md), [../security-audit/CLIENT-SIDE.md](../security-audit/CLIENT-SIDE.md)
> - **Gap filled:** Adds an opt-in, live **localhost** dynamic security verification workflow pairing **Chrome DevTools** (`list_network_requests`, cookies, storage, headers) and **Playwright** (multi-role isolated browser contexts) to resolve static `needs_validation` items into proven `confirmed` or `rejected` findings.
> - **Origin:** `custom — not from Cloudflare/CodeRabbit`

Static analysis catches code patterns, but **live runtime controls** (actual `Set-Cookie` flags, response headers, CORS, multi-role RBAC enforcement, client-side redirect illusions, and real API/RSC payloads) can only be verified against a running local instance.

---

## Strict Safety Boundary (Mandatory)

- **Opt-In & Localhost Only:** Run ONLY when the user explicitly approves starting/testing the app against a local loopback URL (`http://localhost:<port>` or `http://127.0.0.1:<port>`).
- **Dummy Accounts Only:** Use seeded/local test credentials only (e.g., `user-a@example.test`, `user-b@example.test`, `staff@example.test`). **NEVER** test against production, staging, external services, or real user accounts.
- **Read-Only on Source:** Do not modify application source code during the audit pass.
- **Mandatory Redaction:** Never write real tokens, session cookies, or credentials into `docs/reports/`. Redact all secrets to `first4...last2 (len=N)` plus `file:line` / endpoint path.

---

## 1. Multi-Role Isolated Contexts (RBAC, BFLA & Cross-Tenant IDOR)

Launch separate, isolated browser contexts (never reuse cookies between roles) for every role present in the app's authorization matrix ([THREAT-MODEL-AND-ATTACK-SURFACE.md](THREAT-MODEL-AND-ATTACK-SURFACE.md)):

| Context / Worker | Principal | What to Verify Live |
| :--- | :--- | :--- |
| `ctx-anon` | Unauthenticated | Protected pages (`/dashboard`, `/staff/*`, `/admin/*`), APIs (`/api/**`), and Server Actions return `401`/`403` (or redirect **without** leaking private data in the SSR HTML or RSC payload). |
| `ctx-user-a` vs `ctx-user-b` | Two standard users / tenants | User A attempts to read, update, or delete User B's record IDs via UI routes, REST/RPC endpoints, and Supabase queries. Every cross-tenant request must return `403`/`404` or empty rows (both app layer and RLS). |
| `ctx-user-vs-staff` | Standard user hitting Staff/Admin | Authenticated standard user navigates directly to `/staff/*`, `/admin/*`, and invokes staff-only APIs/Server Actions. Must be blocked **server-side** (`403`), not merely hidden in the navbar or redirected in `useEffect`. |

> **Parallel Execution Tip:** On multi-role apps, you can run `ctx-anon`, `ctx-user-a-b`, and `ctx-staff-admin` in parallel workers (e.g., `/teamwork` or isolated subagents) against `http://localhost:<port>` while keeping `docs/reports/` parent-owned.

---

## 2. Live Network, API & RSC Payload Inspection (Chrome DevTools)

Use Chrome DevTools (`list_network_requests`, response body inspection) or Playwright `page.on("response")` while navigating every core flow:

- [ ] **Client-Redirect Illusion Check:** When an unauthorized user hits `/staff/dashboard` or `/admin`, inspect the raw HTTP `200`/`307` response and every background `fetch`/RSC request — confirm no private data was returned before the client redirected.
- [ ] **Over-Fetching & Sensitive Fields:** Inspect JSON/RSC payloads for `password_hash`, `mfa_secret`, `reset_token`, `api_key`, `service_role`, internal admin notes, or other users' emails/PII.
- [ ] **Error & Debug Leaks:** Submit invalid IDs or malformed JSON to local API routes and verify responses never include `err.stack`, raw SQL queries, or internal host file paths.
- [ ] **Sensitive Response Caching:** Authenticated API/HTML responses returning private data include `Cache-Control: private, no-store` (or equivalent non-shared caching).

---

## 3. Live Cookie & Browser Storage Audit

Inspect real browser state in Chrome DevTools / Playwright (`context.cookies()`, `localStorage`, `sessionStorage`):

- [ ] **Session Cookie Flags:** Every auth/session cookie sets `HttpOnly`, `SameSite=Lax` (or `Strict`), and `Secure` (note if `Secure` is intentionally disabled only on plain `http://localhost` dev — verify production config in source).
- [ ] **No Secrets in Web Storage:** Inspect `localStorage` and `sessionStorage` after login for raw secrets, `SUPABASE_SERVICE_ROLE_KEY`, admin keys, or sensitive PII that any XSS could steal.
- [ ] **Cookie Scope:** Verify `Domain` and `Path` are not overly broad.

---

## 4. Live Security Headers & CORS Verification

Inspect actual HTTP response headers from `http://localhost:<port>` on both HTML pages and `/api/*` routes:

- [ ] **Security Headers:** Check for `Content-Security-Policy` (flag `unsafe-eval` / unrestricted `unsafe-inline` scripts), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (or CSP `frame-ancestors`), `Referrer-Policy`, and `Strict-Transport-Security` (note if HSTS is configured at edge/proxy rather than localhost).
- [ ] **CORS Reflection Check:** Send a local request with `Origin: https://untrusted.example` to `/api/*` endpoints and verify the server does **NOT** reflect `Access-Control-Allow-Origin: https://untrusted.example` alongside `Access-Control-Allow-Credentials: true`.

---

## 5. Session Lifecycle & Abuse Controls

- [ ] **Logout Invalidation:** Log in as a dummy user, capture the session cookie/token name, click Logout, and replay a read against a protected `/api/*` endpoint using the pre-logout session — verify the server rejects it (`401`).
- [ ] **Auth Rate-Limit Check:** Check whether repeated invalid logins/OTPs on local dev trigger `429 Too Many Requests` (if rate limiting is disabled in local dev, check the source config and verify it fails closed in production).

---

## 6. Promoting Findings (`needs_validation` → `confirmed` or `rejected`)

For every static `needs_validation` item tested live against `http://localhost:<port>`:
1. **If boundary violation is observed:** Promote to `"verdict": "confirmed"` in `docs/reports/findings.json` with:
   - Exact source `file:line` (`trace` + `evidence`)
   - Exact localhost endpoint, role context, HTTP status, and redacted response summary (`execution.observed_result`)
   - ASVS 5.0 / CVSS v4.0 metadata recorded in `docs/reports/FINDINGS-DETAIL.md` and `docs/reports/findings-extensions.md`
2. **If live control blocks the path AND source confirms it:** Mark `"verdict": "rejected"` with the exact observed evidence in `reason`.
3. **Re-validate:** Run `node <skills-dir>/security-audit/validate-findings.cjs docs/reports/findings.json` so Run B's guards pass cleanly.

---

## 7. Multi-Role Swarm Playbook (`/teamwork` / `/swarm`)

When running in an IDE with built-in swarm/teamwork support (e.g., Antigravity `/teamwork` or `/swarm`), split a live localhost audit across **4 parallel workers** while keeping `docs/reports/` strictly parent/coordinator-owned:

| Worker | Scope & Tools | Output Returned to Coordinator |
| :--- | :--- | :--- |
| **`static-auditor`** | `engine-scanner.cjs`, Cloudflare `security-audit/SKILL.md`, and `security-audit-plus/` delta handbooks (variant sweep, fail-open, history, CI/supply chain). | Candidate findings + `coverage-ledger.json` units + `findings-extensions.md` ASVS/CVSS data. |
| **`role-anon`** | Unauthenticated browser context via Chrome DevTools + Playwright against `http://localhost:<port>`. Checks protected routes/APIs/Server Actions (`401`/`403`), SSR/RSC payload leaks, security headers, and CORS reflection. | Confirmed/rejected unauthenticated findings with HTTP status & redacted response evidence. |
| **`role-user-idor`** | Two isolated contexts (`User A`, `User B`) via Playwright + Chrome DevTools. Tests cross-tenant IDOR & Supabase RLS isolation, `Set-Cookie` flags (`HttpOnly`/`Secure`/`SameSite`), `localStorage`/`sessionStorage` secrets, and post-logout session replay. | Confirmed/rejected tenant-isolation & session findings with exact endpoints and redacted proof. |
| **`role-staff-qa`** | Authenticated Staff/Admin context + standard User attempting Staff routes (BFLA check), plus live Playwright responsive QA ([../frontend-design/docs/ui-ux-audit/PLAYWRIGHT_QA.md](../frontend-design/docs/ui-ux-audit/PLAYWRIGHT_QA.md)) across `320`/`390`/`768`/`1440px`, keyboard focus, and zero console/network errors. | Confirmed BFLA findings + ticket-ready `UX-XXX` items for `docs/reports/UI_UX_AUDIT_REPORT.md`. |

**Coordinator Rules:**
- Only the coordinator writes shared files in `docs/reports/` (`REPORT.md`, `FINDINGS-DETAIL.md`, `NEEDS-VALIDATION.md`, `findings.json`, `coverage-ledger.json`, `run-metadata.json`, `findings-extensions.md`, `UI_UX_AUDIT_REPORT.md`).
- Never test against production or real user data — `http://localhost:<port>` with dummy test accounts only.
- Always run `validate-findings.cjs` and `validate-coverage-ledger.cjs` before finishing.

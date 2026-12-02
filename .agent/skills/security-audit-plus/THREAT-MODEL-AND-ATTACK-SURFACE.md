# Threat Model & Attack Surface

> - **Related upstream files:** [../security-audit/RECONNAISSANCE.md](../security-audit/RECONNAISSANCE.md), [../security-audit/DATA-ISOLATION-AND-LIFECYCLE.md](../security-audit/DATA-ISOLATION-AND-LIFECYCLE.md)
> - **Gap filled:** Adds a concrete STRIDE-per-boundary table and multi-tenant Role × Resource × Action authorization matrix with tenant-isolation grep hints on top of upstream reconnaissance.
> - **Origin:** `custom — not from Cloudflare/CodeRabbit`

Run this structured threat model before hunting so every finding maps to a real asset, trust boundary, and unauthorized principal.

---

## 1. Asset & Entry-Point Inventory

Identify directly from repository manifests, routes, schemas, and configs (never guess):

- **Assets:** User credentials/sessions, PII, financial/billing records, tenant-private tables, signing/API keys, admin controls, file storage buckets, CI/CD release tokens.
- **Entry Points:** Public web routes, authenticated API/REST/GraphQL/tRPC endpoints, Next.js Server Actions, webhook receivers, WebSocket/Realtime channels, cron/queue workers, OAuth/SSO callbacks, mobile deep links, file uploads, LLM prompt/tool inputs.
- **Trust Boundaries:**
  1. Unauthenticated internet → Edge/Proxy/App server
  2. Authenticated user (Tenant A) → Multi-tenant data store / Tenant B resources
  3. Standard user → Admin / Staff / Billing / Moderation functions
  4. Client/Browser/Mobile bundle → Server-only secrets & privileged APIs
  5. Third-party webhook / OAuth / LLM output → Internal state & tool execution

---

## 2. STRIDE per Trust Boundary

Evaluate each boundary against STRIDE and tie every threat to concrete code files:

| STRIDE Threat | Boundary Question | Example Code Check |
| :--- | :--- | :--- |
| **S**poofing | Can an attacker impersonate another user, tenant, or webhook sender? | Missing `getUser()`, `jwt.decode()`, unsigned webhooks, `user_metadata` role trust. |
| **T**ampering | Can untrusted input modify unauthorized fields, records, or SQL/HTML? | Mass assignment, missing RLS `WITH CHECK`, SQL/NoSQL injection, XSS. |
| **R**epudiation | Are security-critical mutations (auth, role changes, billing, deletes) logged with actor + timestamp? | Missing audit trail on admin/financial actions; spoofable `X-Forwarded-For` in logs. |
| **I**nformation Disclosure | Can unauthorized principals read secrets, PII, or cross-tenant rows? | IDOR/BOLA, `SELECT *` leaking hashes, open buckets, stack traces, `NEXT_PUBLIC_*` secrets. |
| **D**enial of Service | Can unauthenticated/low-privilege actors exhaust CPU, memory, DB, or quota? | Missing rate limits, unbounded pagination, ReDoS, unthrottled AI/email/SMS endpoints. |
| **E**levation of Privilege | Can a lower-privilege principal invoke admin/internal actions? | Missing role checks (BFLA), `SECURITY DEFINER` SQL functions, SSRF to metadata/internal services. |

---

## 3. Authorization Matrix (Role × Resource × Action)

Build this table from the actual codebase before testing access control. Every `Deny` cell is a testable invariant; any reachable path violating it is an authorization finding.

| Resource | Anonymous | User (Self / Tenant A) | User (Other / Tenant B) | Admin / Staff | Enforcement Point(s) |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Public catalog / marketing | Read | Read | Read | CRUD | Public route / RLS `SELECT` |
| User profile / settings | Deny | Read / Update | **Deny** | Read / Update | Handler `user.id` + RLS `auth.uid() = id` |
| Tenant records (orders, docs) | Deny | CRUD (own tenant) | **Deny** | Tenant Admin CRUD | Membership check + RLS `tenant_id` |
| Private storage objects | Deny | Signed URL (own) | **Deny** | Admin | Storage bucket RLS policy |
| Admin / billing / audit logs | Deny | **Deny** | **Deny** | Read / Write | Server-verified role claim / DB table |

### Tenant-Isolation Checks
- [ ] Every multi-tenant query scopes by `tenant_id` / `org_id` derived from the **authenticated server session**, never from a client-supplied body/query parameter without membership verification.
- [ ] Both direct object IDs (`GET /api/invoices/:id`) and nested/bulk endpoints (`POST /api/invoices/export`, batch updates) enforce tenant ownership.
- [ ] Background jobs, exports, caches, and search indexes partition keys by `tenant_id`.

---

## Grep / Regex Hints

```bash
# Discover API routes, Server Actions, and middleware
rg --files -g '*route.*' -g '*middleware.*' -g '*proxy.*' -g '*action*'

# Find client-supplied tenant/user IDs used in queries
rg -n '(req\.body|req\.query|req\.params|searchParams)\.(userId|user_id|orgId|org_id|tenantId|tenant_id)' src/ app/
```

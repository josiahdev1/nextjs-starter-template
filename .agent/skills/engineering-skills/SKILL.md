---
name: engineering-skills
description: "Cross-cutting software architecture, Server/Client boundaries, input validation, testing strategy, CI/CD, and code quality standards. Use for system design, refactoring, test architecture, or release engineering across any stack."
metadata:
  author: "Josiah Danielle Gallenero (Josiah)"
---

# Engineering & Build-Time Security Rules

## When to Use
Load this skill when designing application architecture, implementing or reviewing auth/authorization boundaries, writing migrations, adding tests, or fixing confirmed security vulnerabilities across any web, backend, or mobile stack.

---

## Core Stack-Neutral Rules
1. **Default to the server:** Keep business logic, authorization, database queries, and secrets on the server; never pass sensitive server-only objects across a client serialization boundary.
2. **Validate every boundary server-side:** Parse and coerce all request bodies, query params, path params, headers, and webhook payloads with strict server-side schemas (Zod, Pydantic, FormRequest, FluentValidation). Treat client-side validation as UX only.
3. **Separate transport from domain:** Keep route handlers, controllers, and Server Actions thin (auth, validation, response mapping); place business rules and transactions in testable service modules.
4. **Fail closed:** Deny access by default when auth, permissions, or configuration are missing or ambiguous.
5. **Make writes idempotent where retried:** Use idempotency keys and atomic transactions for payments, bookings, and webhook consumers.
6. **Eliminate N+1 queries:** Batch, join, or eager-load related records; never run per-row queries inside loops.
7. **Bound all reads and inputs:** Paginate list endpoints (prefer cursor/keyset pagination for large tables) and enforce request size and query limits.
8. **Keep changes minimal and reversible:** Prefer the smallest effective diff that enforces the invariant without unrelated refactors.
9. **Never swallow errors silently:** Handle failures explicitly with structured error types and actionable diagnostics.

---

## Security Boundaries
*(Canonical build-time security rules for all skills in this repository.)*

- **Authentication on every protected entrypoint:** Authenticate every private Route Handler, API controller, and Server Action server-side. **Server Actions are public POST endpoints** and must perform their own authentication and authorization—never assume UI gating protects them.
- **Verified session checks:** In Supabase SSR, call `await supabase.auth.getUser()` on the server rather than trusting unverified `getSession()` cookies.
- **Session logout scope:** Use default or `local` logout (`supabase.auth.signOut({ scope: "local" })`) for normal single-device sign-out; reserve `signOut({ scope: "global" })` for explicit "sign out everywhere" actions or credential compromise (it revokes sessions on all devices).
- **Authorization & IDOR/BOLA prevention:** Verify resource ownership and tenant scope on every read and write using trusted server/DB roles or `app_metadata`—never trust client-supplied user IDs or user-editable `user_metadata`.
- **CSRF protection:** Rely on built-in origin checks for Next.js Server Actions, and enforce explicit CSRF tokens or `Origin`/`Sec-Fetch-Site` verification on custom cookie-authenticated Route Handlers and traditional server endpoints.
- **Secret quarantine:** Prefix only public, non-secret values with `NEXT_PUBLIC_*` / `VITE_*` / `PUBLIC_*`. Never import `SUPABASE_SERVICE_ROLE_KEY`, webhook signing secrets, or admin credentials into client components or mobile bundles (enforce `import "server-only"` where supported).
- **Injection prevention:** Use parameterized SQL queries or typed ORMs exclusively—never interpolate user input into `DB::raw`, `queryRawUnsafe`, `sequelize.query`, or NoSQL operator objects.
- **Row-Level Security (Postgres/Supabase):** Enable RLS on every exposed table with explicit `USING` and `WITH CHECK` policies (paired with `TO authenticated` and `(select auth.uid())`); avoid `USING (true)` on sensitive tables and `SECURITY DEFINER` bypasses.
- **XSS, open redirects & SSRF:** Avoid `dangerouslySetInnerHTML` and `javascript:` URLs; restrict `next`/`redirectTo` targets to relative paths starting with `/` (rejecting `//` and external origins); block outbound server fetches to private/metadata IPs (`169.254.169.254`, RFC1918).
- **Rate limiting:** Protect authentication, OTP, search, webhook, and write endpoints with bounded rate limits.

---

## Data & Migrations
- **Migration files only:** Always write ordered, reversible migration files locally (`supabase migration new`, Prisma, Drizzle, Laravel, Alembic, EF Core). **Never** apply migrations or alter RLS/policies directly against a live database.
- **Expand/contract for breaking changes:** Add new columns/tables first, backfill and deploy dual-read/write code, then drop legacy columns in a later release.
- **Index intentionally:** Index foreign keys and frequent filter/sort columns; use `EXPLAIN ANALYZE` before guessing at query fixes.

---

## Error Handling & Logging
- **Sanitized client errors:** Return generic, structured error messages to clients—never expose stack traces, raw SQL errors, or internal host paths.
- **Zero secrets in logs:** Emit structured logs with correlation IDs and redact tokens, cookies, API keys, passwords, and sensitive PII.

---

## Dependencies
- Commit lockfiles (`package-lock.json`, `pnpm-lock.yaml`, `composer.lock`, `poetry.lock`) and pin security-critical packages.
- Check dependency advisories (`npm audit`, `composer audit`, `pip-audit`) before merging and upgrade vulnerable transitive packages cleanly.

---

## Testing & Definition of Done
- **Baseline first:** Record existing lint, typecheck, test, and build results before making changes, then compare against that baseline afterward.
- **Never weaken checks:** Never disable lint rules, loosen `tsconfig` strictness, or skip/delete tests to make CI green. Report pre-existing or unfixable failures transparently.
- **Test security boundaries:** Add or update unit/integration tests covering authentication, authorization (IDOR/RBAC), input validation, and a regression test for every fixed bug or vulnerability.

---

## Short Stack Notes
- **Next.js + Supabase:** Use React Server Components by default, `@supabase/ssr` with `getUser()`, `import "server-only"` for service-role clients, and Zod in every Server Action/Route Handler.
- **Laravel (PHP):** Validate with `FormRequest`, authorize via Policies/Gates, avoid `DB::raw` with untrusted input, and keep `$fillable` explicit to prevent mass assignment.
- **FastAPI (Python):** Enforce Pydantic request/response models (never return ORM objects directly with sensitive fields), inject auth/RBAC via `Depends`, and use parameterized SQLAlchemy queries.
- **ASP.NET Core (.NET):** Apply `[Authorize]` + resource-based `IAuthorizationService` handlers, bind explicit DTOs (never EF entities directly), and enforce anti-forgery tokens on cookie endpoints.

---

## Related Skills
- Master Router: [../SKILL.md](../SKILL.md)
- Web & Backend Engineering: [../web-backend-engineering/SKILL.md](../web-backend-engineering/SKILL.md)
- Mobile Engineering: [../mobile-engineering/SKILL.md](../mobile-engineering/SKILL.md)
- Frontend UI & Design Systems: [../frontend-design/SKILL.md](../frontend-design/SKILL.md)
- Supabase Platform & Postgres: [../supabase/SKILL.md](../supabase/SKILL.md), [../supabase-postgres-best-practices/SKILL.md](../supabase-postgres-best-practices/SKILL.md)
- Defensive Security Audit: [../security-audit/SKILL.md](../security-audit/SKILL.md)
- GitHub PR & Design Doc Workflows: [../github-writing-templates/SKILL.md](../github-writing-templates/SKILL.md)

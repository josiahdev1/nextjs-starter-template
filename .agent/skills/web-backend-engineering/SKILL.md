---
name: web-backend-engineering
description: "Backend and API engineering rules for REST/RPC/GraphQL services, auth/sessions, caching, rate limiting, queues, and SQL/NoSQL data access across Node/NestJS, Laravel, Django/FastAPI, ASP.NET Core, and web server routes."
metadata:
  author: "Josiah Danielle Gallenero (Josiah)"
---

# Web & Backend Engineering Skill

Backend-specific engineering rules for **REST, RPC, and GraphQL APIs**, server runtimes (**Node.js/Express/NestJS, Laravel/PHP, Python/FastAPI/Django, ASP.NET Core, Next.js Route Handlers/Server Actions**), and **PostgreSQL / MySQL / MongoDB / SQLite** services.

> For canonical build-time security rules (auth verification, IDOR/BOLA, CSRF, open redirects, SSRF, secret quarantine, SQL parameterization, validation, and migrations), follow [../engineering-skills/SKILL.md](../engineering-skills/SKILL.md).

---

## 1. API Contracts & Service Boundaries
- **Explicit DTOs & Schemas:** Validate request bodies, query params, path params, and webhooks at the API edge and map responses through explicit DTOs so internal fields are never leaked.
- **Consistent Envelopes & Status Codes:** Return predictable HTTP status codes (`400`/`422` validation, `401` unauthenticated, `403` forbidden, `404` not found, `409` conflict, `429` rate-limited) with sanitized error payloads.
- **Idempotency & Versioning:** Require idempotency keys on non-idempotent side-effecting writes (payments, emails, order creation) and preserve backward compatibility across API versions.

---

## 2. Databases, Pagination & Connection Pooling
- Follow canonical SQL/NoSQL parameterization, N+1 prevention, and migration rules in [../engineering-skills/SKILL.md](../engineering-skills/SKILL.md) (and [../supabase-postgres-best-practices/SKILL.md](../supabase-postgres-best-practices/SKILL.md) for Postgres).
- Enforce `NOT NULL`, unique constraints, foreign keys, and check constraints at the database layer.
- Use cursor/keyset pagination for large collections and configure bounded connection pools and statement/idle timeouts.

---

## 3. Backend Security Controls
- **CORS:** Configure explicit origin allowlists; never combine `Access-Control-Allow-Origin: *` with `Access-Control-Allow-Credentials: true`.
- **Session Cookies:** Set `HttpOnly`, `Secure`, and `SameSite=Lax` (or `Strict`) on all session cookies.
- **File Uploads:** Store uploads in isolated object storage (never local web-served directories), validate MIME types/magic bytes and size limits, and serve private assets via short-lived signed URLs.

---

## 4. Caching, Rate Limiting, Queues & Observability
- **Caching Strategy:** Cache read-heavy, bounded data at the right layer (HTTP `Cache-Control`/ETag, CDN, Redis) with explicit invalidation keys/tags—never cache personalized or private responses in shared caches.
- **Rate Limiting:** Protect auth, OTP, search, webhook, and write endpoints with sliding-window or token-bucket limits (Redis/Upstash/edge WAF) and strict body-size caps.
- **Background Jobs & Queues:** Offload slow work (emails, PDF/image processing, webhooks, reports) to durable queues (BullMQ, Laravel Queues, Celery, Hangfire, Inngest, `pg_cron`) with exponential backoff, dead-letter queues, and idempotent consumers.
- **Observability:** Emit structured JSON logs with request correlation IDs (redacting secrets/PII) and expose liveness/readiness health endpoints.

---

## Related Skills
- Master Router: [../SKILL.md](../SKILL.md)
- Canonical Engineering & Security Rules: [../engineering-skills/SKILL.md](../engineering-skills/SKILL.md)
- Mobile Engineering: [../mobile-engineering/SKILL.md](../mobile-engineering/SKILL.md)
- Supabase Platform & Postgres Best Practices: [../supabase/SKILL.md](../supabase/SKILL.md), [../supabase-postgres-best-practices/SKILL.md](../supabase-postgres-best-practices/SKILL.md)
- Defensive Security Audit: [../security-audit/SKILL.md](../security-audit/SKILL.md)
- GitHub PR & Design Doc Workflows: [../github-writing-templates/SKILL.md](../github-writing-templates/SKILL.md)

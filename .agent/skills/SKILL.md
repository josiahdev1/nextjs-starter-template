---
name: josiah-dev-skills
description: "Entry-point router for Josiah Dev Skills. Load this first on any web, mobile, backend, full-stack, or security audit task to detect the project stack and route on demand to the right specialized sub-skill."
metadata:
  author: "Josiah Danielle Gallenero (Josiah)"
  repository: "https://github.com/josiahdev1/skills"
---

# Josiah Dev Skills (`josiah-dev-skills`) — Master Orchestrator

> **Maintainer:** Josiah Danielle Gallenero (**Josiah**) · **Repository:** `https://github.com/josiahdev1/skills`

This repository is a unified, local-first suite of agent skills for **all web development, mobile development, backend/API engineering, database/Supabase optimization, GitHub workflows, and defensive security auditing** across modern tech stacks (**Next.js, React, Vue, Svelte, Laravel/PHP, Node.js/Express/NestJS, Python/FastAPI/Django, ASP.NET Core, React Native/Expo, Flutter, iOS/Android, PostgreSQL, MySQL, MongoDB, and Supabase**).

**Load on demand:** Read this routing guide first, then read **only the sub-skills needed for the current phase** rather than loading every skill upfront.

**Context-Budget Rule:** For medium or large codebases, audit in focused chunks by area (e.g., auth/sessions, APIs/Server Actions, database/RLS, frontend/mobile UI, config/dependencies) and track completed vs. pending units in `coverage-ledger.json` so work can pause and resume cleanly across sessions without losing coverage.

> **Conditional Supabase Activation:** Load `supabase`, `supabase-postgres-best-practices`, and `supabase-realtime-data` **automatically whenever the target project uses Supabase** (e.g., `@supabase/supabase-js`, `@supabase/ssr`, `supabase/config.toml`, or Supabase env vars). They are **never required** on non-Supabase projects.

## Grounded Stack Detection

Inspect repository manifests directly—never guess the stack from memory. For **monorepos** (`package.json` `workspaces`, `pnpm-workspace.yaml`, `turbo.json`, `nx.json`, `apps/*`, `packages/*`), run detection **per workspace/package** and map each workspace to its own stack.

| Signal File / Pattern | Detected Stack / Capability |
| :--- | :--- |
| `package.json` (`next`, `react`, `vue`, `svelte`, `@nestjs/core` / `nestjs`, `express`, `expo`, `react-native`) | Next.js, React, Vue, Svelte, NestJS, Express, Expo, or React Native |
| `composer.json` (`laravel/framework`) | Laravel (PHP) |
| `pyproject.toml`, `requirements.txt` (`django`, `fastapi`) | Django or FastAPI (Python) |
| `*.csproj` (`Microsoft.NET.Sdk.Web`, `Microsoft.AspNetCore.*`) | ASP.NET Core (.NET) |
| `pubspec.yaml` (`flutter`) | Flutter (Dart / Mobile) |
| `app.json`, `eas.json` (`expo`) | Expo (React Native / Mobile) |
| `supabase/config.toml`, `@supabase/*` dependencies, Supabase env vars (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) | Supabase (Postgres / Auth / RLS / Storage / Realtime) |

**Mandatory Report Header:** Every `docs/reports/REPORT.md` MUST begin with a `## Detected Stack` section listing each detected stack (and each workspace/package in a monorepo) alongside exact evidence file paths (e.g., `apps/web/package.json`, `supabase/config.toml`).

## Two-Phase Audit & Remediation Flow

### Run A — Audit & Reports Only (Read-Only on Source Code)
1. **Auto-Detect Stack**: Inspect the workspace directly to detect whether it is web, mobile, backend, or full-stack (and whether Supabase is used), then load sub-skills on demand for each phase from the routing matrix below.
2. **Prepare `docs/reports/`**: Add `docs/reports/` to the target project's `.gitignore` and verify it is ignored (`git check-ignore docs/reports/`).
3. **Security Audit (`docs/reports/`)**: Run the read-only scanner (`node security-audit/engine-scanner.cjs <target-dir>`) and full security audit using [security-audit/SKILL.md](security-audit/SKILL.md). Never execute target code unless a no-network, read-only sandbox is available; otherwise record the blocker as `needs_validation`. Write `docs/reports/REPORT.md` (starting with `## Detected Stack`), `docs/reports/FINDINGS-DETAIL.md`, and `docs/reports/NEEDS-VALIDATION.md`.
4. **Report-Only UI/UX Audit (`docs/reports/UI_UX_AUDIT_REPORT.md`)**: Run `node frontend-design/scripts/ui-ux-scan.cjs <target-dir>`, verify candidates in source, complete [frontend-design/docs/ui-ux-audit/CHECKLIST.md](frontend-design/docs/ui-ux-audit/CHECKLIST.md), and write `docs/reports/UI_UX_AUDIT_REPORT.md` using [frontend-design/docs/ui-ux-audit/REPORT_TEMPLATE.md](frontend-design/docs/ui-ux-audit/REPORT_TEMPLATE.md) **strictly without modifying any UI/UX, layout, or styling code**.

### Run B — Fix Confirmed Security Issues Only (After Reviewing Run A)
1. **Preconditions & Baseline**: If `docs/reports/` is missing, stop and instruct the user to run Run A first. Create a dedicated git branch and record a baseline of the project's existing lint, typecheck, test, and build results before editing any code.
2. **Fix Confirmed Findings Only**: Read `docs/reports/REPORT.md` and `docs/reports/FINDINGS-DETAIL.md`. Fix **only** confirmed security vulnerabilities cleanly (never auto-fix `needs_validation`, never apply migrations or RLS changes to a live database, no visual/styling changes except minimal security-required component edits such as XSS fixes). Commit each fix separately with a regression test.
3. **Verify Against Baseline**: Re-run the project's lint, typecheck, test, and build tooling and compare against the recorded baseline; never weaken lint rules, loosen types, or skip/delete tests. Report fixed security issues, any pre-existing/unfixable verification failures, and the UI/UX issues from `docs/reports/UI_UX_AUDIT_REPORT.md`.

---

## Skill Routing Matrix

| Task / Trigger | Primary Skill | Companion Skills |
| :--- | :--- | :--- |
| Universal full-stack engineering, architecture, Server/Client boundaries, API security, Zod/schema validation, RBAC, secrets, redirects, CI/CD, testing | [engineering-skills/SKILL.md](engineering-skills/SKILL.md) | [web-backend-engineering/SKILL.md](web-backend-engineering/SKILL.md), [security-audit/SKILL.md](security-audit/SKILL.md) |
| Multi-stack web & backend APIs (Next.js, React, Vue, Svelte, Laravel/PHP, Node/NestJS, Python/FastAPI, ASP.NET Core, REST/RPC/GraphQL, SQL/MySQL/Postgres/MongoDB, auth/sessions, caching, queues, rate limiting) | [web-backend-engineering/SKILL.md](web-backend-engineering/SKILL.md) | [engineering-skills/SKILL.md](engineering-skills/SKILL.md), [security-audit/SKILL.md](security-audit/SKILL.md) |
| Mobile apps (React Native / Expo, Flutter, iOS, Android, offline/local state, Keychain/Keystore, deep links, camera/GPS/permissions, hardware APIs, 60/120fps performance, release builds) | [mobile-engineering/SKILL.md](mobile-engineering/SKILL.md) | [frontend-design/SKILL.md](frontend-design/SKILL.md), [security-audit/SKILL.md](security-audit/SKILL.md) |
| UI/UX architecture, responsive web & mobile layouts, WCAG accessibility, design tokens, Tailwind CSS v4 (OKLCH), `shadcn/ui`, report-only UI/UX checker (`frontend-design/scripts/ui-ux-scan.cjs`) | [frontend-design/SKILL.md](frontend-design/SKILL.md) | [engineering-skills/SKILL.md](engineering-skills/SKILL.md), [mobile-engineering/SKILL.md](mobile-engineering/SKILL.md), [frontend-design/docs/ui-ux-audit/README.md](frontend-design/docs/ui-ux-audit/README.md) |
| Defensive security reviews, vulnerability hunting, pen-test workflow, service-role quarantine scan, `findings.json` / `coverage-ledger.json` validation, `needs_validation` tracking, `docs/` audit reports | [security-audit/SKILL.md](security-audit/SKILL.md) | [engineering-skills/SKILL.md](engineering-skills/SKILL.md), [web-backend-engineering/SKILL.md](web-backend-engineering/SKILL.md), [supabase/SKILL.md](supabase/SKILL.md) |
| Supabase Auth (`@supabase/ssr`, cookies, `getUser()`, JWT claims), Storage policies, CLI/MCP workflows, migrations, debugging Supabase errors | [supabase/SKILL.md](supabase/SKILL.md) | [supabase-postgres-best-practices/SKILL.md](supabase-postgres-best-practices/SKILL.md) |
| Postgres schema design, migrations, RLS (`USING` / `WITH CHECK`), FK/composite/partial indexes, N+1 queries, pagination, connection pooling, transactions, `EXPLAIN ANALYZE` | [supabase-postgres-best-practices/SKILL.md](supabase-postgres-best-practices/SKILL.md) | [supabase/SKILL.md](supabase/SKILL.md) |
| Supabase Realtime (`postgres_changes`, Broadcast, Presence), authorized channel/subscription filters, SSR client helpers, reconnect & fallback handling | [supabase-realtime-data/SKILL.md](supabase-realtime-data/SKILL.md) | [supabase/SKILL.md](supabase/SKILL.md), [supabase-postgres-best-practices/SKILL.md](supabase-postgres-best-practices/SKILL.md) |
| Drafting PR descriptions, TDDs/RFCs/design docs, bug reports, feature requests, engineering tickets, or `.github/` issue/PR templates | [github-writing-templates/SKILL.md](github-writing-templates/SKILL.md) | [github-stacked-prs/SKILL.md](github-stacked-prs/SKILL.md) |
| Splitting large changes into small, dependent stacked PRs using `gh-stack` | [github-stacked-prs/SKILL.md](github-stacked-prs/SKILL.md) | [github-writing-templates/SKILL.md](github-writing-templates/SKILL.md) |

---

## Canonical Rule Sources
- **Build-time engineering & security rules** (auth/session verification, IDOR/BOLA, secret quarantine, input validation, SQL/SSRF/open-redirect/XSS/CSRF defenses, RLS, N+1, migrations): [engineering-skills/SKILL.md](engineering-skills/SKILL.md).
- **Audit-time security checklist & scanners**: [security-audit/SKILL.md](security-audit/SKILL.md).

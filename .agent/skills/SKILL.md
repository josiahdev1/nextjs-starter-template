---
name: josiah-dev-skills
description: "Entry-point router for Josiah Dev Skills. Load this first on any web, mobile, backend, full-stack, or security audit task to detect the project stack and route on demand to the right specialized sub-skill."
metadata:
  author: "Josiah Danielle Gallenero (Josiah)"
  repository: "https://github.com/josiahdev1/josiah-dev-skills"
---

# Josiah Dev Skills (`josiah-dev-skills`) — Master Orchestrator

> **Maintainer:** Josiah Danielle Gallenero (**Josiah**) · **Repository:** `https://github.com/josiahdev1/josiah-dev-skills`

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
| `wrangler.toml`, `wrangler.jsonc` | Cloudflare Workers / Pages |
| `supabase/config.toml`, `@supabase/*` dependencies, Supabase env vars (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) | Supabase (Postgres / Auth / RLS / Storage / Realtime) |

**Mandatory Report Header:** Every `docs/reports/REPORT.md` MUST begin with a `## Detected Stack` section listing each detected stack (and each workspace/package in a monorepo) alongside exact evidence file paths (e.g., `apps/web/package.json`, `supabase/config.toml`).

## Recommended Audit & Review Order

1. **Target & Authorization Gate (`local` + owner-authorized `live`)** ([security-audit-plus/AUTHORIZED-DUAL-TARGET-PENTEST.md](security-audit-plus/AUTHORIZED-DUAL-TARGET-PENTEST.md))
2. **Threat Model & Attack Surface** ([security-audit-plus/THREAT-MODEL-AND-ATTACK-SURFACE.md](security-audit-plus/THREAT-MODEL-AND-ATTACK-SURFACE.md))
3. **Static Read-Only Scan** (`node security-audit/engine-scanner.cjs <target-dir>` alongside `launchgate scan <target-dir> --format json` via [launchgate/SKILL.md](launchgate/SKILL.md) when locally installed/built)
4. **Cloudflare 6-Phase Security Audit** ([security-audit/SKILL.md](security-audit/SKILL.md) — treated as one module alongside route-tier, Supabase, GitHub/history, and app-surface checks)
5. **Delta Security Passes** ([security-audit-plus/VARIANT-ANALYSIS.md](security-audit-plus/VARIANT-ANALYSIS.md), [INSECURE-DEFAULTS.md](security-audit-plus/INSECURE-DEFAULTS.md), [DIFFERENTIAL-AND-HISTORY.md](security-audit-plus/DIFFERENTIAL-AND-HISTORY.md), [SUPPLY-CHAIN-AND-CI.md](security-audit-plus/SUPPLY-CHAIN-AND-CI.md), [STANDARDS-AND-FALSE-POSITIVE-GATE.md](security-audit-plus/STANDARDS-AND-FALSE-POSITIVE-GATE.md))
6. **Dual-Target Dynamic & Regression Verification (`local` + Opt-In Owner-Authorized `live`)** ([security-audit-plus/DYNAMIC-BROWSER-AUDIT.md](security-audit-plus/DYNAMIC-BROWSER-AUDIT.md) — full privilege-tier route enumeration, Supabase RLS/key/storage/RPC checks, safe SQLi/app-surface checks, Chrome DevTools MCP + Playwright in headed/headless mode, `0 leftover DB rows`)
7. **Opt-In CodeRabbit CLI Review** (synced [`coderabbitai/skills`](https://github.com/coderabbitai/skills); human opt-in + pre-flight secret gate required; default NO)
8. **Report-Only UI/UX & Live Playwright Responsive QA** ([frontend-design/SKILL.md](frontend-design/SKILL.md) + [frontend-design/docs/ui-ux-audit/PLAYWRIGHT_QA.md](frontend-design/docs/ui-ux-audit/PLAYWRIGHT_QA.md)) and **QA Handoff** (CodeRabbit Verify `@coderabbitai verify` on PR + manual checklist for unverified viewport/keyboard/RLS items)

## Two-Phase Audit & Remediation Flow

> **Zero-Extra-Slash-Command Activation (`v3.1.1`):** Once synced globally (`node scripts/sync-global-skills.cjs`), invoke **`/josiah-audit`** (Run A) or **`/josiah-fix`** (Run B) directly — no copy-pasting and no extra `/chrome-devtools` or `/swarm` chips needed. Reading `SKILL.md`, `josiah-audit/SKILL.md`, or `josiah-fix/SKILL.md` **explicitly authorizes** the agent to auto-load installed Chrome DevTools skills (`chrome-devtools`, `cookie-debugging`, `a11y-debugging`, `debug-optimize-lcp`, `memory-leak-debugging`, `troubleshooting`) and `playwright`, and to call the `swarm` tool whenever you approve parallel multi-role live localhost verification.

### Run A — Audit & Reports Only (Read-Only on Source Code)
1. **Auto-Detect Stack & Confirm Targets**: Inspect the workspace directly to detect web, mobile, backend, full-stack, and Supabase stacks, then load sub-skills on demand from the routing matrix below. Record the `local` target (`http://127.0.0.1:<port>`) and optional `live` target in `docs/reports/run-metadata.json`; require explicit user ownership/authorization confirmation before any `live` probe runs.
2. **Prepare `docs/reports/`**: Add `docs/reports/` to the target project's `.gitignore` and verify it is ignored (`git check-ignore docs/reports/`).
3. **Security Audit (`docs/reports/`)**: Run the read-only scanner (`node security-audit/engine-scanner.cjs <target-dir>`), execute the Cloudflare 6-phase audit ([security-audit/SKILL.md](security-audit/SKILL.md)), apply the delta handbooks in [security-audit-plus/GAP-MATRIX.md](security-audit-plus/GAP-MATRIX.md), and follow [security-audit-plus/AUTHORIZED-DUAL-TARGET-PENTEST.md](security-audit-plus/AUTHORIZED-DUAL-TARGET-PENTEST.md) for full privilege-tier route enumeration, Supabase RLS/key/storage/RPC checks, GitHub/history & web-exposure secret sweeps, and non-destructive SQLi/app-surface checks. Write `docs/reports/REPORT.md` (starting with `## Detected Stack` and `## Targets Tested`), `FINDINGS-DETAIL.md`, `NEEDS-VALIDATION.md`, `findings.json`, `coverage-ledger.json`, `run-metadata.json`, and `findings-extensions.md` (for ASVS 5.0 / CVSS v4.0 / variant groups without altering `report-schema.json`).
4. **Opt-In CodeRabbit Review (Default: NO)**: Ask the user a yes/no question before sending any code to CodeRabbit. If opted in, run the secret scan first and refuse to proceed if any secret is found. Never install the CLI, run `coderabbit auth login`, or handle tokens. Write `docs/reports/CODE_REVIEW_REPORT.md` only if CodeRabbit ran and did not return `review_skipped`.
5. **Report-Only UI/UX Audit & QA Handoff**: Run `node frontend-design/scripts/ui-ux-scan.cjs <target-dir>`, write `docs/reports/UI_UX_AUDIT_REPORT.md` without modifying UI code, and print a QA handoff checklist (including `@coderabbitai verify` and noting viewport/keyboard/RLS checks as unverified in CodeRabbit Verify).

### Run B — Fix Confirmed Security Issues Only (After Reviewing Run A)
1. **Preconditions & Baseline**: If `docs/reports/findings.json` or `docs/reports/REPORT.md` is missing, stop and instruct the user to run Run A first. Validate `findings.json` and `coverage-ledger.json`, create a dedicated local git branch, and record a baseline of lint, typecheck, test, and build results before editing.
2. **Fix Confirmed Findings Only**: Fix **only** `confirmed` vulnerabilities (never auto-fix `needs_validation` or `rejected`, never apply live DB migrations, no visual/styling changes except minimal security-required edits). Commit each fix separately with a regression test.
3. **Verify & Handoff**: Re-run lint, typecheck, tests, and build against the baseline. Print the `@coderabbitai verify` PR comment and `coderabbit review --agent --base <branch>` command for the human to run (never run CodeRabbit automatically unless opted in).

---

## Skill Routing Matrix

| Task / Trigger | Primary Skill | Companion Skills |
| :--- | :--- | :--- |
| One-command Run A full-stack & security audit (`/josiah-audit`, zero copy-paste, auto-activates Chrome DevTools, Playwright & Swarm when approved) | [josiah-audit/SKILL.md](josiah-audit/SKILL.md) | [security-audit/SKILL.md](security-audit/SKILL.md), [security-audit-plus/GAP-MATRIX.md](security-audit-plus/GAP-MATRIX.md), [frontend-design/SKILL.md](frontend-design/SKILL.md) |
| One-command Run B remediation & before/after verification (`/josiah-fix`, fixes only `confirmed` findings on a new branch) | [josiah-fix/SKILL.md](josiah-fix/SKILL.md) | [engineering-skills/SKILL.md](engineering-skills/SKILL.md), [security-audit/SKILL.md](security-audit/SKILL.md) |
| Universal full-stack engineering, architecture, Server/Client boundaries, API security, Zod/schema validation, RBAC, secrets, redirects, CI/CD, testing | [engineering-skills/SKILL.md](engineering-skills/SKILL.md) | [web-backend-engineering/SKILL.md](web-backend-engineering/SKILL.md), [security-audit/SKILL.md](security-audit/SKILL.md) |
| Multi-stack web & backend APIs (Next.js, React, Vue, Svelte, Laravel/PHP, Node/NestJS, Python/FastAPI, ASP.NET Core, REST/RPC/GraphQL, SQL/MySQL/Postgres/MongoDB, auth/sessions, caching, queues, rate limiting) | [web-backend-engineering/SKILL.md](web-backend-engineering/SKILL.md) | [engineering-skills/SKILL.md](engineering-skills/SKILL.md), [security-audit/SKILL.md](security-audit/SKILL.md) |
| Mobile apps (React Native / Expo, Flutter, iOS, Android, offline/local state, Keychain/Keystore, deep links, camera/GPS/permissions, hardware APIs, 60/120fps performance, release builds) | [mobile-engineering/SKILL.md](mobile-engineering/SKILL.md) | [frontend-design/SKILL.md](frontend-design/SKILL.md), [security-audit/SKILL.md](security-audit/SKILL.md) |
| UI/UX architecture, responsive web & mobile layouts, WCAG accessibility, design tokens, Tailwind CSS v4 (OKLCH), `shadcn/ui`, report-only UI/UX checker (`frontend-design/scripts/ui-ux-scan.cjs`) | [frontend-design/SKILL.md](frontend-design/SKILL.md) | [engineering-skills/SKILL.md](engineering-skills/SKILL.md), [mobile-engineering/SKILL.md](mobile-engineering/SKILL.md), [frontend-design/docs/ui-ux-audit/README.md](frontend-design/docs/ui-ux-audit/README.md) |
| Pre-deployment security & hygiene static CLI scanning across 23+ stacks (Next.js, Supabase, Laravel, Angular, Vue, Python, Tauri/Rust, DevOps, Secrets, cumulative Supabase SQL migration reconciliation) | [launchgate/SKILL.md](launchgate/SKILL.md) | [security-audit/SKILL.md](security-audit/SKILL.md), [LAUNCHGATE_UPSTREAM_SHA](LAUNCHGATE_UPSTREAM_SHA) |
| Defensive security reviews, vulnerability hunting, pen-test workflow, variant sweeps, fail-open audits, Git history/CI checks, `findings.json` / `coverage-ledger.json` validation | [security-audit/SKILL.md](security-audit/SKILL.md) | [security-audit-plus/GAP-MATRIX.md](security-audit-plus/GAP-MATRIX.md), [engineering-skills/SKILL.md](engineering-skills/SKILL.md), [supabase/SKILL.md](supabase/SKILL.md) |
| Code review, PR autofix, security scanning, config & setup via CodeRabbit CLI — **opt-in / external hosted service** (sends code to CodeRabbit; human opt-in + secret scan required; never auto-install CLI or run `coderabbit auth login`) | [code-review/SKILL.md](code-review/SKILL.md), [autofix/SKILL.md](autofix/SKILL.md), [coderabbit-secure/SKILL.md](coderabbit-secure/SKILL.md), [coderabbit-config/SKILL.md](coderabbit-config/SKILL.md), [coderabbit-setup/SKILL.md](coderabbit-setup/SKILL.md) | [CODERABBIT_UPSTREAM_SHA](CODERABBIT_UPSTREAM_SHA), [docs/.coderabbit.yaml](docs/.coderabbit.yaml), [Verify](https://www.coderabbit.ai/verify), [security-audit/SKILL.md](security-audit/SKILL.md) |
| Supabase Auth (`@supabase/ssr`, cookies, `getUser()`, JWT claims), Storage policies, CLI/MCP workflows, migrations, debugging Supabase errors | [supabase/SKILL.md](supabase/SKILL.md) | [supabase-postgres-best-practices/SKILL.md](supabase-postgres-best-practices/SKILL.md) |
| Postgres schema design, migrations, RLS (`USING` / `WITH CHECK`), FK/composite/partial indexes, N+1 queries, pagination, connection pooling, transactions, `EXPLAIN ANALYZE` | [supabase-postgres-best-practices/SKILL.md](supabase-postgres-best-practices/SKILL.md) | [supabase/SKILL.md](supabase/SKILL.md) |
| Supabase Realtime (`postgres_changes`, Broadcast, Presence), authorized channel/subscription filters, SSR client helpers, reconnect & fallback handling | [supabase-realtime-data/SKILL.md](supabase-realtime-data/SKILL.md) | [supabase/SKILL.md](supabase/SKILL.md), [supabase-postgres-best-practices/SKILL.md](supabase-postgres-best-practices/SKILL.md) |
| Drafting PR descriptions, TDDs/RFCs/design docs, bug reports, feature requests, engineering tickets, or `.github/` issue/PR templates | [github-writing-templates/SKILL.md](github-writing-templates/SKILL.md) | [github-stacked-prs/SKILL.md](github-stacked-prs/SKILL.md) |
| Splitting large changes into small, dependent stacked PRs using `gh-stack` | [github-stacked-prs/SKILL.md](github-stacked-prs/SKILL.md) | [github-writing-templates/SKILL.md](github-writing-templates/SKILL.md) |

---

## Canonical Rule Sources
- **Build-time engineering & security rules** (auth/session verification, IDOR/BOLA, secret quarantine, input validation, SQL/SSRF/open-redirect/XSS/CSRF defenses, RLS, N+1, migrations): [engineering-skills/SKILL.md](engineering-skills/SKILL.md).
- **Audit-time security checklist, delta handbooks & scanners**: [security-audit/SKILL.md](security-audit/SKILL.md) and [security-audit-plus/GAP-MATRIX.md](security-audit-plus/GAP-MATRIX.md).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Fast Execution & Zero-Loop Rule (Highest Priority)

To prevent token waste, stalled tool calls, and repetitive repo scanning on both fresh and large projects:

1. **Ticket-Only Focus**: When given a task or ticket, ONLY read:
   - `tickets/TEMPLATE.md` (if creating a new ticket) or the exact active ticket file.
   - The specific target files directly required by that ticket.
2. **No Blind Repo Scanning**: Do **NOT** read `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `src/lib/utils.ts`, unrelated `src/components/ui/*` primitives, `node_modules/next/dist/docs/`, or past `tickets/ticket-*.md` files unless a specific build/type error requires checking them.
3. **Skip Automatic Skill Reads**: Do **NOT** read `.agent/skills/*/SKILL.md` on every turn. Only read a skill if the user explicitly asks for it or if you hit an unfamiliar API/error.
4. **Act Immediately**: Create or open the ticket (`Status: IN PROGRESS`) as your very first action, then start editing code right away. Never spend multiple turns "analyzing" project structure that is already summarized in this file.
5. **Fast Numbering**: To find the next ticket number, list filenames in `tickets/` only—never open or read previous ticket files.

## Tailwind CSS Developer Guide for Agents

This project uses **Tailwind CSS v4** alongside the **Tailwind CSS IntelliSense** engine. To prevent `suggestCanonicalClasses` warnings from appearing in the user's IDE, agents must always write **canonical utility classes** instead of arbitrary bracket syntax (`[...]`).

### 1. Opacity Rule: Use Percentage Values (`/N`) Instead of Bracket Decimals (`/[.N]`)

Never write decimal opacities inside brackets like `bg-black/[.08]` or `border-white/[.12]`. Always convert the decimal to an integer percentage (`decimal × 100`).

- **Pattern**: `<property>-<color>/<percentage>`
- **Conversion formula**: `0.06` → `/6`, `0.12` → `/12`, `0.5` → `/50`
- **Examples**:
  - `/[.02]` → `/2` (e.g., `bg-black/2`)
  - `/[.04]` → `/4` (e.g., `hover:bg-black/4`)
  - `/[.06]` → `/6` (e.g., `bg-black/6`)
  - `/[.08]` → `/8` (e.g., `border-black/8`, `dark:bg-white/8`)
  - `/[.12]` → `/12` (e.g., `dark:border-white/12`)
  - `/[.145]` or `/[.15]` → `/15` (e.g., `dark:border-white/15`)
  - `/[.50]` → `/50` (e.g., `text-black/50`)

### 2. Spacing & Sizing Rule: Use Multiples of 4px (`pixels ÷ 4`)

Tailwind's scale is based on `1 unit = 4px` (0.25rem). Avoid arbitrary pixel brackets (`w-[100px]`, `h-[14px]`) whenever a standard integer or half-step value exists.

- **Conversion formula**: `pixels ÷ 4 = utility value`
- **Examples**:
  - `w-[100px]` → `100 ÷ 4 = 25` → `w-25`
  - `h-[14px]` → `14 ÷ 4 = 3.5` → `h-3.5`
  - `p-[6px]` → `6 ÷ 4 = 1.5` → `p-1.5`
  - `gap-[18px]` → `18 ÷ 4 = 4.5` → `gap-4.5`
  - `w-[160px]` → `160 ÷ 4 = 40` → `w-40`

### 3. General Principles for Canonical Classes

- **Avoid unnecessary brackets**: Never write `border-[1px]`, `text-[14px]`, or `rounded-[12px]` when standard classes like `border`, `text-sm`, or `rounded-xl` exist.
- **Button & Flex layout safety**: Always include `whitespace-nowrap` on buttons, pills, or badges that contain text next to icons to prevent awkward multiline line breaks.
- **Semantic theme tokens**: Prefer project CSS variables and theme tokens (e.g., `bg-background`, `text-foreground`, `border-border`, `text-muted-foreground`) over arbitrary hardcoded hex codes.

---

<!-- BEGIN:starter-pack-additions (appended, existing sections above are untouched) -->

## Project Overview

**nextjs-starter-template** is built from the Next.js Starter Pack:

- Next.js 16 (App Router), React 19, TypeScript 5 (strict, `@/*` alias to `src/*`)
- Tailwind CSS v4 (CSS `@import`, OKLCH tokens in `src/app/globals.css`, `tw-animate-css`)
- shadcn/ui (base-nova style, Base UI) in `src/components/ui/`
- Poppins via `next/font/google` mapped to `--font-sans`
- Vercel Speed Insights (`@vercel/speed-insights`) & Web Analytics (`@vercel/analytics`) pre-wired in `src/app/layout.tsx`
- ESLint 9 flat config (CLI), Prettier with Tailwind sorting plugin
- GitHub Actions in `.github/workflows/`
- **Optional**: Supabase (see "Supabase (Optional)" below). Only use it if this project has opted in.

## Ticket-First Development Workflow (`tickets/`)

> **Always-On Automatic Rule (`.agent/rules/ticket-workflow.md` & `/ticket`)**: Across all AI coding agents (Antigravity, Claude Code via `CLAUDE.md`, Cursor, GitHub Copilot, Codex), ticket creation is **automatic**—the user never needs to paste ticket boilerplate. Skip ticket creation **ONLY** when the user asks a purely read-only question or explicitly says `"no ticket"` / `"read-only"`. Users can also invoke `/ticket <task>` via `.agent/workflows/ticket.md`.

1. **Fast Naming Convention**: List filenames in `tickets/` to determine the next sequential number—do **NOT** open or read past `tickets/ticket-*.md` files. Every ticket lives in root `tickets/` named `tickets/ticket-XX-<kebab-case-slug>.md` and strictly follows `tickets/TEMPLATE.md` (`# [TICKET-XX] <Title>`, metadata block with `Phase / Milestone`, `Status`: `TODO` | `IN PROGRESS` | `COMPLETED`, `Date`, `Commit SHA`, `Branch: dev`, `Author / Assignee`, and sections `1. Context & Objectives` through `5. Notes & Dependencies`).
2. **Ticket Before Code (Zero Unapproved Coding)**:
   - **Existing / Provided Ticket**: If the owner already created, named, or pasted a ticket, read that exact ticket, NEVER create a duplicate, set `**Status**: IN PROGRESS`, implement all changes, fill in `Commit SHA` and `4. Verification & Quality Gates` with real command outputs, and set `**Status**: COMPLETED` when done.
   - **New Request Without a Ticket**: If the owner asks for a new feature, UI change, setup, or bug fix without an existing ticket, automatically create the next sequential ticket from `tickets/TEMPLATE.md` FIRST (`**Status**: IN PROGRESS`), and only write code after the ticket file is written.
3. **One ticket = one focused change.** Do not bundle unrelated work.
4. **Record dependencies**: Any package or shadcn component added must be listed (name, version, reason) in `5. Notes & Dependencies` of the active ticket.

## shadcn/ui Rules

> **Always-On UI Rule**: Build exclusively with `shadcn/ui` components from `@/components/ui/*` (`Card`, `Badge`, `Button`, `Separator`, `Alert`, `Table`, `Tabs`, etc.). Never hand-code raw `<button>`, `<input>`, custom badge `<span>` pills, or custom bordered `<div>` cards when a `shadcn/ui` component exists. _(Only read `.agent/skills/frontend-design/SKILL.md` if explicitly requested.)_

1. **Check before building**: Reuse and compose the pre-installed components in `src/components/ui/`; do not create duplicates.
2. **Add components with the CLI only**: `npx shadcn@latest add <component>`. Configuration lives in `components.json`.
3. **Add everything (only when the owner asks)**: `npx shadcn@latest add --all`. This can overwrite files, so run it on a clean git tree and review the diff. Use `--overwrite` only with owner approval.
4. **Do not edit `src/components/ui/*` casually**: Prefer wrapping or composing. If you must change one, note it in the ticket (the weekly `update-shadcn.yml` workflow may conflict).
5. **Class merging**: Always use the `cn()` helper from `src/lib/utils.ts`.
6. **Hooks**: Use `use-mobile.ts` for the `< 768px` breakpoint.
7. **Card & Grid Layout Guardrails**: In multi-column cards, never place an icon, long title, and badge on a single horizontal row. Put the icon container on the left and `<Badge>` on the right in a top row (`flex items-center justify-between gap-2`), then place `<CardTitle className="pt-3 text-base leading-snug">` on its own full-width line below, with `<Card className="flex h-full flex-col">` and `<CardContent className="flex-1">`.

## Linting Rules (Next.js 16)

- **Never use `next lint`.** It was removed in Next.js 16 and fails with `Invalid project directory ... /lint`.
- Lint with the ESLint CLI: `npm run lint` must run `eslint .` (flat config in `eslint.config.mjs`).
- If a CI job fails on lint, check `package.json` scripts first.

## Code Quality Gates

Before every commit and before setting any ticket `COMPLETED`, run and record real output for:

```bash
npm run format:check   # Prettier
npm run lint           # ESLint CLI (eslint .)
npm run typecheck      # tsc --noEmit
npm test               # tsx --test tests/*.test.ts (do NOT run vitest)
npm run build          # Next.js production build
```

If a script does not exist in `package.json`, write "N/A (script not configured)" in the ticket instead of inventing a result.

## Git & GitHub Rules

- **Working branch**: `dev`. Always ensure the `dev` branch exists (`git checkout -B dev` or `git switch -c dev` if missing) and do all development there.
- **Phased Atomic Commits (`dev` branch)**: Never bundle an entire ticket into one giant `git add .` commit at the end. Commit each logical milestone as you complete it (only staging files relevant to that step), then push to `dev`:
  1. **Ticket opened**: `chore(ticket-XX): open ticket` (right after creating/updating `tickets/ticket-XX-*.md` to `IN PROGRESS`)
  2. **Schema / types / deps** *(if applicable)*: `feat(ticket-XX): add types/migration/dependencies`
  3. **Core logic / API**: `feat(ticket-XX): implement <backend/logic>`
  4. **UI / components**: `feat(ticket-XX): build <UI/component>`
  5. **Tests / fixes** *(if applicable)*: `test(ticket-XX): add tests & playwright verification` / `fix(ticket-XX): resolve lint/type/ui issues`
  6. **Quality gates & ticket close**: After all quality gates pass, update `tickets/ticket-XX-*.md` with real outputs, `Commit SHA` (list final SHA or range), and `Status: COMPLETED`, then commit `docs(ticket-XX): mark completed with verification output`
  - Push after completing the ticket (or after passing gates):
    ```bash
    git push -u origin dev
    ```
- Never commit broken code or secrets (`.env.local`, API keys, service-role keys).
- Never push feature work directly to `main`; all changes are pushed to `dev` and merged into `main` via Pull Request on GitHub.
- Before opening or merging a PR into `main`, test the merge with `origin/main`:
  ```bash
  git fetch origin main
  git merge --no-commit --no-ff origin/main
  ```
  Resolve conflicts on `dev`, re-run all quality gates, then commit and `git push origin dev`. Never push unresolved conflict markers.
- Open a Pull Request from `dev` to `main` on GitHub. `ci.yml` must pass before merge.

## Supabase (Optional)

> **Only apply this section if the project uses Supabase** (i.e. `docs/supabase-setup.md` exists or the owner asked for it). Otherwise ignore it and do not install any Supabase package.

1. **Setup source of truth**: follow `docs/supabase-setup.md` exactly.
   - Packages: `@supabase/supabase-js` and `@supabase/ssr`
   - Library blocks: `npx shadcn@latest add @supabase/supabase-client-nextjs`
   - Agent skills (optional): `npx skills add supabase/agent-skills`.
2. **Environment variables (`.env.local`)**:
   - Required: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   - `.env.local` is git-ignored. Provide `.env.example` with placeholders only. Never print, log, or commit real keys.
   - **Never** put a service-role / secret key in a `NEXT_PUBLIC_*` variable or in client code.
   - Restart `next dev` after changing env files.
3. **Client usage**:
   - Browser client: `src/lib/supabase/client.ts` (`createBrowserClient`)
   - Server client: `src/lib/supabase/server.ts` (`createServerClient` with Next.js cookies)
   - Session refresh: Next.js 16 renamed `middleware` to `proxy`. Confirm in `node_modules/next/dist/docs/` only if writing or modifying proxy/middleware.
   - Use `getUser()` (not `getSession()`) for server-side auth checks.
4. **Database changes & Autonomous Migration Rule**:
   - Numbered schema in `supabase/migrations/NNNN_<slug>.sql` (additive, `IF NOT EXISTS`). Seeds in `supabase/seed.sql`.
   - **Enable RLS on every table in `public`** with explicit policies (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`).
   - **Realtime Publication**: For any table requiring live UI updates, add it to `supabase_realtime`: `ALTER PUBLICATION supabase_realtime ADD TABLE <table_name>;`.
   - **Automatic Push (No Manual SQL)**: Whenever any database table, column, policy, function, or Realtime requirement is created or changed, the AI agent MUST write a numbered migration file in `supabase/migrations/NNNN_<slug>.sql` with RLS enabled, and automatically push pending migrations to the remote Supabase project via **Supabase MCP** (`apply_migration` / `execute_sql`) or **`npx supabase db push`**.
   - **NO MANUAL SQL INSTRUCTIONS**: Never tell the user to manually copy-paste SQL into the Supabase Dashboard SQL Editor unless BOTH Supabase MCP and the Supabase CLI fail/are unauthenticated—and only then provide the exact SQL as a last-resort fallback.
   - Document every table touched in section 3 of the ticket.

## Playwright End-to-End Verification (UI Tickets)

For any ticket that changes UI or behavior, run Playwright against the live app before marking `COMPLETED` (skip only for docs/config-only tickets and say so in the ticket):

- Target `http://localhost:3000` and verify: zero `console.error` / hydration warnings on load and reload; clean rendering at `1440x900`, `1280x800`, and `390x844` with no clipped content or horizontal scrollbar; every modified control works; light and dark mode if supported.
- Never leave screenshot or test-artifact junk in the repo.
- If anything fails, fix it and re-run until everything passes. Record the command and pass summary in section 4 of the ticket.

## Vercel CLI, Speed Insights & Web Analytics

1. **Observability Components (`src/app/layout.tsx`)**:
   - `<SpeedInsights />` (`@vercel/speed-insights/next`) and `<Analytics />` (`@vercel/analytics/next`) are rendered inside `<body>` in `src/app/layout.tsx`. They remain no-ops during local development and activate automatically in production once Speed Insights and Web Analytics are enabled in the Vercel Dashboard.
2. **Project Linking & Environment Safety (`vercel link`)**:
   - Link to an existing Vercel project via `vercel link` (never create duplicate projects unless requested).
   - Keep `.vercel` in `.gitignore`.
   - Never overwrite or delete an existing `.env.local` when pulling environment variables.
3. **Agent Skills Path**:
   - All agent skills live strictly in `.agent/skills/` (never pass `--all` when installing skills so duplicate `.agents/` or `agent/` folders are not created).

## Starter-Template Landing Page Sync (`src/app/page.tsx`)

1. **Starter-Template Landing Page Sync**:
   - Whenever new starter-pack features, dependencies, routes, skills, or workflows are added or updated in this template repository, update the starter showcase section in `src/app/page.tsx` so `http://localhost:3000/` accurately reflects what's new in the codebase—using only real features present in the repo.
2. **Downstream User Protection**:
   - Only update `src/app/page.tsx` if the starter-pack showcase section (`data-starter-showcase="true"`) is still present. If a developer clones this template and replaces `src/app/page.tsx` with their own custom app/landing page, NEVER overwrite or re-inject starter-pack template sections into their custom `src/app/page.tsx`.

<!-- END:starter-pack-additions -->

---

<!-- BEGIN:agent-skills-router -->

## Agent Skills Router & Conflict Rules (`.agent/skills/`)

> **On-Demand Only**: Do **NOT** auto-read these skills on every ticket. Consult [`.agent/skills/SKILL.md`](./.agent/skills/SKILL.md) (master orchestrator) or the matching `SKILL.md` only when explicitly requested by the user or when debugging a complex/unfamiliar issue in that domain.

Skills live in `.agent/skills/` (mirrored to `.claude/skills` via symlink) and are dynamically synced from `https://github.com/josiahdev1/josiah-dev-skills` via `npm run skills:sync` (and automatically via `.github/workflows/update-skills.yml` daily or on `repository_dispatch`). Starter-specific conventions are preserved in [`.agent/skills/NEXTJS_STARTER_OVERRIDES.md`](./.agent/skills/NEXTJS_STARTER_OVERRIDES.md) and this `AGENTS.md`. Local audit reports (`docs/reports/`) are git-ignored.

### 1. Which skill to read (when needed on demand)

| Skill                              | Read it on demand for                                                                                                                                    |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SKILL.md` (root orchestrator)     | Master router across all bundled skills, Run A / Run B audit workflows, and multi-domain tasks (alongside `.agent/rules/ticket-workflow.md` & `/ticket`) |
| `josiah-audit` (`/josiah-audit`)   | One-command Run A full-stack & security audit (`v3.1.1`): read-only on source code, writes `docs/reports/`                                               |
| `josiah-fix` (`/josiah-fix`)       | One-command Run B security remediation & re-verification (`v3.1.1`): fixes only confirmed Run A findings on a dedicated branch                           |
| `frontend-design`                  | Complex `.tsx` UI components, layouts, card grids, forms, or dashboards (`shadcn/ui` First Rule)                                                         |
| `engineering-skills`               | Architecture (RSC, Server Actions, Route Handlers), data modeling, caching, background jobs, CI/CD and deployment, performance, testing, code review     |
| `web-backend-engineering`          | REST/GraphQL/RPC API design, auth, rate limiting, queues, observability, and backend reliability                                                         |
| `mobile-engineering`               | Cross-platform mobile UX, offline sync, native performance, and release engineering (if adding mobile clients)                                           |
| `supabase`                         | Complex Supabase tasks: Auth, RLS, Storage, Realtime, Edge Functions, migrations, CLI, MCP, debugging                                                    |
| `supabase-postgres-best-practices` | Complex Postgres design: tables, types, migrations, indexes, RLS policies, functions, triggers, queries, slow-query diagnosis                            |
| `supabase-realtime-data`           | Building live-update features (Realtime subscriptions, live dashboards, presence). **Patterns only** (see 3.5)                                           |
| `security-audit`                   | Security questions, reviews of auth, RLS, API routes, uploads, secrets, dependencies, or any request to audit or pen-test                                |
| `github-writing-templates`         | High-signal GitHub PR descriptions, issue templates, release notes, and changelogs                                                                       |
| `github-stacked-prs`               | Splitting large changes into clean, reviewable stacked pull requests                                                                                     |

- Read only the relevant `SKILL.md` and the specific reference file it points to. Do not bulk-read an entire skill folder.
- In `5. Notes & Dependencies` of the active ticket, list any skills read (or `None`).

### 2. Precedence when instructions disagree (highest first)

1. The owner's explicit instruction and the active ticket
2. This `AGENTS.md` (Fast Execution rule, Next.js rules, Tailwind rules, ticket workflow, shadcn rules, Git rules, quality gates)
3. Security and data-safety rules. If two skills disagree, the **stricter** rule wins
4. `frontend-design` skill for UI component selection (`shadcn/ui` first) and card/grid layout structure
5. `supabase` skill for Supabase-specific behavior, `supabase-postgres-best-practices` for SQL design and performance
6. `engineering-skills` for general engineering practice
7. `supabase-realtime-data` (reference patterns only)

If a conflict is not listed below and you cannot settle it with this order, stop and ask the owner instead of guessing.

### 3. Known conflicts and their resolution

1. **`SECURITY DEFINER`**: Default to `SECURITY INVOKER`. Use `SECURITY DEFINER` only for atomic or locking procedures (`SELECT ... FOR UPDATE`) or RLS helper functions that truly need it, and then ALL of these apply: pinned `search_path`; an `auth.uid()` check inside the function; keep it in a non-exposed schema when it is not called from the client; if it must be called through `supabase.rpc`, revoke `EXECUTE` from `PUBLIC` and `anon` and grant only what is needed; run the Supabase advisors after the change. When unsure, the `supabase` skill wins.
2. **Cloudflare (WAF, Turnstile, edge rules)**: Apply only if this project actually uses Cloudflare. Otherwise use the Vercel and Next.js equivalents (nonce-based CSP, rate limiting) and do not add Cloudflare dependencies.
3. **UI standards from `security-audit` templates (file `04`)**: The shadcn/ui and Tailwind rules in this file win for components and classes. Take only the structural ideas: skeleton fallbacks that prevent layout shift, and touch targets of at least 48px on touch-first UIs.
4. **Packages named in `engineering-skills`** (Zod, Upstash, Inngest, Resend, Vitest, Prisma, Drizzle, and so on) are options, not requirements. Add a dependency only when a ticket needs it and record it per the dependency rule. Migrations in this project use the Supabase CLI (`supabase/migrations/`), not Prisma or Drizzle.
5. **`supabase-realtime-data`**: Use it for patterns only (`postgres_changes` subscriptions, graceful fallback to server-rendered data, no fake loops in production). Do NOT create its example tables, do NOT copy its project URL or key, and do NOT use its `src/utils/supabase` paths. This project uses `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, and the values in `.env.local`. Create tables only when the owner asks for a feature that needs them.

### 4. Using `security-audit`

- **Guidance mode is the default**: use only the relevant parts for the question. Do not run the full six-phase workflow, create output folders, or write audit files unless the owner explicitly asks for an audit, pen test, or report.
- **Full audit mode** only on explicit request. Write its output outside the repository and never commit audit artifacts.
- Never run target code outside the safe-execution rules in that skill. Do not install dependencies for the audit.
- Do not run `engine-scanner.cjs` on this repository unless the owner asks, because it writes assessment files into the target.
- Never mark a security check as passed without evidence. Record the command or finding reference in the ticket.

<!-- END:agent-skills-router -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, from this file's directory run `npx --no-install next internal agent-feedback-instructions` once without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

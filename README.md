# nextjs-starter-template

A production-ready **Next.js 16** starter with **Tailwind CSS v4**, **shadcn/ui (50+ components)**, strict **TypeScript**, automated **CI/CD**, an **AI-agent ticket workflow**, and **optional Supabase**.

## What's included

- Next.js 16 (App Router), React 19, TypeScript 5 (strict, `@/*` alias)
- Tailwind CSS v4 with OKLCH design tokens and `tw-animate-css`
- shadcn/ui (base-nova, Base UI): forms, dialogs, sidebar, charts (recharts), carousel (Embla), command palette (cmdk), code highlighting (Shiki), chat widgets, and more
- Poppins font via `next/font/google`
- Vercel Speed Insights (`@vercel/speed-insights`) & Web Analytics (`@vercel/analytics`) pre-wired in `src/app/layout.tsx` (inactive locally, active automatically once deployed with Speed Insights and Web Analytics enabled in the Vercel dashboard)
- ESLint 9 (flat config) + Prettier (Tailwind class sorting)
- GitHub Actions: CI, Dependabot auto-merge, weekly shadcn sync, daily/dispatch `josiah-dev-skills` sync
- `AGENTS.md`, `CLAUDE.md`, `.agent/rules/ticket-workflow.md` (`always_on`), and `/ticket` workflow for automatic ticket-first AI development
- Optional Supabase (auth, database, realtime, storage)

## Requirements

- **Node.js 20.9 or newer** (Node 22 recommended)
- npm (this starter uses `package-lock.json`)
- Git

## Quick start (without Supabase)

```bash
git clone <your-repo-url> nextjs-starter-template
cd nextjs-starter-template
npm install
npm run dev
```

Open http://localhost:3000. That's it, no environment variables are needed.

### Quick setup prompt (for AI agents)

After cloning, paste this short prompt into your AI coding agent:

```text
Set up this freshly cloned repo: run `npm install`, copy `.env.example` to `.env.local` (if it doesn't exist yet), run `npx shadcn@latest add --all`, and verify the app starts with `npm run dev`.
```

## Scripts

| Command                | What it does                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------- |
| `npm run dev`          | Start the dev server (Turbopack)                                                   |
| `npm run build`        | Production build                                                                   |
| `npm run start`        | Run the production build                                                           |
| `npm test`             | Run automated test suite (`tsx`)                                                   |
| `npm run lint`         | ESLint (`eslint .`)                                                                |
| `npm run lint:fix`     | ESLint with auto-fix                                                               |
| `npm run typecheck`    | TypeScript check (`tsc --noEmit`)                                                  |
| `npm run format`       | Format with Prettier                                                               |
| `npm run format:check` | Check formatting (used by CI)                                                      |
| `npm run skills:sync`  | Dynamically sync all `.agent/skills/` from `josiahdev1/josiah-dev-skills` (`main`) |

> **Next.js 16 note:** `next lint` no longer exists. Lint runs through the ESLint CLI.

## Project structure

```text
src/
  app/               App Router (layout.tsx, page.tsx, globals.css)
  app/supabase-test/ Live Supabase diagnostic & Realtime verification page
  components/ui/     shadcn/ui components (50+)
  hooks/             use-mobile, use-highlighted-code
  lib/supabase/      Next.js 16 SSR clients, proxy session refresh, status helpers
  lib/               utils (cn), highlighter
supabase/
  migrations/        Numbered SQL migrations (RLS + Realtime enabled)
  README.md          Autonomous database migration & push rules
tickets/             Ticket template + git-ignored local tickets (AI workflow)
.agent/
  rules/             Always-on rules (ticket-workflow.md)
  skills/            Pre-installed AI agent skills
  workflows/         Slash workflows (/ticket)
.github/             CI, Dependabot, shadcn sync workflows
AGENTS.md            Master rules for AI coding agents
CLAUDE.md            Claude Code bridge to @AGENTS.md
```

## Using shadcn/ui

```bash
npx shadcn@latest add button        # add one component
npx shadcn@latest add --all         # add every component (review the diff after)
```

Run `--all` on a clean git tree. It may overwrite files you edited. Add `--overwrite` only if you want that.

## Using Supabase (optional)

Supabase client libraries (`@supabase/supabase-js`, `@supabase/ssr`), Next.js 16 session refresh proxy, database migration directories, and diagnostic tools are pre-installed out of the box with zero boilerplate. If you don't need a backend, no action is needed—the project builds and runs cleanly without Supabase credentials.

When you're ready to connect Supabase:

### 1. Configure environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in your Supabase project credentials (from your Supabase Dashboard under Project Settings → API):

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
```

### 2. Verify connection & Realtime

Restart your dev server (`npm run dev`) and visit **`http://localhost:3000/supabase-test`**:

- Checks environment credentials without exposing secrets.
- Compares local migrations against applied migrations on remote database.
- Establishes a live Supabase Realtime WebSocket connection to verify subscriptions.

### 3. Push migrations autonomously

Tell your AI coding agent (Antigravity, Claude Code, Cursor, Windsurf, etc.) to apply pending migrations via **Supabase MCP** or run:

```bash
npx supabase db push
```

> **Zero Manual SQL**: AI agents automatically push numbered migrations with Row Level Security (RLS) enabled. Never manually copy-paste SQL in the Dashboard unless automated tools are completely unavailable.

### 4. Deploying with Supabase

Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to your hosting provider (e.g., Vercel → Project Settings → Environment Variables) and to **GitHub → Settings → Secrets and variables → Actions** if CI builds require them.

## Agent Skills

All agent skills from [`josiahdev1/josiah-dev-skills`](https://github.com/josiahdev1/josiah-dev-skills) are dynamically synced into `.agent/skills/` (mirrored to `.claude/skills/` via symlink) with [`.agent/skills/SKILL.md`](./.agent/skills/SKILL.md) as the master orchestrator, and [`AGENTS.md`](./AGENTS.md) + [`.agent/skills/NEXTJS_STARTER_OVERRIDES.md`](./.agent/skills/NEXTJS_STARTER_OVERRIDES.md) preserving Next.js 16 + Tailwind v4 OKLCH + `base-nova` shadcn/ui rules:

| Skill                              | Purpose                                                                                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `SKILL.md` (orchestrator)          | Master router across all skills and Run A / Run B security & UI/UX audit workflows (`docs/reports/` is git-ignored)                          |
| `josiah-audit` (`/josiah-audit`)   | One-command Run A full-stack & security audit (`v3.1.1`): auto-detects stack, loads required skills, read-only on source code                |
| `josiah-fix` (`/josiah-fix`)       | One-command Run B remediation & re-verification (`v3.1.1`): fixes only confirmed Run A findings on a new branch with Before/After scoreboard |
| `frontend-design`                  | Mandatory `shadcn/ui` First architecture, card/grid layout guardrails, OKLCH theme tokens, responsive UI standards & UI/UX scanner           |
| `engineering-skills`               | Architecture, Server/Client boundaries, input validation, DevOps, performance, and testing practices                                         |
| `web-backend-engineering`          | API design, auth, rate limiting, queues, observability, and backend reliability                                                              |
| `mobile-engineering`               | Cross-platform mobile UX, offline sync, native performance, and release engineering                                                          |
| `supabase`                         | Official Supabase docs lookup, Auth (`getUser`, SSR cookies), RLS security checklist, Edge Functions, Storage, CLI & MCP                     |
| `supabase-postgres-best-practices` | Postgres schema design, query optimization, indexes, connection pooling, and RLS performance                                                 |
| `supabase-realtime-data`           | Realtime subscription patterns and `supabase_realtime` publication setup                                                                     |
| `security-audit`                   | Defensive 6-phase security review workflow, threat handbooks, and read-only scanner (`engine-scanner.cjs`)                                   |
| `security-audit-plus`              | Delta security handbooks: threat modeling, variant analysis, insecure defaults, Git history/differential, supply chain & CI                  |
| `code-review`                      | Opt-in CodeRabbit CLI code reviews, local/PR fix prompts, and review output interpretation                                                   |
| `autofix`                          | Safely review and apply CodeRabbit PR review-thread feedback from GitHub with per-change approval                                            |
| `coderabbit-config`                | Create, update, or validate `.coderabbit.yaml` repository configuration via the official CLI (reference config in `docs/.coderabbit.yaml`)   |
| `coderabbit-secure`                | Triage CodeRabbit Deep Scan findings and secrets, prioritize fixes, and manage security scans via hosted MCP                                 |
| `coderabbit-setup`                 | Onboard, reconnect, or diagnose CodeRabbit CLI and MCP setups                                                                                |
| `github-writing-templates`         | High-signal PR descriptions, TDDs/RFCs, issue templates, release notes, and changelogs                                                       |
| `github-stacked-prs`               | Splitting large changes into clean, reviewable stacked pull requests with `gh-stack`                                                         |

To sync all skills in `.agent/skills/` with the latest `main` of [`josiahdev1/josiah-dev-skills`](https://github.com/josiahdev1/josiah-dev-skills) (zero Docker, pure Node.js + Git; automatically discovers new skills, prunes removed ones, and preserves `NEXTJS_STARTER_OVERRIDES.md`):

```bash
npm run skills:sync                    # sync latest main (default)
npm run skills:sync -- --latest-tag    # sync latest semver release tag
npm run skills:sync -- --ref v3.1.1    # sync a specific branch or tag
```

## Working with AI agents (automatic ticket workflow)

This repo is pre-configured for AI coding agents (`AGENTS.md`, `CLAUDE.md`, `.agent/rules/ticket-workflow.md`, and `.agent/workflows/ticket.md`). Ticket creation is **automatic** (`trigger: always_on`)—you can type feature or fix requests directly without pasting prompt boilerplate:

1. On any code, config, or doc change request, the agent automatically reads `AGENTS.md` and `tickets/TEMPLATE.md`, creates the next sequential `tickets/ticket-XX-<slug>.md` with `Status: IN PROGRESS`, and works on the `dev` branch. (Local tickets stay in `tickets/` and are ignored by Git via `tickets/.gitignore`.)
2. After implementing, the agent runs `npm run format`, `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`, records real outputs in the ticket, sets `Status: COMPLETED`, and pushes to `origin/dev` (`git push -u origin dev`).
3. You can also trigger the workflow explicitly with `/ticket <task>`, or say `"no ticket"` / `"read-only"` when asking a read-only question.

## CI/CD

| Workflow                   | Purpose                                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`                   | On push/PR (`main`, `dev`): install, format check, lint, typecheck, tests (if present), build                                                     |
| `dependabot-automerge.yml` | Auto-merges non-major Dependabot PRs                                                                                                              |
| `update-shadcn.yml`        | Weekly diff of upstream shadcn components, opens a PR                                                                                             |
| `update-skills.yml`        | Daily, `repository_dispatch` (`josiah-dev-skills-updated`), and manual sync of all `.agent/skills/` from `josiahdev1/josiah-dev-skills`, opens PR |

If your build needs Supabase variables, add them as **GitHub Actions secrets** named `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Without Supabase, nothing needs to be configured.

## Troubleshooting

| Problem                                   | Fix                                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------ |
| CI: `Invalid project directory ... /lint` | `next lint` was removed in Next 16. Set `"lint": "eslint ."` in `package.json`       |
| `Missing NEXT_PUBLIC_SUPABASE_URL`        | Create `.env.local` from `.env.example`, restart dev server                          |
| Env change not picked up                  | Stop and restart `npm run dev`                                                       |
| `shadcn add --all` overwrote my edits     | `git checkout -- <file>` or `git restore .` (that's why you start from a clean tree) |
| Prettier fails in CI                      | Run `npm run format` locally and commit                                              |
| Node version error                        | Use Node 20.9+ (22 recommended)                                                      |

## License

This project is licensed under the [MIT License](./LICENSE).

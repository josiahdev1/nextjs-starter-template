---
name: launchgate
description: "Fast, zero-Docker pre-deployment security & hygiene CLI scanner for 23+ stacks (Next.js, Supabase, Laravel, React/Vite, Vue/Nuxt, Angular, SvelteKit, Astro, Solid, Remix, NestJS, Node/Edge API, Python, Expo, Tauri/Rust, SQL/ORM, DevOps, Web Config, Secrets). Run read-only scans with cumulative Supabase SQL migration reconciliation and inline suppression."
metadata:
  author: "Josiah Danielle Gallenero (Josiah)"
  repository: "https://github.com/josiahdev1/launchgate"
---

# `launchgate` — Pre-Deployment Security & Hygiene Scanner

> **Maintainer:** Josiah Danielle Gallenero (**Josiah**) · **Repository:** `https://github.com/josiahdev1/launchgate`

`launchgate` is a fast, local-first, zero-Docker CLI static scanner that auto-detects a repository's stack and checks for launch-blocking security and hygiene risks in seconds.

## When to Use

- During **Run A** static security audits (alongside or before manual code review in `/josiah-audit`).
- Before deploying or opening a release PR on any web, mobile, backend, or Supabase project.
- To verify that remediations cleared findings without regressions during **Run B** (`/josiah-fix`).

## Prerequisites & Resolution

1. Resolve the local `launchgate` CLI (prefer an existing local checkout or installed binary):
   - Global / PATH binary: `launchgate scan <target-dir> --format json`
   - Local checkout: `node <launchgate-dir>/dist/cli.js scan <target-dir>` (if `dist/cli.js` is missing, run `npm run build` inside `<launchgate-dir>`).
   - Or clone once outside the target repo: `git clone https://github.com/josiahdev1/launchgate.git && cd launchgate && npm install && npm run build`.
2. **Never commit `launchgate` into the target project.** Always run it read-only against `<target-dir>`.

## CLI Usage

```bash
# Auto-detect stack and scan a project directory (terminal output)
node <launchgate-dir>/dist/cli.js scan <target-dir>

# Machine-readable JSON (best for agent triage and docs/reports/)
node <launchgate-dir>/dist/cli.js scan <target-dir> --format json

# Other output formats: terminal | json | markdown | sarif | html
node <launchgate-dir>/dist/cli.js scan <target-dir> --format markdown
node <launchgate-dir>/dist/cli.js scan <target-dir> --format sarif

# Filter by specific pack(s), minimum severity, or CI fail threshold
node <launchgate-dir>/dist/cli.js scan <target-dir> --pack nextjs supabase --severity warning --fail-on error

# Interactive config generator (launchgate.config.json)
node <launchgate-dir>/dist/cli.js init <target-dir>
```

## Active Rule Packs (Auto-Detected)

`launchgate` automatically detects packs from `package.json`, `composer.json`, `pyproject.toml`, `Cargo.toml`/`tauri.conf.json`, `supabase/`, `Dockerfile`, `.github/workflows/`, and web configs:

- **Secrets & Supply Chain / DevOps:** `secrets`, `devops`, `web-config`
- **Frontend & Full-Stack:** `nextjs`, `react-vite`, `angular`, `vue`, `nuxt`, `sveltekit`, `remix-rr`, `astro`, `solid`
- **Backend, API & Data:** `supabase`, `laravel`, `node-api`, `nestjs`, `edge-api`, `sql-orm`, `python`, `typescript`, `javascript`
- **Mobile & Desktop:** `expo`, `tauri-rust`

## Key High-Signal Features

- **Cumulative Supabase Migration Reconciliation:** Tracks `supabase/migrations/*.sql` in order so earlier findings fixed by later `ENABLE ROW LEVEL SECURITY`, `DROP POLICY`, or `REVOKE EXECUTE` migrations (including Postgres `DO $$` hardening loops) are automatically reconciled — while unfixed live issues stay flagged.
- **Role-Aware RLS Severity:** Skips `TO service_role` policies (which bypass RLS by design), flags `FOR SELECT TO authenticated USING (true)` as `warning`, and keeps `anon`/`public`/unspecified roles and all write policies (`INSERT`/`UPDATE`/`DELETE`/`ALL`) as `error`.
- **`.launchgateignore`:** Supports glob patterns and `!` negation to skip generated/vendor paths.
- **Inline Suppression Directives:** For verified intentional exceptions, suppress a single line in JS/TS (`//`, `/* */`, `{/* */}`), SQL (`--`), or Python/YAML/Dockerfile (`#`):

```ts
// launchgate-ignore-next-line typescript/ts-child-exec-string - trusted local CLI command
execSync(localCmd);

const x = dangerousCall(); // launchgate-ignore dangerously-set-inner-html
```

## Agent Audit Workflow

1. Run `launchgate scan <target-dir> --format json` (or `node <launchgate-dir>/dist/cli.js scan <target-dir> --format json`) read-only.
2. Triage every `error` and `warning` against actual source code before reporting it as `confirmed` (never blindly trust any static hit without reading the surrounding lines).
3. Redact any detected secret values (first 4 + last 2 chars only) in reports.
4. For confirmed findings, apply minimal fixes + regression tests, then re-run `launchgate scan <target-dir>` to verify the count drops to `0` errors.

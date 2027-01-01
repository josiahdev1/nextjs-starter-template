---
name: josiah-audit
description: "One-command Run A full-stack & security audit (josiah-dev-skills v3.1.1). Automatically detects stack, loads all required josiah-dev-skills, Chrome DevTools, and Playwright skills, and authorizes Swarm without extra slash commands — read-only on source code."
metadata:
  author: "Josiah Danielle Gallenero (Josiah)"
  repository: "https://github.com/josiahdev1/josiah-dev-skills"
---

# `/josiah-audit` — One-Command Run A Audit (Read-Only on Source Code)

Run the complete `josiah-dev-skills` **v3.1.1** Run A audit on the current project workspace. **Do NOT modify any application source code, UI, styles, or config.** The only allowed workspace edits are creating files in `docs/reports/` and adding `docs/reports/` to `.gitignore` (create `.gitignore` if missing).

---

## 0. Zero-Extra-Slash-Command Auto-Activation (Read This First)

The user invoked `/josiah-audit` specifically so they do **not** have to type `/chrome-devtools`, `/a11y-debugging`, `/cookie-debugging`, `/debug-optimize-lcp`, `/memory-leak-debugging`, `/troubleshooting`, `/playwright`, or `/swarm` manually.

1. **Resolve `<skills-dir>` Automatically:**
   - Locate the installed `josiah-dev-skills` root directory from the sibling global skills directory (for example `~/.gemini/config/skills/josiah-dev-skills`, `~/.claude/skills/josiah-dev-skills`, `~/.codex/skills/josiah-dev-skills`, `~/.config/opencode/skills/josiah-dev-skills`, `~/.cursor/skills/josiah-dev-skills`, or `~/.agents/skills/josiah-dev-skills`).
   - Verify the installed suite version/tag (`v3.1.1` when a git clone is present, or `package.json` `"version": "3.1.1"` in the synced global copy). If `<skills-dir>` is missing or outdated, clone or fast-forward pull `https://github.com/josiahdev1/josiah-dev-skills` to tag `v3.1.1` outside the target project (or in an excluded skills folder).
   - Never commit `<skills-dir>` into the target project.

2. **Auto-Load All Relevant `josiah-dev-skills` Sub-Skills:**
   - Read `<skills-dir>/SKILL.md` first.
   - Inspect manifests (`package.json`, `composer.json`, `pyproject.toml`, `requirements.txt`, `*.csproj`, `pubspec.yaml`, `app.json`, `eas.json`, `wrangler.toml`, `supabase/config.toml`) to detect web, mobile, backend, full-stack, and Supabase stacks (handle monorepos per workspace).
   - Load all matching sub-skills on demand: `engineering-skills`, `web-backend-engineering`, `mobile-engineering`, `frontend-design`, `security-audit`, `security-audit-plus`, and conditionally `supabase`, `supabase-postgres-best-practices`, and `supabase-realtime-data` whenever Supabase is detected.

3. **Auto-Load Chrome DevTools & Playwright Skills (No Manual `/slash` Chips Needed):**
   - Whenever the user approves live localhost testing in Step 4, **automatically read and follow** the installed `SKILL.md` files for all available Chrome DevTools skills (`chrome-devtools`, `cookie-debugging`, `a11y-debugging`, `debug-optimize-lcp`, `memory-leak-debugging`, `troubleshooting`) and `playwright` / `playwright-cli`. Never ask the user to manually re-type `/chrome-devtools` or other slash commands.

4. **Explicit Swarm Authorization (`swarm` Tool):**
   - This skill **explicitly authorizes** calling the `swarm` tool whenever the user approves parallel multi-role localhost verification (`static-auditor`, `role-anon`, `role-user-idor`, `role-staff-qa`). Read the built-in `native_swarm` / `swarm_pane` skill if available and coordinate the swarm directly without asking the user to type `/swarm`.

---

## Execution Steps (Run A)

### 1. Protect `docs/reports/` & Confirm Targets
- Add `docs/reports/` to this project's `.gitignore` (create `.gitignore` if needed) and verify with `git check-ignore docs/reports/`. If it is not ignored, **STOP** and tell the user.
- Record the `local` target (`http://127.0.0.1:<port>`) and optional `live` target in `docs/reports/run-metadata.json`.
- **Mandatory `live` Gate:** Before any probe touches a `live` URL, require explicit user confirmation that they own or are authorized to test that domain (recorded in `run-metadata.json`). If not confirmed, refuse to probe `live` and state why.

### 2. Security Audit (Offline Static + Dual-Target `local` / Owner-Authorized `live`)
Follow this exact order:
1. **Threat Model:** Use `<skills-dir>/security-audit-plus/GAP-MATRIX.md`, `THREAT-MODEL-AND-ATTACK-SURFACE.md`, and `AUTHORIZED-DUAL-TARGET-PENTEST.md`.
2. **Read-Only Static Scan:** Run `node <skills-dir>/security-audit/engine-scanner.cjs <this-project>`. If `launchgate` is locally installed or built (see `<skills-dir>/launchgate/SKILL.md`), also run `launchgate scan <this-project> --format json` (or `node <launchgate-dir>/dist/cli.js scan <this-project> --format json`) read-only alongside it, and verify every hit against actual source code before marking it `confirmed`.
3. **Cloudflare 6-Phase Audit:** Follow `<skills-dir>/security-audit/SKILL.md` in chunks by area, tracking progress in `docs/reports/coverage-ledger.json` (one module alongside route-tier, Supabase, GitHub/history, and app-surface checks).
4. **Delta Passes (`<skills-dir>/security-audit-plus/`):**
   - Variant sweep (`VARIANT-ANALYSIS.md`)
   - Insecure-defaults pass (`INSECURE-DEFAULTS.md`)
   - History/differential & GitHub secret sweep (`DIFFERENTIAL-AND-HISTORY.md`, `AUTHORIZED-DUAL-TARGET-PENTEST.md` §4 — run `gitleaks`/`semgrep` only if already installed locally via safe `--version` check)
   - Supply chain & CI (`SUPPLY-CHAIN-AND-CI.md` — run lockfile audits only if installed AND user approves network use)
   - Standards & refutation gate (`STANDARDS-AND-FALSE-POSITIVE-GATE.md`)
5. **Dual-Target Dynamic & Regression Verification (`local` + Opt-In Owner-Authorized `live`):**
   - Follow `<skills-dir>/security-audit-plus/AUTHORIZED-DUAL-TARGET-PENTEST.md` and `DYNAMIC-BROWSER-AUDIT.md` for full privilege-tier route enumeration (`public/guest`, `user`, `admin`/`system-owner`), Supabase RLS/key/storage/RPC checks, exposed `.env`/`.git`/debug/sourcemap checks, and safe detection-only SQLi/app-surface checks.
   - Ask the user whether to run **Headed** (visible Chrome window via Chrome DevTools + Playwright `--headed` / `headless: false`) or **Headless**, and whether to run single-agent or parallel **Swarm** workers (`static-auditor`, `role-anon`, `role-user-idor`, `role-staff-qa`).
   - On `live` targets, enforce the Authorization & Safe-Execution Gate strictly: non-destructive/boundary checks only, throttled with `429` backoff, scope-locked, zero data mutation or account floods.
   - On `local` targets, use dummy test accounts only (`0 leftover DB rows`). Promote `needs_validation` items to `confirmed` or `rejected` with concrete `file:line` or redacted request/response evidence.

**Report Outputs in `docs/reports/`:**
- `REPORT.md` (MUST start with `## Detected Stack` listing exact evidence file paths and `## Targets Tested` listing `local`/`live` and authorization confirmation)
- `FINDINGS-DETAIL.md` (structured by Severity, Target `Local`/`Live`/`Supabase`/`GitHub`, Affected route/table/file + role, Vulnerability type, Proof/evidence, Exact fix)
- `NEEDS-VALIDATION.md`
- `findings.json`
- `coverage-ledger.json`
- `run-metadata.json`
- `findings-extensions.md` (ASVS 5.0 IDs — write `ASVS ID: unverified` if not verified against the official spec — CVSS v4.0 vectors, and variant groups; do not add extra fields to `findings.json`)

**Strict Evidence & Redaction Rules:**
- Verdicts in `findings.json` are strictly `confirmed`, `needs_validation`, or `rejected`.
- A finding is `confirmed` **only** with a concrete `file:line`, a reachable code path, a clear exploit scenario, and after passing the refutation check. Anything without that proof is `needs_validation`, gets no severity, and must never be auto-fixed.
- Redact every secret value: show only first 4 and last 2 characters plus length and `file:line`. Never print full keys, tokens, or passwords.

### 3. Opt-In CodeRabbit Review (Default: NO)
- Ask a yes/no question (default NO) before sending any code to CodeRabbit and record the decision in `run-metadata.json` or `REPORT.md`.
- Never install CodeRabbit CLI, pipe install scripts, run `coderabbit auth login`, or handle tokens/API keys.
- If YES: run `engine-scanner.cjs` (and `gitleaks` if installed) first and **refuse** to send anything if any secret is found in scope; check `coderabbit auth status --agent` (if missing/unauthenticated, print manual setup from `<skills-dir>/coderabbit-setup/SKILL.md` and continue offline); follow `<skills-dir>/code-review/SKILL.md`, run `coderabbit review --agent`, and write `docs/reports/CODE_REVIEW_REPORT.md` (report `status: review_skipped` with 0 findings as "not reviewed", never "clean").

### 4. UI/UX & Responsive QA Audit (Report-Only)
- Run `node <skills-dir>/frontend-design/scripts/ui-ux-scan.cjs <this-project>` (read-only). Verify every scanner hit in source code.
- Complete `<skills-dir>/frontend-design/docs/ui-ux-audit/CHECKLIST.md` and `HOW_TO_FIND.md`.
- If live localhost testing was approved in Step 2.5, pair with Playwright following `<skills-dir>/frontend-design/docs/ui-ux-audit/PLAYWRIGHT_QA.md` across `320/390/768/1440px` viewports. Otherwise list runtime checks as `needs_validation` with exact manual steps.
- Write `docs/reports/UI_UX_AUDIT_REPORT.md` using `REPORT_TEMPLATE.md`. Strictly read-only on UI code.

### 5. QA Handoff & Severity Scoreboard Summary
- Never claim to have run QA locally unless live Playwright QA was explicitly approved and executed.
- Print a QA handoff checklist covering CodeRabbit Verify (`@coderabbitai verify` on a PR) and explicitly mark `320/390/768/1440px` viewports, keyboard navigation, and Supabase RLS cross-tenant isolation tests as `"unverified in CodeRabbit Verify"` unless verified locally via Playwright.
- **Start the final response with a Severity Scoreboard:**
  `Confirmed: Critical X | High Y | Medium Z | Low W | Info N | Needs Validation: M | Rejected: R`
  followed by a **Targets Tested** line (`local: yes/no, live: yes/no + hostname`).
- Summarize detected stack, confirmed security findings, `needs_validation` items, CodeRabbit status, UI/UX findings, anything not inspected, report file paths, and remind the user never to commit or share `docs/reports/`.

# Differential Audit & Git History Review

> - **Related upstream files:** [../security-audit/RECONNAISSANCE.md](../security-audit/RECONNAISSANCE.md), [../security-audit/CLOUD-AND-DEPLOYMENT.md](../security-audit/CLOUD-AND-DEPLOYMENT.md)
> - **Gap filled:** Adds full Git history secret/.env leak inspection, PR/commit differential security-regression triage, and offline-safe `gitleaks`/`semgrep` detection hooks.
> - **Origin:** `custom — not from Cloudflare/CodeRabbit`

Secrets removed from `HEAD` remain recoverable in Git history, and routine PRs frequently introduce regressions by loosening auth, RLS, or CORS. Audit both the **full commit history** (for leaked credentials and `.env` files) and **recent diffs** (for security regressions).

---

## 1. Secret & `.env` History Sweep

### What to Look For
- `.env`, `.env.local`, `.env.production`, `*.pem`, `*.key`, `id_rsa`, `service-account*.json` ever committed (even if later deleted).
- API keys, OAuth client secrets, webhook signing secrets, JWT secrets, database connection URIs (`postgres://`, `mongodb+srv://`, `mysql://`), and `SUPABASE_SERVICE_ROLE_KEY`.
- Any secret ever committed to a shared or public repo must be treated as **compromised and requiring rotation**, not merely deleted in a follow-up commit.

### Safe Inspection Commands (Read-Only)
> **Redaction Rule:** Never paste raw secret values into reports or terminal logs. Redact every match to first 4 chars + `...` + last 2 chars, length, and `commit:file:line`.

```bash
# Check if .env or private key files ever existed in Git history
git log --all --full-history --stat -- '*.env*' '*.pem' '*.key' '*secret*' '*credentials*'

# Check if any .env file is currently tracked in Git
git ls-files -- '*.env*'

# Inspect recent commits for security-sensitive file changes
git log -n 30 --stat -- '*auth*' '*middleware*' '*rls*' '*migration*' '*cors*' '.github/workflows/*'
```

---

## 2. Optional Automated Tools (`gitleaks` & `semgrep`)

Detect before running; never install tools without user consent; gracefully skip and record in the report if absent.

```bash
# Safe availability checks
gitleaks version 2>/dev/null || echo "gitleaks not installed — skipping"
semgrep --version 2>/dev/null || echo "semgrep not installed — skipping"
```

When installed:
```bash
# Read-only Git history secret scan (redact findings before reporting!)
gitleaks detect --source . --no-banner --redact --report-format json --report-path docs/reports/gitleaks.json

# Read-only static ruleset scan (offline/local rules or explicit config)
semgrep scan --config auto --json --output docs/reports/semgrep.json .
```

- Always pass `--redact` to `gitleaks`.
- Parse JSON outputs and treat every hit as a **candidate** that must pass [STANDARDS-AND-FALSE-POSITIVE-GATE.md](STANDARDS-AND-FALSE-POSITIVE-GATE.md) before confirmation.
- If a tool is not installed, log `"gitleaks: skipped (not installed)"` / `"semgrep: skipped (not installed)"` in the audit report and rely on `engine-scanner.cjs` plus manual Git history checks.

---

## 3. Differential Security Regression Review

When auditing a PR, release range (`git diff <base>..HEAD`), or recent commits (`git log -p -n 20`), specifically flag:

| Regression Pattern | What to Check in Diffs |
| :--- | :--- |
| **Removed auth/role guards** | Deleted `getUser()`, `requireAuth`, `authorize()`, `@UseGuards`, or middleware matcher exclusions. |
| **Loosened RLS / policies** | New `USING (true)`, `WITH CHECK (true)`, `DISABLE ROW LEVEL SECURITY`, or `SECURITY DEFINER` without `SET search_path`. |
| **Widened CORS / CSP** | Added `*`, reflected `Origin`, `unsafe-inline`, `unsafe-eval`, or disabled CSRF checks. |
| **Downgraded validation** | Replaced strict Zod/schema allowlists with `z.any()`, `req.body` spread into ORM `.create()`/`.update()`. |
| **Disabled checks** | Added `eslint-disable`, `@ts-ignore`, `skipLibCheck`, or commented-out rate limiters/signature checks. |
| **New dangerous sinks** | Introduced `dangerouslySetInnerHTML`, `eval`, `exec`, `queryRawUnsafe`, or `NEXT_PUBLIC_*` secret vars. |

### Vulnerable vs. Safe Diff Example

**Vulnerable regression diff:**
```diff
- const { data: { user } } = await supabase.auth.getUser();
- if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
+ // Temporary bypass for debugging
  const rows = await supabase.from("orders").select("*");
```

**Safe review action:** Flag immediately as a `confirmed` auth-bypass regression with the introducing commit SHA and `file:line`.

---

## Checklist

- [ ] Checked `git ls-files` for tracked `.env` or key files.
- [ ] Checked Git history for deleted `.env`, private keys, DB URIs, and service-role keys.
- [ ] Checked whether `gitleaks` and `semgrep` are installed; ran if available or recorded as skipped.
- [ ] Reviewed recent commits / target diff range for removed auth guards, loosened RLS, widened CORS/CSP, and new sinks.
- [ ] All secret matches redacted (`first4...last2`, length, `commit:file:line`).

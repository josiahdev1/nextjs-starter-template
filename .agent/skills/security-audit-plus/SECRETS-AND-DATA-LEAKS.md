# Secrets & Sensitive Data Leaks

> - **Related upstream files:** [../security-audit/CLOUD-AND-DEPLOYMENT.md](../security-audit/CLOUD-AND-DEPLOYMENT.md), [../security-audit/DATA-ISOLATION-AND-LIFECYCLE.md](../security-audit/DATA-ISOLATION-AND-LIFECYCLE.md)
> - **Gap filled:** Adds web/mobile client-prefix rules (`NEXT_PUBLIC_*`, `VITE_*`, `EXPO_PUBLIC_*`), `SUPABASE_SERVICE_ROLE_KEY` quarantine, over-fetching/serializer leak checks, and mandatory secret redaction formatting (`first4...last2`, length, `file:line`).
> - **Origin:** `custom — not from Cloudflare/CodeRabbit`

**Mandatory Redaction Rule:** Never print real secret values in reports, findings, logs, or PRs. Redact every match to show only the **first 4 and last 2 characters**, total length, and `file:line` (e.g., `sk_l...9a (len=32) at src/billing.ts:14`).

---

## 1. Hardcoded Credentials & Client Bundle Exposure

### Checklist
- [ ] No hardcoded API keys, private keys (`-----BEGIN ... PRIVATE KEY-----`), database URIs with passwords (`postgres://user:pass@`), JWTs, or webhook signing secrets (`whsec_...`) in source or config.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` and `sb_secret_*` never appear in `"use client"` files, `components/`, `pages/`, mobile apps, or client-imported shared utilities. Server-only modules use `import "server-only"` (Next.js) or server-only boundaries.
- [ ] No sensitive env var is prefixed with `NEXT_PUBLIC_`, `VITE_`, `EXPO_PUBLIC_`, or `REACT_APP_` (anything with these prefixes is bundled into public client JS).
- [ ] `.env`, `.env.local`, `.env.production`, and key files are listed in `.gitignore` and NOT tracked in Git (`git ls-files '*.env*'`).

**Vulnerable:**
```ts
// Bundled into browser JavaScript!
const stripeKey = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;
const adminClient = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!); // inside components/
```

**Safe:**
```ts
// lib/server/supabase-admin.ts
import "server-only";
import { createClient } from "@supabase/supabase-js";
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);
```

---

## 2. Over-Fetching, Serializers & Error/Debug Leaks

### Checklist
- [ ] No `SELECT *` or unprojected ORM `findUnique()` / `findMany()` serialized directly to API responses when tables contain `password_hash`, `mfa_secret`, `reset_token`, `api_key`, or internal admin notes.
- [ ] Error handlers return sanitized messages and opaque request IDs to clients — never `err.stack`, raw SQL errors, or internal file paths.
- [ ] Debug endpoints (`/api/debug`, `/env`, `/phpinfo`, Swagger/GraphiQL in prod, `APP_DEBUG=true`, Django `DEBUG=True`) are disabled in production.
- [ ] Logs, analytics, and error trackers (Sentry, Datadog) scrub passwords, session tokens, `Authorization` headers, cookies, and regulated PII.
- [ ] Cloud/Supabase storage buckets holding private user documents are **private** (not `public: true`) and served only via short-lived signed URLs after authorization.

**Vulnerable:**
```ts
const user = await db.user.findUnique({ where: { id } });
return NextResponse.json(user); // Leaks passwordHash, mfaSecret, resetToken
```

**Safe:**
```ts
const user = await db.user.findUnique({
  where: { id },
  select: { id: true, email: true, displayName: true },
});
return NextResponse.json(user);
```

---

## Grep / Regex Hints

```bash
# Client-exposed secret env vars
rg -n '(NEXT_PUBLIC|VITE|EXPO_PUBLIC|REACT_APP)_[A-Z0-9_]*(SECRET|KEY|TOKEN|PASSWORD|PRIVATE|SERVICE_ROLE)' src/ app/ .env*

# Service-role key in source
rg -n 'SUPABASE_SERVICE_ROLE_KEY|sb_secret_' src/ app/ components/

# Private keys & connection URIs with credentials
rg -n 'BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY|(postgres|postgresql|mysql|mongodb(\+srv)?|redis)://[^/\s:@]+:[^/\s@]+@' .

# Stack trace / debug / SELECT * leaks
rg -n 'err\.stack|error\.stack|APP_DEBUG\s*=\s*true|DEBUG\s*=\s*True' src/ app/ config/
rg -n '\.select\(\s*["'\'']\*["'\'']\s*\)' src/ app/
```

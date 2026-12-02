# Variant Analysis

> - **Related upstream files:** [../security-audit/HUNTING.md](../security-audit/HUNTING.md), [../security-audit/VALIDATION-AND-REPORTING.md](../security-audit/VALIDATION-AND-REPORTING.md)
> - **Gap filled:** Adds a structured 5-step post-confirmation sibling sweep protocol, finding-family grouping, and repo-wide grep queries not detailed in upstream hunting waves.
> - **Origin:** `custom — not from Cloudflare/CodeRabbit` (inspired by Trail of Bits variant-analysis methodology)

Bugs rarely occur once. After any finding reaches `confirmed`, treat it as a pattern-discovery seed: extract the structural root cause and sweep the entire repository for every sibling path sharing the same flaw before writing the final report.

---

## Mandatory 5-Step Variant Sweep Protocol

1. **Abstract the root cause** — strip domain names and identify the structural anti-pattern:
   - Missing guard (e.g., Server Action without `getUser()` or role check).
   - Wrong guard (e.g., `getSession()` instead of `getUser()`, or checking `user.user_metadata.role`).
   - Unsafe sink (e.g., raw SQL interpolation, `dangerouslySetInnerHTML`, unvalidated redirect).
   - Policy omission (e.g., Supabase table without `ENABLE ROW LEVEL SECURITY` or missing `WITH CHECK`).
2. **Enumerate all sibling surfaces** — list every file in the same architectural layer:
   - HTTP routes (`app/api/**/route.ts`, `pages/api/**`, `routes/**`, `controllers/**`)
   - Server Actions (`"use server"` files)
   - RPCs, GraphQL resolvers, tRPC procedures, WebSocket handlers, background jobs/webhooks
   - Middleware, proxies, auth guards
   - Database migrations, SQL functions (`SECURITY DEFINER`), RLS policies
   - Frontend components consuming untrusted HTML/URLs/storage
3. **Run targeted repo-wide queries** — search with ripgrep/grep for the structural signature and its syntactic variants (async/sync, destructured vs. member access, wrapper helpers).
4. **Verify each hit against the false-positive gate** — apply [STANDARDS-AND-FALSE-POSITIVE-GATE.md](STANDARDS-AND-FALSE-POSITIVE-GATE.md) to every candidate sibling. Record upstream guards or RLS that legitimately protect a sibling rather than blindly flagging it.
5. **Group under one finding family** — report all confirmed variants under a single parent finding group (e.g., `V-01`, `V-01.1`, `V-01.2` or a shared root-cause group with a table of every affected `file:line`) so remediation fixes the entire class in one pass (ideally via a shared helper, middleware, or lint rule).

---

## Vulnerable vs. Safe Pattern Comparison

### Example: Sibling Server Actions Missing Authorization

**Vulnerable (seed + sibling variants):**
```ts
// app/actions/invoices.ts (seed finding)
"use server";
export async function deleteInvoice(id: string) {
  await db.invoice.delete({ where: { id } }); // Missing auth + tenant check
}

// app/actions/reports.ts (sibling variant discovered by sweep)
"use server";
export async function exportReport(orgId: string) {
  return db.report.findMany({ where: { orgId } }); // Same missing auth + org check
}
```

**Safe (shared enforcement at the trust boundary):**
```ts
// lib/auth/require-org-member.ts
export async function requireOrgMember(orgId: string) {
  const user = await requireAuthenticatedUser();
  const membership = await db.membership.findUnique({
    where: { userId_orgId: { userId: user.id, orgId } },
  });
  if (!membership) throw new Error("Forbidden");
  return { user, membership };
}
```

---

## Grep / Regex Sweep Hints

```bash
# 1. All Next.js Server Action files (audit every exported async function)
rg -l '"use server"|'\''use server'\''' app/ src/

# 2. All Next.js Route Handlers (verify auth + CSRF + validation on each)
rg -l 'export async function (GET|POST|PUT|PATCH|DELETE)\b' app/ src/

# 3. Express / Fastify / Hono routes without auth middleware
rg -n '\.(get|post|put|patch|delete)\s*\(\s*['"'"'"][^'"'"'"]+['"'"'"]\s*,\s*(async\s*)?\(' src/ routes/

# 4. Supabase tables created without matching ENABLE ROW LEVEL SECURITY
rg -n 'CREATE TABLE' supabase/migrations/
rg -n 'ENABLE ROW LEVEL SECURITY' supabase/migrations/

# 5. Raw HTML / SQL / command sinks across the entire repo
rg -n 'dangerouslySetInnerHTML|innerHTML\s*=|queryRawUnsafe|\$executeRawUnsafe|DB::raw|child_process' src/ app/

# 6. Trusting unverified session or editable user metadata
rg -n 'getSession\s*\(|user_metadata\.' src/ app/
```

---

## Variant Sweep Checklist

- [ ] Every confirmed finding has a documented root-cause pattern.
- [ ] All sibling routes, Server Actions, RPCs, queries, components, and middleware paths were swept.
- [ ] Every sibling hit was checked for upstream guards or RLS before confirmation.
- [ ] All confirmed variants are grouped under one finding family with a complete `file:line` inventory.
- [ ] Remediation addresses the class (shared guard/helper/policy) rather than patching only the first instance.

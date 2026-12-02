# Platform-Specific Security Checklists

> - **Related upstream files:** [../security-audit/CLOUD-AND-DEPLOYMENT.md](../security-audit/CLOUD-AND-DEPLOYMENT.md), [../security-audit/DESKTOP-MOBILE-AND-LOCAL-IPC.md](../security-audit/DESKTOP-MOBILE-AND-LOCAL-IPC.md), [../security-audit/AI-AND-LLM.md](../security-audit/AI-AND-LLM.md)
> - **Gap filled:** Adds stack-concrete checklists for Supabase, Next.js, Cloudflare Workers/Pages, Expo/mobile, Laravel/PHP, and LLM tool-permission scoping (with vulnerable-vs-safe examples and grep hints).
> - **Origin:** `custom — not from Cloudflare/CodeRabbit`

Apply only the sections matching the **detected stack** from repository manifests.

---

## 1. Supabase (Postgres, Auth, Storage, Realtime)

- [ ] **RLS on every exposed table:** Every table in `public` (or exposed schemas) has `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`.
- [ ] **Policy correctness:** Separate `SELECT`, `INSERT`, `UPDATE`, `DELETE` policies with both `USING` and `WITH CHECK`. Flag `USING (true)` or `WITH CHECK (true)` on tenant/user tables.
- [ ] **`SECURITY DEFINER` functions:** Must set `SET search_path = ''` (or `public, pg_temp` with fully qualified schema names) and explicitly verify `auth.uid()` / caller role; revoke `EXECUTE` from `PUBLIC`/`anon` when privileged.
- [ ] **Views:** Use `WITH (security_invoker = true)` on Postgres 15+ views so underlying RLS is respected.
- [ ] **Storage policies:** Private buckets enforce `storage.objects` RLS policies checking bucket ID and folder/owner prefix (`(storage.foldername(name))[1] = auth.uid()::text`).
- [ ] **Realtime:** Channels enforce RLS/authorization (never broadcast private tenant rows on public unauthenticated channels).
- [ ] **`anon` vs `service_role`:** `SUPABASE_SERVICE_ROLE_KEY` is strictly server-only and never exposed to client bundles; server code uses `supabase.auth.getUser()` (never `getSession()`) to trust identity.

```bash
rg -n 'SECURITY DEFINER|USING\s*\(\s*true\s*\)|WITH CHECK\s*\(\s*true\s*\)|DISABLE ROW LEVEL SECURITY' supabase/
```

---

## 2. Next.js (App Router & Pages Router)

- [ ] **Server Actions (`"use server"`):** Every exported Server Action is a public HTTP POST endpoint — verify authentication, authorization, and Zod input validation inside every action.
- [ ] **Middleware bypass defense:** Never rely solely on `middleware.ts` for auth; enforce auth in Server Components, Route Handlers, and Server Actions (defense against matcher gaps and header/path bypasses).
- [ ] **Route Handlers (`app/api/**/route.ts`):** Verify auth, authorization, and CSRF/Origin checks on state-changing handlers.
- [ ] **`NEXT_PUBLIC_*` hygiene:** Only non-secret public identifiers (e.g., `NEXT_PUBLIC_SUPABASE_URL`, publishable keys) use `NEXT_PUBLIC_`.
- [ ] **Server-to-Client prop serialization:** Never pass full DB models or secret fields from Server Components to Client Components.

```bash
rg -n '"use server"|'\''use server'\''' app/ src/
rg -n 'NEXT_PUBLIC_[A-Z0-9_]*(SECRET|PRIVATE|SERVICE_ROLE|PASSWORD|TOKEN)' .
```

---

## 3. Cloudflare Workers & Pages

- [ ] **`wrangler.toml` / `wrangler.jsonc`:** No hardcoded secrets in `[vars]` (secrets must use `wrangler secret put` / `.dev.vars` ignored by Git).
- [ ] **Bindings & least privilege:** D1, R2, KV, Durable Objects, and Service Bindings enforce auth and tenant scoping before reading/writing keys.
- [ ] **Headers & caching:** Authenticated responses set `Cache-Control: private, no-store` so edge caches never leak one user's response to another; security headers (`CSP`, `HSTS`, `X-Content-Type-Options`) are applied consistently.

---

## 4. Expo / React Native & Mobile

- [ ] **Secure storage:** Tokens, refresh keys, and sensitive PII stored in `expo-secure-store` / Keychain / Keystore — never `AsyncStorage`, `SharedPreferences`, or unencrypted SQLite.
- [ ] **Deep links & universal links:** Validate incoming scheme/host/path parameters; never execute privileged actions or navigate to arbitrary WebView URLs from unvalidated deep links.
- [ ] **Bundle secrets:** `EXPO_PUBLIC_*` contains zero private API secrets; certificate pinning / TLS verification is never disabled in production.

---

## 5. Laravel / PHP

- [ ] **Mass assignment:** Models define explicit `$fillable` (never `$guarded = []` on user/billing/role models) and controllers pass `$request->validated()` (never `$request->all()`).
- [ ] **Authorization:** Policies / Gates / `$this->authorize()` enforced on every controller action and route model binding.
- [ ] **SQL & Blade:** No unsanitized `DB::raw()` / `whereRaw()` interpolation; no unescaped `{!! $userInput !!}` in Blade templates.
- [ ] **Dependencies & debug:** `APP_DEBUG=false` in prod; run `composer audit` when available.

---

## 6. LLM & AI Applications (OWASP LLM Top 10)

- [ ] **Prompt injection:** Untrusted user/web/document content is delimited from system instructions and never treated as authoritative policy.
- [ ] **Tool-permission scope (Excessive Agency):** LLM tools enforce the calling user's identity and least-privilege permissions on the server; destructive/financial/external-send actions require explicit human confirmation.
- [ ] **Data exfiltration & RAG isolation:** Vector/RAG queries filter by `tenant_id` and user ACLs **before** injecting retrieved chunks into the prompt; disallow arbitrary URL/image markdown rendering that leaks context via query strings.
- [ ] **Output handling:** Treat LLM output as untrusted — sanitize before rendering in HTML/Markdown, parameterize before SQL, and never pass raw model output to `eval`/shell.

**Vulnerable (unscoped LLM tool call trusting model-supplied `userId`):**
```ts
const deleteAccountTool = tool({
  execute: async ({ userId }) => {
    await db.user.delete({ where: { id: userId } }); // Prompt injection can target any userId!
  },
});
```

**Safe (server-bound principal + explicit confirmation for destructive tools):**
```ts
const deleteAccountTool = tool({
  execute: async (_args, { sessionUserId, humanConfirmed }) => {
    if (!humanConfirmed) throw new Error("Explicit user confirmation required");
    await db.user.delete({ where: { id: sessionUserId } });
  },
});
```

```bash
rg -n 'tools\s*:\s*\{|tool\s*\(|function_call|dangerouslyAllowBrowser' src/ app/
```

# Injection, Authentication, Authorization & Business Logic

> - **Related upstream files:** [../security-audit/ATTACK-CLASSES.md](../security-audit/ATTACK-CLASSES.md), [../security-audit/CLIENT-SIDE.md](../security-audit/CLIENT-SIDE.md), [../security-audit/WEB-PROTOCOL-AND-AUTH.md](../security-audit/WEB-PROTOCOL-AND-AUTH.md), [../security-audit/PROTOCOLS-RPC-AND-MESSAGING.md](../security-audit/PROTOCOLS-RPC-AND-MESSAGING.md)
> - **Gap filled:** Adds a framework-concrete sink reference, mass-assignment/OAuth checks, and a dedicated money/state-machine business-logic & TOCTOU race-condition checklist with vulnerable-vs-safe examples and grep hints.
> - **Origin:** `custom — not from Cloudflare/CodeRabbit`

High-impact application vulnerabilities arise where untrusted input reaches a dangerous interpreter or bypasses an authorization/state-machine invariant.

---

## 1. Injection & Client-Side Execution

| Class | High-Risk Sinks | Safe Pattern |
| :--- | :--- | :--- |
| **XSS** | `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, raw SVG upload/render, unsanitized Markdown (`rehype-raw`), `javascript:` hrefs | Use JSX text escaping; sanitize rich HTML with DOMPurify (forbidding `<script>`/`on*`/`javascript:`); validate URLs to `https:`/`http:`/`mailto:`. |
| **SQL / NoSQL Injection** | `$queryRawUnsafe`, `$executeRawUnsafe`, `DB::raw`, `sequelize.query`, `cursor.execute(f"...")`, unvalidated Mongo `$where`/`$regex`/operator objects | Use parameterized queries (`$1`, `?`, ORM typed builders); validate filter objects with strict schemas (reject keys starting with `$`). |
| **Command / Template Injection** | `child_process.exec`, `execSync`, `shell: true`, `os.system`, `subprocess(..., shell=True)`, `eval`, `new Function`, untrusted SSTI templates | Use `execFile`/`spawn` with `shell: false` and explicit argument arrays; never pass user input to `eval` or template compilers. |
| **SSRF** | `fetch(userUrl)`, `axios.get(userUrl)`, webhook callbacks, PDF/image fetchers | Allowlist schemes (`https:`) and hostnames; resolve DNS and block loopback (`127.0.0.0/8`, `::1`), RFC1918, link-local/metadata (`169.254.169.254`); disable or re-validate redirects. |
| **Open Redirect** | `redirect(req.query.next)`, `res.redirect(returnTo)` | Allow only relative paths matching `/^\/(?!\/)/` (single leading slash, no `//evil.com` or `\@`) or an explicit host allowlist. |
| **Path Traversal & File Upload** | `path.join(base, userFilename)`, unsanitized `originalname`, trusting client `Content-Type` | Resolve canonical path and assert `resolved.startsWith(baseDir + path.sep)`; generate random storage keys; verify magic bytes and enforce size/MIME allowlists. |
| **Unsafe Deserialization** | `pickle.loads`, `yaml.load` (without `SafeLoader`), PHP `unserialize()`, `node-serialize` | Use JSON with schema validation (`zod`, `pydantic`); use `yaml.safe_load`. |

---

## 2. Authentication, Session & Access Control

### Checklist
- [ ] **IDOR / BOLA:** Every object read/update/delete verifies ownership or tenant membership (`WHERE id = $1 AND org_id = $sessionOrgId`), never trusting client-supplied IDs alone.
- [ ] **BFLA:** Admin, staff, and internal endpoints enforce server-side role checks from trusted DB/JWT claims (never editable `user_metadata` or hidden form fields).
- [ ] **Mass Assignment:** Request payloads are parsed through an explicit field allowlist (Zod/DTO/Laravel `$fillable`) before `.create()`/`.update()`.
- [ ] **CSRF:** State-changing cookie-authenticated endpoints verify anti-CSRF tokens or `Origin`/`Referer` + `SameSite=Lax`/`Strict` cookies.
- [ ] **Session Fixation & Logout:** Session IDs rotate on login/privilege change; logout revokes server-side sessions (`signOut({ scope: "global" })` when revoking all devices).
- [ ] **OAuth State & PKCE:** OAuth/OIDC flows generate and verify cryptographic `state` (bound to session cookie) and PKCE `code_verifier`/`code_challenge` (`S256`).
- [ ] **Password Reset & OTP:** Reset tokens are high-entropy (`>= 32` random bytes), stored hashed, single-use, short-lived, rate-limited, and never leaked in `Referer`/logs or predictable responses.

---

## 3. Race Conditions, TOCTOU & Business-Logic Abuse

### Checklist
- [ ] **Double-Spend / Quota Bypass:** Balance debits, coupon redemptions, seat reservations, and one-time tokens execute inside an atomic database transaction with row locking (`SELECT ... FOR UPDATE`) or conditional atomic update (`UPDATE wallets SET balance = balance - $1 WHERE id = $2 AND balance >= $1`).
- [ ] **Client-Trusted Totals/Prices:** Server recomputes prices, discounts, tax, and quantities from authoritative DB records — never trusts `amount`, `price`, `role`, or `status` from the client.
- [ ] **Workflow State Skipping:** Multi-step flows (checkout, KYC, approval) enforce valid state transitions on the server.

**Vulnerable (TOCTOU double-spend):**
```ts
const wallet = await db.wallet.findUnique({ where: { userId } });
if (wallet.balance < amount) throw new Error("Insufficient funds");
await db.wallet.update({ where: { userId }, data: { balance: wallet.balance - amount } });
```

**Safe (atomic conditional update):**
```ts
const updated = await db.$executeRaw`
  UPDATE wallets SET balance = balance - ${amount}
  WHERE user_id = ${userId} AND balance >= ${amount}
`;
if (updated === 0) throw new Error("Insufficient funds");
```

---

## Grep / Regex Hints

```bash
# XSS & dangerous DOM sinks
rg -n 'dangerouslySetInnerHTML|innerHTML\s*=|document\.write\s*\(|rehypeRaw' src/ app/

# Command / code execution
rg -n 'child_process|execSync\s*\(|shell\s*:\s*true|\beval\s*\(|new Function\s*\(' src/ app/

# Mass assignment & unvalidated spreads
rg -n '\.(create|update|upsert)\(\s*\{\s*data\s*:\s*(req\.body|body|await\s+req\.json\(\))' src/ app/

# Open redirect candidates
rg -n 'redirect\(\s*(req\.query|searchParams\.get|body\.)' src/ app/
```

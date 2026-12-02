# Insecure Defaults & Fail-Open Audit

> - **Related upstream files:** [../security-audit/WEB-PROTOCOL-AND-AUTH.md](../security-audit/WEB-PROTOCOL-AND-AUTH.md), [../security-audit/CLOUD-AND-DEPLOYMENT.md](../security-audit/CLOUD-AND-DEPLOYMENT.md)
> - **Gap filled:** Adds explicit fail-open checklists ("what happens when an env var, header, or store is missing/empty/malformed?"), timing-safe webhook verification, and grep hints; links to upstream for HTTP framing, session lifecycle, and federated auth.
> - **Origin:** `custom — not from Cloudflare/CodeRabbit`

Security controls must **fail closed** (deny access, reject token, block request) whenever configuration, environment variables, headers, external stores, or cryptographic parameters are missing, empty, or malformed.

**Core audit question for every control:**
> *"What happens if this env var, header, cookie, claim, or backing store is missing, empty, `undefined`, or malformed?"*

---

## 1. Auth Middleware & Proxies

### Checklist
- [ ] Missing `Authorization` header or session cookie returns `401`/`403` (never falls through to `next()`).
- [ ] Missing auth secret or env var throws at startup or fails closed (never skips verification when `!process.env.AUTH_SECRET`).
- [ ] Middleware matcher covers all protected paths, including trailing slashes, case variations, and Next.js Server Actions (`POST` to page routes).
- [ ] Auth is re-verified inside each handler/action (defense-in-depth — never rely solely on edge middleware).

**Vulnerable (fail-open on missing secret or catch):**
```ts
export function authMiddleware(req, res, next) {
  if (!process.env.API_KEY) return next(); // FAIL-OPEN in misconfigured prod
  try {
    verifyToken(req.headers.authorization);
    return next();
  } catch {
    return next(); // FAIL-OPEN on malformed token
  }
}
```

**Safe (fail-closed):**
```ts
export function authMiddleware(req, res, next) {
  const expected = process.env.API_KEY;
  if (!expected) return res.status(503).json({ error: "Auth unavailable" });
  try {
    req.user = verifyToken(req.headers.authorization);
    return next();
  } catch {
    return res.status(401).json({ error: "Unauthorized" });
  }
}
```

---

## 2. JWT Verification

### Checklist
- [ ] `jwt.verify()` is used — never `jwt.decode()` for auth decisions.
- [ ] Explicit algorithm allowlist is pinned (e.g., `algorithms: ["RS256"]` or `["ES256"]`).
- [ ] `"none"` algorithm is rejected; `ignoreExpiration: true` is never set.
- [ ] `exp`, `nbf`, `iss`, and `aud` are explicitly validated.
- [ ] No RS256/HS256 key-confusion path (asymmetric public key cannot be treated as an HMAC secret).
- [ ] `kid` / `jku` / `x5u` headers are never trusted to fetch arbitrary keys or read local files.

**Vulnerable:**
```ts
const payload = jwt.decode(token); // No signature check
// or:
const payload = jwt.verify(token, publicKey, { ignoreExpiration: true });
```

**Safe:**
```ts
const payload = jwt.verify(token, publicKey, {
  algorithms: ["RS256"],
  issuer: process.env.JWT_ISSUER,
  audience: process.env.JWT_AUDIENCE,
  clockTolerance: 5,
});
```

---

## 3. CORS

### Checklist
- [ ] `Access-Control-Allow-Origin: *` is never paired with `Access-Control-Allow-Credentials: true`.
- [ ] Request `Origin` header is never blindly reflected (`res.setHeader("Access-Control-Allow-Origin", req.headers.origin)`).
- [ ] Origin allowlist uses exact-match comparison (not `.includes()` or unanchored regex like `/example\.com/`).
- [ ] `null` origin is not allowlisted for authenticated endpoints.

**Vulnerable:**
```ts
app.use(cors({ origin: true, credentials: true })); // Reflects arbitrary Origin with credentials
```

**Safe:**
```ts
const ALLOWED_ORIGINS = new Set(["https://app.example.com"]);
app.use(cors({
  origin(origin, cb) {
    if (!origin) return cb(null, false);
    return cb(null, ALLOWED_ORIGINS.has(origin));
  },
  credentials: true,
}));
```

---

## 4. Webhooks

### Checklist
- [ ] Signature is verified against the **raw request body** before JSON parsing.
- [ ] Comparison uses constant-time `crypto.timingSafeEqual` (equal-length check first) — never `===`.
- [ ] Replay window is enforced using the signed timestamp (e.g., reject if `|now - ts| > 300s`).
- [ ] Missing webhook secret fails closed (`500`/`503`), never bypasses verification.

**Vulnerable:**
```ts
if (req.headers["x-signature"] !== expectedSig) return res.status(401).end(); // Non-timing-safe
```

**Safe:**
```ts
const sigBuf = Buffer.from(sigHeader ?? "", "utf8");
const expBuf = Buffer.from(expectedSig, "utf8");
if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
  return res.status(401).end();
}
```

---

## 5. Rate Limiters

### Checklist
- [ ] Auth, OTP, password-reset, and expensive endpoints enforce rate limits.
- [ ] Documented behavior when Redis/Upstash/store env var is missing or unreachable: auth/OTP endpoints must fail closed or fall back to an in-memory/edge limiter, never silently disable throttling.
- [ ] Client IP is derived from a trusted proxy header (e.g., `CF-Connecting-IP` behind Cloudflare), never raw spoofable `X-Forwarded-For` without trusted-proxy validation.

---

## 6. Cookies, CSP & Security Headers

### Checklist
- [ ] Session/auth cookies set `HttpOnly`, `Secure`, and `SameSite=Lax` (or `Strict`).
- [ ] Security headers present: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`), `Referrer-Policy: strict-origin-when-cross-origin`.
- [ ] CSP avoids `unsafe-inline` / `unsafe-eval` for scripts where feasible (prefer per-request nonces or hashes).

---

## 7. Supabase & Cloud Policies

### Checklist
- [ ] Every exposed Postgres table has `ENABLE ROW LEVEL SECURITY` (default-deny when no policy matches).
- [ ] Policies never use `USING (true)` or `WITH CHECK (true)` on user/tenant write or private-read tables.
- [ ] Cloud IAM / Cloudflare bindings / storage buckets default to private with least-privilege scopes.

---

## Grep / Regex Hints

```bash
# Fail-open env checks & permissive catch blocks
rg -n 'if\s*\(\s*!process\.env\.[A-Z0-9_]+\s*\)\s*(return\s+next\(\)|return\s+true)' src/ app/

# JWT decode / none / ignoreExpiration
rg -n 'jwt\.decode\s*\(|ignoreExpiration\s*:\s*true|algorithms?\s*:\s*\[[^\]]*none' src/ app/

# Permissive CORS
rg -n 'Access-Control-Allow-Origin.*\*|origin\s*:\s*(true|["'\'']\*["'\''])' src/ app/

# Non-timing-safe signature compare
rg -n '(signature|hmac|digest).*(===|!==)' src/ app/

# Insecure cookie flags
rg -n 'httpOnly\s*:\s*false|secure\s*:\s*false|sameSite\s*:\s*["'\'']none["'\'']' src/ app/
```

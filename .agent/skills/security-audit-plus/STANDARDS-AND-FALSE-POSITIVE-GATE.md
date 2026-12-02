# Standards Mapping & False-Positive Gate

> - **Related upstream files:** [../security-audit/VALIDATION-AND-REPORTING.md](../security-audit/VALIDATION-AND-REPORTING.md), [../security-audit/report-schema.json](../security-audit/report-schema.json)
> - **Gap filled:** Adds verified-only OWASP ASVS 5.0 mapping, CVSS v4.0 scoring guidance, a 5-point refutation gate, and the `docs/reports/findings-extensions.md` sidecar contract (because upstream `report-schema.json` enforces `additionalProperties: false`).
> - **Origin:** `custom — not from Cloudflare/CodeRabbit`

Every confirmed finding must survive a mandatory refutation check and be mapped to verifiable security standards without guesswork.

---

## 1. Finding Lifecycle & Schema Alignment

Use Cloudflare's exact `findings.json` verdict values (`confirmed`, `needs_validation`, `rejected`). Never emit `false_positive` or `refuted` as a verdict value (map any refuted candidate strictly to `"verdict": "rejected"`):

| Verdict (`findings.json`) | Meaning & Requirements | Severity Assigned? |
| :--- | :--- | :--- |
| **`confirmed`** | Exploit path traced end-to-end with `file:line` evidence for **source**, **sink**, and **missing control**, plus a concrete boundary violation and observed or owner-observable result. | **Yes** (`critical` \| `high` \| `medium` \| `low` \| `informational`) |
| **`needs_validation`** | Source-grounded and plausible, but decisive verification is blocked (e.g., runtime config, external proxy, missing sandbox). Must list exact `blockers` and `validation_plan` stating what evidence would confirm or refute it. | **Never** (omit severity; never auto-fix) |
| **`rejected`** | Checked and disproven (refuted) during validation. Must record exact `reason` (e.g., upstream guard, framework auto-escaping, RLS policy, or passing test). | **Never** |

> **Schema Preservation Rule:** Vendored [../security-audit/report-schema.json](../security-audit/report-schema.json) sets `"additionalProperties": false` on all verdict objects. Do **not** add ASVS, CVSS, or variant-group keys to `findings.json` and do **not** edit `report-schema.json`. Record ASVS 5.0 IDs, CVSS v4.0 vectors, and variant-group mappings in `docs/reports/FINDINGS-DETAIL.md` and in the sidecar file `docs/reports/findings-extensions.md`.

---

## 2. Mandatory Refutation Gate (Run Before Confirming)

Before any candidate is promoted to `confirmed`, actively attempt to **disprove** it by checking all five controls:

1. **Upstream Guard:** Does middleware, a layout, an API gateway, a router guard, or a caller already enforce authentication, authorization, CSRF, or rate limiting before this code executes?
2. **Framework Protection:** Does the framework neutralize the sink automatically (e.g., React JSX text escaping, parameterized ORM bindings, Next.js built-in Server Action Origin check, Laravel CSRF middleware)?
3. **Input Validation & Sanitization:** Is the untrusted input strictly validated (Zod/Valibot/Joi/enum allowlist) or sanitized (DOMPurify with safe config) between source and sink?
4. **Database / Infrastructure Control:** Does Postgres RLS (`USING` / `WITH CHECK`), database role least-privilege, or read-only replica routing already enforce tenant isolation?
5. **Scope & Tests:** Is the code test-only, fixture/seed-only, dead/unreachable, or explicitly disproven by an existing security regression test?

If **any** control blocks the exploit path, mark the candidate `refuted` (`"verdict": "rejected"`). If a required control lives outside the repository (e.g., Cloudflare WAF, production env vars, live Supabase RLS not in migrations) and cannot be verified locally, mark it `needs_validation`.

---

## 3. OWASP ASVS 5.0 Mapping Rule

Map every `confirmed` finding to an **OWASP ASVS 5.0** requirement ID **only when you can verify the exact requirement ID against the official OWASP ASVS 5.0 specification**.

- **Strict Anti-Hallucination Rule:** Never guess, approximate, or recycle older ASVS 4.0 numbering as ASVS 5.0. If the official ASVS 5.0 document is not available in the session to verify the exact ID, write:
  ```text
  ASVS 5.0: unverified (category: <e.g., Access Control / Validation / Authentication>)
  ```
- When verified against the official ASVS 5.0 text, cite the exact ID and title (e.g., `ASVS 5.0 V<chapter>.<section>.<req> — <verified title>`).

---

## 4. CVSS v4.0 Scoring Guidance

Score every `confirmed` finding with a **CVSS v4.0** Base vector (`CVSS:4.0/AV:_/AC:_/AT:_/PR:_/UI:_/VC:_/VI:_/VA:_/SC:_/SI:_/SA:_`) and numeric score (0.0–10.0), calibrated to the demonstrated impact:

| Metric | Values | Guidance |
| :--- | :--- | :--- |
| `AV` (Attack Vector) | `N` (Network), `A` (Adjacent), `L` (Local), `P` (Physical) | Use `N` for internet-reachable HTTP/API endpoints. |
| `AC` (Attack Complexity) | `L` (Low), `H` (High) | `H` only if attacker must overcome specific target-controlled conditions. |
| `AT` (Attack Requirements) | `N` (None), `P` (Present) | `P` if deployment-specific precondition or race window is required. |
| `PR` (Privileges Required) | `N` (None), `L` (Low), `H` (High) | `N` = unauthenticated, `L` = standard user, `H` = admin. |
| `UI` (User Interaction) | `N` (None), `P` (Passive), `A` (Active) | `P` = victim visits page (stored XSS); `A` = victim clicks link/submits (CSRF/reflected XSS). |
| `VC`/`VI`/`VA` (Vulnerable System) | `H`, `L`, `N` | Confidentiality, Integrity, Availability impact on the vulnerable app. |
| `SC`/`SI`/`SA` (Subsequent System) | `H`, `L`, `N` | Impact on other systems (e.g., browser session in XSS, downstream DB/cloud). |

- Severity alignment: `9.0–10.0` Critical · `7.0–8.9` High · `4.0–6.9` Medium · `0.1–3.9` Low · `0.0` Informational.
- Overall severity must **never** exceed demonstrated impact (see `security-audit/SKILL.md` severity anchors).
- If you cannot compute the exact CVSS v4.0 lookup table score offline, provide the exact vector string and mark the numeric score as `estimated` (e.g., `CVSS:4.0/AV:N/AC:L/AT:N/PR:L/UI:N/VC:H/VI:H/VA:N/SC:N/SI:N/SA:N (estimated High)`).

---

## Checklist

- [ ] Every `confirmed` finding has `file:line` for source, sink, and missing control.
- [ ] All 5 refutation checks were executed and documented.
- [ ] Every `needs_validation` item has zero severity and explicit confirmation criteria.
- [ ] Every `refuted` item is recorded as `"verdict": "rejected"` in `findings.json` with a concrete `reason`.
- [ ] ASVS 5.0 IDs are either verified against the official spec or explicitly marked `ASVS 5.0: unverified`.
- [ ] CVSS v4.0 vector matches demonstrated preconditions and impact.

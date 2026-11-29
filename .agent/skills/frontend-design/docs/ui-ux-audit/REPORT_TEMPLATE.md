# UI/UX Audit Report (Report-Only — No UI Code Modified)

> **Policy:** This audit is strictly report-only. Zero UI components, layouts, or styling files were modified.
>
> **Verdicts:** `confirmed` | `needs_validation` | `rejected`
>
> **Severity Anchors (for `confirmed` findings only):**
> - `high`: Blocks or seriously impairs a task for a group of users (keyboard trap, unlabeled form fields, unreadable text, controls clipped or unreachable at 390px).
> - `medium`: Real friction, but a workaround exists.
> - `low`: Polish or best-practice gap.
> - `info`: Observation with no direct user blockage.

---

## Detected Stack
- **Web / Mobile Frameworks:** <framework(s)> — evidence: `<path/to/package.json>`
- **Styling / Component System:** <Tailwind / shadcn/ui / CSS Modules / Flutter / RN> — evidence: `<path>`

---

## Scope and Coverage
*(Populated from `frontend-design/docs/ui-ux-audit/CHECKLIST.md`)*

| Area | Status | Evidence Path(s) |
| :--- | :--- | :--- |
| Navigation and routing | `checked` \| `not checked` \| `not applicable` | `<path>` |

---

## Summary Counts
- **Confirmed:** `<total>` (High: `<n>`, Medium: `<n>`, Low: `<n>`, Info: `<n>`)
- **Needs Validation:** `<n>` *(no severity assigned)*
- **Rejected Candidates:** `<n>`

---

## Findings

| ID | Verdict | Severity | Location (`file:line`) | Rule ID | WCAG | Issue | Recommendation | How to Find / Reproduce |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| UX-001 | `confirmed` | `high` | `src/components/Form.tsx:42` | `UX-A11Y-05` | `1.3.1/3.3.2` | Input uses placeholder only without label. | Add `<label htmlFor="email">` or `aria-label`. | Inspect `Form.tsx:42` or run `ui-ux-scan.cjs`. |

---

## Needs Validation (Runtime Checks)
*(Runtime items that could not be verified statically; no severity assigned.)*

- **[NV-UX-001] <Runtime Check Name>:** <Exact steps to run manually once the app is started.>

---

## Not Inspected
- `<path or file type>` — <reason skipped, e.g., generated build output, `.swift`/`.kt` not statically scanned, or out of scope>.

---

## Quick Wins (Top 5 Highest-Impact, Low-Effort Fixes)
1. `<UX-ID>` — <1-line description of high-impact low-effort fix>

---

## Appendix: Scanner Output Counts
- **Command:** `node frontend-design/scripts/ui-ux-scan.cjs <target-dir>`
- **Files Scanned:** `<n>` (skipped >1 MB: `<n>`)
- **Scanned File Types:** `<list>`
- **Skipped File Types:** `<list>`
- **Per-Rule Candidate Counts:**
  - `<RULE_ID>`: `<count>` *(note if capped at 50)*

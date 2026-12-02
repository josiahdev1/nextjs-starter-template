# Report-Only UI/UX Audit Checker

A reusable, zero-dependency, **strictly report-only** UI/UX checker for web and mobile applications. It surfaces accessibility, responsive layout, stability (CLS), theming, motion, and mobile UI defects without ever modifying application UI code, layouts, or styles.

---

## When to Use
- During **Run A** of a full-system audit alongside `security-audit`.
- Before major UI releases, redesigns, or accessibility reviews on web (Next.js, React, Vue, Svelte, Astro, HTML/CSS) or mobile (React Native/Expo, Flutter) projects.

---

## 5-Step Procedure
1. **Detect Stack:** Identify the web/mobile frameworks and UI component libraries from repository manifests (see [../../../SKILL.md](../../../SKILL.md)).
2. **Run the Static Scanner (Read-Only):**
   ```bash
   node frontend-design/scripts/ui-ux-scan.cjs <target-dir>
   ```
   *(Prints candidates to stdout and creates no files. Pass `--format md --out <target-dir>/docs/reports/UI_UX_AUDIT_REPORT.md` only after verifying `docs/reports/` is in the target's `.gitignore`.)*
3. **Verify Every Candidate:** Open the source code around each candidate hit and classify it as `confirmed`, `needs_validation`, or `rejected` using [HOW_TO_FIND.md](HOW_TO_FIND.md). **A scanner hit is NOT a finding until verified in source.**
4. **Complete System Coverage:** Work through [CHECKLIST.md](CHECKLIST.md) for areas static analysis cannot see (navigation, forms, modals, contrast, keyboard traps, screen readers, mobile safe areas, loading/empty/error states).
5. **Live Playwright Responsive QA (Optional — Requires User Permission to Run App/URL):** When the user approves live browser QA (or provides a running URL), pair with your installed Playwright skill and follow [PLAYWRIGHT_QA.md](PLAYWRIGHT_QA.md) across `320px`–`1920px` viewports for overflow, clipping, touch targets, broken images, button/modal interactions, console/network errors, keyboard focus, and screenshot review.
6. **Write the Ticket-Ready Report:** Populate `docs/reports/UI_UX_AUDIT_REPORT.md` using [REPORT_TEMPLATE.md](REPORT_TEMPLATE.md) so confirmed `UX-XXX` tickets can be handed directly to an AI coding agent for branch-isolated fixes and Playwright re-verification. If there are zero confirmed issues, still write the report with coverage status and `"No confirmed issues"`.

---

## Limits & Strict Report-Only Rule
- **Strictly read-only on UI code:** Never edit components, layouts, CSS, or styles during this audit.
- **Static analysis limits:** Visual contrast, real keyboard focus traps, dynamic reflow at 200% zoom, screen reader announcements, and slow-network CLS require runtime verification (see [HOW_TO_FIND.md](HOW_TO_FIND.md#runtime-checks)). Only start the app if the user explicitly allows it; otherwise record runtime items as `needs_validation` with exact steps.
- **File caps:** Skips `node_modules`, `.git`, build outputs, `vendor`, `Pods`, files over 1 MB, and caps hits at 50 per rule.

---
name: frontend-design
description: "UI/UX architecture, WCAG accessibility, responsive web/mobile layouts, design tokens, Tailwind CSS v4 (OKLCH), and shadcn/ui standards. Use before creating, modifying, or auditing UI components, pages, layouts, forms, or dashboards."
metadata:
  author: "Josiah Danielle Gallenero (Josiah)"
---

# Frontend Design & UI Architecture Skill

Universal UI/UX engineering standards for responsive **web and mobile** interfaces across frameworks (Next.js, React, Vue, Svelte, Astro, React Native/Expo, Flutter).

> **Framework-Specific Reference:** Load [references/shadcn-nextjs.md](references/shadcn-nextjs.md) **only when `components.json` or `shadcn/ui` is detected** in the target project.

---

## 1. Universal UI/UX Standards (All Web & Mobile Frameworks)
- **Design System & Token Discipline:** Use semantic design tokens (`background`, `surface`, `foreground`, `muted`, `border`, `primary`, `destructive`) rather than hard-coded hex/rgb colors so light, dark, and high-contrast themes stay consistent.
- **Accessibility (WCAG 2.2 AA+):**
  - Provide meaningful `alt` text on informative images (and `alt=""` on purely decorative images).
  - Give every icon-only button or link an accessible name (`aria-label`, visually hidden text, or Flutter `tooltip` / React Native `accessibilityLabel`).
  - Use native interactive elements (`<button>`, `<a>`) instead of clickable `<div>`/`<span>` wrappers; if a custom control is unavoidable, supply `role`, `tabIndex={0}`, and keyboard activation (`Enter`/`Space`).
  - Preserve visible keyboard focus indicators (`focus-visible`)—never remove `outline` without a visible replacement.
  - Associate every form control with a visible `<label>` (or `aria-label`/`aria-labelledby`); never rely on `placeholder` alone.
  - Maintain color contrast `>= 4.5:1` for normal text (`>= 3:1` for large text and UI components).
- **Responsive & Mobile-Ready Layouts:**
  - Never disable pinch-zoom (`user-scalable=no` or `maximum-scale=1`).
  - Ensure zero horizontal overflow from `360px`/`390px` mobile to `1440px+` desktop; avoid fixed widths `>= 300px` without responsive bounds (`max-w-full`, `w-full`).
  - Keep body copy `>= 12px` (ideally `14px–16px`), interactive targets `>= 24px` minimum (WCAG 2.5.8) and `>= 44x44px` recommended on touch devices, and prefer `dvh`/`svh` over `100vh` on mobile.
- **Stability & Motion:**
  - Reserve image/media dimensions (`width`/`height` or `aspect-ratio`) and use structural skeletons matching content dimensions to prevent Cumulative Layout Shift (CLS).
  - Honor `prefers-reduced-motion` whenever CSS animations or transitions are used.

---

## 2. Report-Only UI/UX Audit (`docs/reports/UI_UX_AUDIT_REPORT.md`)
When auditing an existing application's UI/UX, **this phase is strictly read-only on UI code**—do **NOT** edit components, layouts, CSS, or styles.
1. Run the static scanner (`node frontend-design/scripts/ui-ux-scan.cjs <target-dir>`), then open the source code around each candidate and classify it as `confirmed`, `needs_validation`, or `rejected` (a scanner hit is NOT a finding until verified; see [docs/ui-ux-audit/HOW_TO_FIND.md](docs/ui-ux-audit/HOW_TO_FIND.md)).
2. Work through [docs/ui-ux-audit/CHECKLIST.md](docs/ui-ux-audit/CHECKLIST.md) for areas static analysis cannot see.
3. Verify `docs/reports/` is in the target's `.gitignore` (add it if needed), then write `docs/reports/UI_UX_AUDIT_REPORT.md` using [docs/ui-ux-audit/REPORT_TEMPLATE.md](docs/ui-ux-audit/REPORT_TEMPLATE.md). Even if there are zero confirmed issues, still write the report with coverage and `"No confirmed issues"`.
4. Full procedure and limits: [docs/ui-ux-audit/README.md](docs/ui-ux-audit/README.md).

---

## Related Skills
- Master Router: [../SKILL.md](../SKILL.md)
- Canonical Engineering & Security Rules: [../engineering-skills/SKILL.md](../engineering-skills/SKILL.md)
- Web & Backend Engineering: [../web-backend-engineering/SKILL.md](../web-backend-engineering/SKILL.md)
- Mobile Engineering & Safe-Area Layouts: [../mobile-engineering/SKILL.md](../mobile-engineering/SKILL.md)
- Supabase Realtime & SSR Hydration: [../supabase-realtime-data/SKILL.md](../supabase-realtime-data/SKILL.md)

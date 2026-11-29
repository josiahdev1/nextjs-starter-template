# Entire-System UI/UX Coverage Checklist

Track coverage across every applicable area of the audited application. Copy this table into `docs/reports/UI_UX_AUDIT_REPORT.md` under **Scope and Coverage** and set every row's status to `checked`, `not checked`, or `not applicable` with an evidence path.

| # | Area | Status (`checked` / `not checked` / `not applicable`) | Evidence Path(s) |
| :--- | :--- | :--- | :--- |
| 1 | Navigation and routing (menus, breadcrumbs, active states, deep links) | `not checked` | `<path>` |
| 2 | Every primary page / screen inventory | `not checked` | `<path>` |
| 3 | Forms and validation messages (labels, inline errors, submit states) | `not checked` | `<path>` |
| 4 | Tables and lists (overflow, pagination, sorting, virtualization) | `not checked` | `<path>` |
| 5 | Modals, dialogs, sheets, and drawers (focus trap, Esc close, backdrop) | `not checked` | `<path>` |
| 6 | Loading, empty, and error states (skeletons, retry actions) | `not checked` | `<path>` |
| 7 | Auth screens (sign-in, sign-up, reset password, MFA/OTP) | `not checked` | `<path>` |
| 8 | Settings and profile screens | `not checked` | `<path>` |
| 9 | Dashboards, KPI cards, and charts | `not checked` | `<path>` |
| 10 | Media (images, icons, video/audio, alt text, aspect ratios) | `not checked` | `<path>` |
| 11 | Notifications, alerts, and toasts (`aria-live`, dismissibility) | `not checked` | `<path>` |
| 12 | Theming and dark mode (semantic tokens, no hard-coded contrast breaks) | `not checked` | `<path>` |
| 13 | Responsive breakpoints (`320px`, `390px`, `768px`, `1024px`, `1440px`) | `not checked` | `<path>` |
| 14 | Keyboard navigation and visible focus indicators | `not checked` | `<path>` |
| 15 | Screen reader semantics (landmarks, headings, ARIA names/roles) | `not checked` | `<path>` |
| 16 | Color contrast (`>= 4.5:1` text, `>= 3:1` UI components) | `not checked` | `<path>` |
| 17 | Motion and `prefers-reduced-motion` handling | `not checked` | `<path>` |
| 18 | Performance and layout stability (CLS, image dimensions, skeletons) | `not checked` | `<path>` |
| 19 | Mobile safe areas, gestures, touch targets (`>= 44px`), and permission prompts | `not checked` | `<path>` |
| 20 | Localization, long text overflow, and i18n expansion | `not checked` | `<path>` |

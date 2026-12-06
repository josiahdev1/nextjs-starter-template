# Live Playwright QA Playbook (Mobile, Tablet & Desktop)

> **Pairs with your installed Playwright skill / Playwright MCP or CLI.** Merges live browser QA directly into `frontend-design`'s canonical report (`docs/reports/UI_UX_AUDIT_REPORT.md`) so UI/UX and responsiveness stay in **one** report — separate from `security-audit` (`REPORT.md` / `findings.json`) with zero overlap.

---

## Operating Rule (Read-Only QA vs. Fix Pass)

- **Browser Mode Choice (Ask Before Running):**
  - **Headed (Visible Chrome — Recommended for Visual Debugging):** Run Playwright with `--headed` (`headless: false`) and/or pair with **Chrome DevTools MCP** (`chrome-devtools`, `a11y-debugging`, `debug-optimize-lcp`, `memory-leak-debugging`) so the user can watch every viewport, click, focus ring, and layout check live.
  - **Headless (Fast Automated):** Run non-interactively in headless mode when visual watching is not requested.
- **QA Audit Mode (Default / Run A when user explicitly approves starting the app or gives a URL):**
  - Strictly **read-only on source code**. Launch the app locally (or open the provided preview URL) in Playwright / Chrome DevTools, run all checks below, capture screenshots into `docs/reports/screenshots/` (inside `.gitignore`d `docs/reports/`), and write ticket-ready findings (`UX-001`, `UX-002`, ...) into `docs/reports/UI_UX_AUDIT_REPORT.md`.
  - If the user has **not** approved starting the app, do **not** start it — list these checks under `## Needs Validation (Runtime Checks)`.
- **Fix & Re-Verify Mode (Ticket Handoff):**
  - When the user hands `docs/reports/UI_UX_AUDIT_REPORT.md` to an AI coding agent to fix approved `UX-XXX` tickets, work on a dedicated branch, fix **only** confirmed `UX-XXX` items, and **re-run Playwright** on every affected viewport to prove zero regressions before closing each ticket.

---

## 1. Mandatory Viewport & Device Matrix

Test every target route/screen across all breakpoints (prefer headless mode unless visual debugging is requested):

| Class | Viewport (`W × H`) | Emulation | What It Catches |
| :--- | :---: | :--- | :--- |
| Small Mobile | `320 × 568` | `isMobile: true`, `hasTouch: true` | Horizontal overflow, clipped text, `h-dvh` cutoffs, crushed buttons |
| Standard Mobile | `390 × 844` | `isMobile: true`, `hasTouch: true` | Touch-target sizing (`>= 44×44px`), sticky bars, safe-area overlap |
| Large Mobile | `430 × 932` | `isMobile: true`, `hasTouch: true` | Card wrapping, font scaling, modal fit |
| Tablet Portrait | `768 × 1024` | `hasTouch: true` | Awkward `sm:`/`md:` grid breakpoint transitions |
| Laptop | `1280 × 800` | Desktop pointer | Short-viewport vertical clipping (`h-dvh`, hero fold fit) |
| Desktop | `1440 × 900` | Desktop pointer | Wide-container balance, line length (`60–75ch`), split-grid alignment |
| Wide Desktop | `1920 × 1080` | Desktop pointer | Max-width framing, stretched elements, excessive whitespace |

---

## 2. Automated DOM & Geometry Invariants (Run at Every Viewport)

Evaluate these directly in the live browser (never guess from CSS source alone):

1. **Zero Horizontal Overflow:**
   - Assert `document.documentElement.scrollWidth <= window.innerWidth`.
   - Identify any offending element whose `getBoundingClientRect().right > window.innerWidth + 1`.
2. **Zero Vertical Clipping on Single-Screen (`h-dvh` / `overflow-hidden`) Views:**
   - Verify primary heading (`h1`), primary CTA button/link, and key interactive containers stay within `0 <= rect.top` and `rect.bottom <= window.innerHeight`.
3. **Interactive Target Size & Readability:**
   - On mobile (`<= 768px`), flag visible `<button>` / `<a>` controls smaller than `44×44px` (`high` if `< 24×24px` per WCAG 2.5.8, `medium` if `< 44×44px`).
   - Flag visible UI text with computed `fontSize < 12px` (or primary body copy `< 14px`).
4. **Assets, Images & Web Fonts:**
   - Assert every visible `<img>` has `img.complete && img.naturalWidth > 0` (catches 404/broken logos and icons immediately).
   - Verify web fonts (`await document.fonts.ready`) loaded without falling back to system serif/sans unexpectedly.

---

## 3. Interactive Flows, Runtime Health & Accessibility

Use Playwright user-visible locators (`getByRole`, `getByLabel`, `getByText`) and web-first assertions (`expect(locator).toBeVisible()`):

1. **Zero Runtime Errors:**
   - Attach listeners before navigation: fail/flag any `console.error`, uncaught `pageerror`, or unexpected `4xx`/`5xx` network response (e.g., missing image, broken API call, CDN failure).
2. **Real Interaction Verification:**
   - Click every visible navigation item, tab, filter pill, modal trigger, copy button, and form control.
   - Verify state actually changes (`aria-pressed`, `aria-current`, visible panel switch, modal open/close).
   - Verify modals close cleanly on `Escape` and backdrop click, and restore focus to the trigger button.
3. **Keyboard-Only Walkthrough:**
   - Press `Tab` / `Shift+Tab` across interactive controls; confirm visible focus indicator (`focus-visible`) on every control and zero keyboard traps.
4. **Reduced-Motion Emulation:**
   - Emulate `prefers-reduced-motion: reduce` and confirm animations, transitions, and 3D loops pause or disable cleanly while interactive controls remain usable.
5. **Chrome DevTools Performance & Memory Checks (when Chrome DevTools MCP is available):**
   - Run **`a11y-debugging`** for ARIA, contrast, and semantic landmarks.
   - Run **`debug-optimize-lcp`** on primary landing/dashboard routes to flag slow Largest Contentful Paint or render-blocking assets.
   - Run **`memory-leak-debugging`** across 5–10 SPA/admin route or modal open/close cycles to verify zero detached-DOM memory leaks.

---

## 4. Visual & Anti-AI-Slop Screenshot Review

Capture screenshots at `320×568`, `390×844`, `768×1024`, and `1440×900` (save inside `docs/reports/screenshots/`). Inspect each screenshot as a senior UI/UX engineer for:
- Cramped spacing, colliding borders, awkward 1-word orphan line wraps, or unreadable low-contrast text.
- AI-slop tells (purple/indigo neon gradients, glowing blobs/orbs, bounce/pulse gimmicks, cluttered multi-card walls).
- Broken alignment between text columns, media/3D canvases, and action buttons.

---

## 5. Ticket-Ready Output in `docs/reports/UI_UX_AUDIT_REPORT.md`

Record every confirmed Playwright finding in `docs/reports/UI_UX_AUDIT_REPORT.md` using [REPORT_TEMPLATE.md](REPORT_TEMPLATE.md) with:
- Stable ticket ID (`UX-001`, `UX-002`, ...) and severity (`high` / `medium` / `low` / `info`)
- Exact viewport(s) affected, Playwright locator (`getByRole(...)`), and source `file:line`
- Observed DOM/pixel/console evidence + screenshot path (`docs/reports/screenshots/<file>.png`)
- Concrete **Fix Spec** and **Playwright Re-Verify Check** so any AI coding agent can pick up the ticket, fix it cleanly, and prove it passes.

# How to Find UI/UX Issues (Static & Runtime Guide)

Use this reference to verify every candidate emitted by `frontend-design/scripts/ui-ux-scan.cjs`, rule out false positives, and run manual/runtime checks.

---

## Static Rules & Verification Matrix

| Rule ID | What Is Wrong | Who It Hurts & Why (WCAG) | How to Find It (Scanner / Grep / Manual) | Common False Positives to Rule Out | Severity |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `UX-A11Y-01` | `<img>` without `alt` attribute | Screen-reader users hear raw filenames (WCAG 1.1.1) | Scanner `UX-A11Y-01`; `rg '<img(?![^>]*alt=)'`; inspect JSX/HTML | Decorative images using `alt=""` (valid) | `medium` |
| `UX-A11Y-02` | Icon-only button/link with no accessible name | Screen-reader/voice users get unlabeled control (WCAG 4.1.2) | Scanner `UX-A11Y-02`; `rg '<button[^>]*>\s*<[A-Z]\w*Icon'`; inspect DOM accessibility tree | Label provided via `aria-label`, `aria-labelledby`, `sr-only`, or parent tooltip wrapper | `high` |
| `UX-A11Y-03` | Clickable `div`/`span` without `role`, `tabIndex`, and key handler | Keyboard-only and AT users cannot reach or activate control (WCAG 2.1.1) | Scanner `UX-A11Y-03`; `rg '<(div\|span)[^>]*onClick'`; test with `Tab` + `Enter`/`Space` | Backdrop/overlay click-to-dismiss paired with an accessible close button and `Esc` handler | `high` |
| `UX-A11Y-04` | Focus outline removed without replacement | Keyboard users lose track of focus position (WCAG 2.4.7) | Scanner `UX-A11Y-04`; `rg 'outline-none\|outline:\s*(none\|0)'`; Tab through interactive controls | Replaced by `focus-visible:ring-*` or `:focus-visible` custom border/shadow | `high` |
| `UX-A11Y-05` | Form control without label (placeholder-only) | Screen-reader & cognitive users lose field context once typing (WCAG 1.3.1, 3.3.2) | Scanner `UX-A11Y-05`; `rg '<(input\|select\|textarea)'`; verify `<label for/htmlFor>` or `aria-label` | Custom `<Field>` wrapper injecting `htmlFor`/`id` via context | `high` |
| `UX-A11Y-06` | Viewport blocks zoom (`user-scalable=no`, `maximum-scale=1`) | Low-vision mobile users cannot pinch-zoom (WCAG 1.4.4) | Scanner `UX-A11Y-06`; `rg 'user-scalable=no\|maximum-scale=1'` | None — always remove zoom locks | `high` |
| `UX-A11Y-07` | Missing `lang` on `<html>` | Screen readers mispronounce page language (WCAG 3.1.1) | Scanner `UX-A11Y-07`; `rg '<html(?![^>]*lang=)'` | Dynamic `lang` injected by framework document template | `medium` |
| `UX-A11Y-08` | Positive `tabIndex` (`> 0`) | Breaks predictable keyboard focus order (WCAG 2.4.3) | Scanner `UX-A11Y-08`; `rg 'tabIndex=\{?[1-9]'` | None — use DOM order + `0`/`-1` | `medium` |
| `UX-A11Y-09` | `<a href="#">` or `javascript:` used as button | Wrong semantics, breaks Space activation & middle-click (WCAG 4.1.2) | Scanner `UX-A11Y-09`; `rg '<a[^>]*href=["\x27](#\|javascript:)'` | Skip-to-content anchor targeting `#main-content` | `medium` |
| `UX-A11Y-10` | Autoplaying audio/video without `muted` or `controls` | Disrupts screen-reader audio & startles users (WCAG 1.4.2) | Scanner `UX-A11Y-10`; `rg '<(video\|audio)[^>]*autoPlay'` | Background silent `<video autoPlay muted loop playsInline>` | `medium` |
| `UX-RESP-01` | `100vh` / `h-screen` full-height containers | Mobile browser chrome clips bottom CTAs (N/A) | Scanner `UX-RESP-01`; `rg '100vh\|h-screen'` | Desktop-only split panes or fallback paired with `100dvh` | `low` |
| `UX-RESP-02` | Fixed width `>= 300px` without `max-w-full` | Causes horizontal scroll on 360px/390px screens (N/A) | Scanner `UX-RESP-02`; `rg 'w-\[[3-9]\d{2}px\]\|width:\s*[3-9]\d{2}px'` | Inside `overflow-x-auto` table or paired with `max-w-full` | `medium` |
| `UX-RESP-03` | Text under `12px` (`10px`–`11px`) | Hard to read on mobile & low-DPI screens (N/A) | Scanner `UX-RESP-03`; `rg 'text-\[[1-9]px\]\|text-\[1[01]px\]\|font-size:\s*1[01]px'` | Non-essential decorative watermark or compact chart tick | `medium` |
| `UX-RESP-04` | Very small interactive targets (`<= 24px`) | Hard to tap for touch/motor-impaired users (WCAG 2.5.8) | Scanner `UX-RESP-04`; `rg '<(button\|Button\|a)[^>]*size-[1-6]'` | Small visual icon inside a larger padded hit area (`p-2.5` / `min-h-11`) | `low` |
| `UX-RESP-05` | HTML `<head>` missing `<meta name="viewport">` | Mobile browsers zoom out to desktop width (N/A) | Scanner `UX-RESP-05`; check HTML entry layouts | Next.js App Router injecting viewport via `export const viewport` | `medium` |
| `UX-CLS-01` | `<img>` / `<Image>` without dimensions, `fill`, or aspect ratio | Causes layout jumps as images load (N/A) | Scanner `UX-CLS-01`; `rg '<(img\|Image)\b'` | Parent container fixes explicit aspect ratio & size | `medium` |
| `UX-THEME-01` | Hard-coded hex/rgb colors in components | Breaks dark mode & high-contrast themes (N/A) | Scanner `UX-THEME-01`; `rg '(bg\|text\|border)-\[#'` | Brand logo SVG or chart series palette | `low` |
| `UX-MOTION-01` | Animations present without `prefers-reduced-motion` | Triggers vestibular discomfort (WCAG 2.3.3) | Scanner `UX-MOTION-01`; `rg 'prefers-reduced-motion\|motion-reduce'` | Global CSS reset handling `prefers-reduced-motion` in external stylesheet | `low` |
| `UX-MOB-01` | RN `Pressable`/`Touchable*` icon without `accessibilityLabel` | VoiceOver/TalkBack reads unlabeled touchable (WCAG 4.1.2) | Scanner `UX-MOB-01`; `rg '<(Pressable\|Touchable)'` | Contains `<Text>` child providing accessible label | `high` |
| `UX-MOB-02` | `allowFontScaling={false}` in React Native | Blocks OS Dynamic Type / font scaling (WCAG 1.4.4) | Scanner `UX-MOB-02`; `rg 'allowFontScaling=\{false\}'` | Fixed icon glyph font (not readable prose) | `medium` |
| `UX-MOB-03` | RN `<ScrollView>` rendering `.map()` list | Drops frames & spikes memory on long lists (N/A) | Scanner `UX-MOB-03`; `rg -U '<ScrollView[\s\S]*?\.map\('` | Static 3–5 item chip row or short settings list | `medium` |
| `UX-MOB-04` | RN screens present without SafeArea usage | Content overlaps notch/Dynamic Island/home bar (N/A) | Scanner `UX-MOB-04`; `rg 'SafeAreaView\|useSafeAreaInsets'` | Navigation shell wraps all screens in `SafeAreaProvider` | `low` |
| `UX-MOB-05` | Flutter `IconButton` without `tooltip`, or `GestureDetector` without `Semantics` | Screen readers announce unlabeled button/gesture (WCAG 4.1.2) | Scanner `UX-MOB-05`; `rg 'IconButton\|GestureDetector'` | Wrapped in ancestor `Semantics` / `Tooltip` widget | `medium` |

---

## Runtime Checks

Static analysis cannot verify visual rendering, live focus order, or runtime states. **Do NOT start the application unless the user explicitly permits it.** If runtime checks cannot be run, record each applicable item in `docs/reports/UI_UX_AUDIT_REPORT.md` under **Needs Validation** with exact reproduction steps:

1. **Keyboard-only walkthrough:** Navigate every primary flow using only `Tab`, `Shift+Tab`, `Enter`, `Space`, and `Esc`; confirm no keyboard traps and visible focus rings on every control.
2. **Viewport matrix (`320px`, `390px`, `768px`, `1024px`, `1440px`):** Verify zero unintended horizontal scroll, unclipped badges/headers, and reachable primary actions.
3. **200% zoom & reflow:** Zoom browser to 200% (WCAG 1.4.4 / 1.4.10) and verify text wraps cleanly without overlapping or disappearing controls.
4. **Dark mode & contrast measurement:** Measure foreground/background contrast (`>= 4.5:1` body text, `>= 3:1` large text & UI controls) in both light and dark modes.
5. **Reduced motion:** Enable OS "Reduce Motion" (`prefers-reduced-motion: reduce`) and confirm non-essential animations stop or simplify.
6. **Slow-network CLS check:** Throttle network (Slow 3G) and observe initial load/hydration for layout jumps (`CLS < 0.1`) and structural skeletons.
7. **Screen reader smoke test:** Test key pages/forms with VoiceOver (macOS/iOS), TalkBack (Android), or NVDA (Windows).
8. **Loading, empty, and error states:** Trigger empty lists, API 500s, and slow fetches to confirm clear feedback and recovery actions.
9. **Long text & i18n expansion:** Test 40%+ longer strings and long unbroken words/emails for truncation and overflow handling.
10. **Offline behavior on mobile:** Toggle Airplane Mode and confirm graceful offline indicators, local cache reads, and queued retries without crashes.

---
name: mobile-engineering
description: "Mobile engineering standards for React Native, Expo, Flutter, iOS, and Android apps: offline/local state, Keychain/Keystore secret storage, deep links, device permissions, hardware APIs, 60/120fps performance, and mobile builds."
metadata:
  author: "Josiah Danielle Gallenero (Josiah)"
---

# Mobile Engineering Skill

> **Author:** Josiah Danielle Gallenero (**Josiah**)

Production standards for building secure, responsive, offline-resilient mobile applications across **React Native / Expo**, **Flutter**, **iOS (Swift)**, and **Android (Kotlin)**.

---

## 1. Architecture & Navigation
- **File-Based & Typed Routing**: Prefer typed routes (e.g., Expo Router, React Navigation typed param lists, GoRouter) and centralize route definitions so deep links and in-app transitions share one contract.
- **Separation of Concerns**: Keep UI screens thin; isolate API clients, local persistence, hardware adapters, and business rules in dedicated service/domain modules.
- **Safe Area & Responsive Layout**: Always respect system insets (`SafeAreaView` / `useSafeAreaInsets`), dynamic text scaling, keyboard avoidance (`KeyboardAvoidingView`), and foldables/tablets without clipped actions or horizontal overflow.

---

## 2. Offline-First & Local Storage
- **Right Store for the Data**:
  - **Secrets & Tokens**: Store auth tokens, refresh tokens, and encryption keys exclusively in OS-backed hardware-encrypted storage (`expo-secure-store`, iOS Keychain, Android Keystore / EncryptedSharedPreferences). **Never** store tokens or sensitive PII in plaintext `AsyncStorage`, `SharedPreferences`, or `UserDefaults`.
  - **Structured & Relational Data**: Use local SQLite (`expo-sqlite`, WatermelonDB, Drift, Room, CoreData) for offline queues, sync caches, and large datasets.
  - **Fast Key-Value Preferences**: Use MMKV or `AsyncStorage` strictly for non-sensitive UI preferences and feature flags.
- **Sync & Conflict Handling**: Design mutations with idempotency keys, optimistic UI rollback on server rejection, exponential backoff retries, and clear offline/syncing indicators.

---

## 3. Deep Links, Universal Links & App Links
- **Validate Every Incoming Link**: Treat deep link URLs (`myapp://...`), Universal Links (iOS `apple-app-site-association`), and Android App Links (`assetlinks.json`) as untrusted external input.
- **Allowlist Routes & Params**: Parse and validate all query/path parameters with strict schemas before navigating or triggering state changes. Never pass unvalidated deep-link URLs directly into `WebView`, `Linking.openURL`, or authenticated mutations.
- **Auth-Gated Destinations**: If a deep link targets a protected screen while unauthenticated, store the validated destination path in memory, complete authentication, and then redirect safely.

---

## 4. Permissions & Device Hardware (Camera, GPS, Notifications, Biometrics)
- **Just-in-Time Requests**: Request permissions (camera, photo library, location, microphone, notifications, Bluetooth) only when the user triggers the feature—never dump all permission dialogs on first launch.
- **Graceful Denial & Recovery**: Handle `denied` and `permanently denied` states cleanly with clear rationale UI and a direct button to open OS App Settings.
- **Minimal Scope & Battery Hygiene**:
  - Request foreground location before background location; stop GPS listeners and camera sessions immediately on screen blur/unmount.
  - Use OS biometric prompts (`expo-local-authentication`, `LocalAuthentication`, `BiometricPrompt`) backed by Keychain/Keystore cryptographic keys rather than boolean local flags.

---

## 5. Mobile Performance & Reliability
- **60/120fps Rendering**: Run animations and gestures on the native UI thread (e.g., `react-native-reanimated`, native drivers) and avoid heavy synchronous work on the JS/main thread.
- **Virtualized Lists**: Use virtualized lists (`FlashList`, `FlatList` with stable `keyExtractor` and memoized row items, `ListView.builder`) for any dynamic feed; never render large collections in a plain `ScrollView`.
- **Media & Network Efficiency**: Cache remote images (`expo-image` / `FastImage` / `cached_network_image`), paginate API responses, compress uploads client-side before sending, and cancel in-flight requests on unmount.
- **Zero-Crash Error Handling**: Wrap navigation trees in error boundaries, log handled/unhandled crashes with scrubbed PII (Sentry/Crashlytics), and avoid force-unwrapping nullable payloads.

---

## 6. Mobile Security & Release Builds
- Follow canonical build-time secret quarantine and API security rules in [../engineering-skills/SKILL.md](../engineering-skills/SKILL.md).
- **Zero Embedded Binary Secrets**: Never bundle admin keys or server credentials into mobile binaries (APK/IPA files are trivially decompiled); route privileged calls through authenticated backend APIs.
- **WebView & IPC Hardening**: Disable arbitrary file access and untrusted JavaScript bridges in WebViews; restrict loaded origins to HTTPS allowlists.
- **Signing & Release Pipelines**: Keep keystores, provisioning profiles, and signing certificates outside Git (managed via EAS Secrets / CI vaults). Enable code shrinking/obfuscation (R8/ProGuard) on Android release builds, test release builds on physical devices, and verify OTA updates (e.g., EAS Update) only target compatible native runtime versions.

---

## 7. Report-Only Mobile UI/UX Audit (`docs/reports/UI_UX_AUDIT_REPORT.md`)

When auditing mobile screens (safe areas, touch targets `>= 44x44px`, keyboard avoidance, dynamic text scaling, contrast, offline/loading states), **this phase is strictly read-only on UI code**. Run `node frontend-design/scripts/ui-ux-scan.cjs <target-dir>` and record verified mobile findings in `docs/reports/UI_UX_AUDIT_REPORT.md` using the single canonical template at [../frontend-design/docs/ui-ux-audit/REPORT_TEMPLATE.md](../frontend-design/docs/ui-ux-audit/REPORT_TEMPLATE.md).

---

## Related Skills
- Master Router: [../SKILL.md](../SKILL.md)
- Universal Engineering Standards: [../engineering-skills/SKILL.md](../engineering-skills/SKILL.md)
- Web & Backend Engineering: [../web-backend-engineering/SKILL.md](../web-backend-engineering/SKILL.md)
- UI/UX & Frontend Design: [../frontend-design/SKILL.md](../frontend-design/SKILL.md)
- Defensive Security Audit (including Mobile/IPC): [../security-audit/SKILL.md](../security-audit/SKILL.md)
- GitHub PR & Design Doc Workflows: [../github-writing-templates/SKILL.md](../github-writing-templates/SKILL.md)

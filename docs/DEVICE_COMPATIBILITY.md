# Device Compatibility

Date: 2026-12-22 (Batch 16D follow-up)
Repo: `D:\p` (master, HEAD at report time: `911a81f`)

## Tested

| Platform | Device/Runtime | Result | Evidence |
|---|---|---|---|
| Web (real browser) | Chrome (Playwright channel=chrome, headless) + Expo static export (`dist-web-b16c` served on localhost:4173) + real Spring Boot backend + real PostgreSQL 16.10 | **PASS** (48/48: smoke 10/10, comprehensive 38/38) | `docs/E2E_TEST_RESULTS.md`, `D:\Temp\opencode\b16c-e2e-final\results.json` |
| Backend API | Spring Boot jar + Java 25.0.1 runtime, real PostgreSQL 16.10 (`personal_ai_os_e2e`) | PASS (used by real browser E2E; prior Batch 16 backend suite 32/32) | `docs/E2E_TEST_RESULTS.md` |
| Web export build | Expo web export (`npx expo export --platform web --output-dir dist-web-b16c`) | PASS | Batch 16C export log (`D:\Temp\opencode\b16c_export4.log`) |

## Partially tested / blocked

| Platform | Target | Status | Reason / evidence |
|---|---|---|---|
| Android physical device | Infinix Note 10 | **BLOCKED** | `adb devices -l` (2026-12-21) showed no connected/authorized device (`D:\Android\Sdk\platform-tools\adb.exe`). No install/launch/logcat possible. |
| Android debug APK (fresh) | Local Gradle build (`assembleDebug`) | **IN PROGRESS** | Batch 16D build3 running (PID 11220, log `D:\Temp\opencode\b16c_gradle_build3.log`, active clang++/ninja/Java observed 2026-12-22 00:51:20). build2 interrupted by harness restart. No fresh APK artifact verified yet. Stale APK (2026-12-17, SHA-256 `F89BDD6DA06282DBA0783CAA0FA84B0276A0724A6855CCAF64DD38E1A20C7881`) is not current proof. |
| Android emulator | N/A | NOT TESTED | No emulator run in this session. |
| iOS | N/A | NOT TESTED | No iOS environment. |

## Browser E2E coverage note

Real Chrome E2E covered: registration/login/logout/session-expiry-on-reload behavior, protected-route redirect, onboarding gate, dashboard/modules/profile/activity/assistant/search navigation, Finance/Productivity/Study/Career/Workspace/Automation CRUD + reload persistence, Workspace real upload/download SHA-256 proof, Activity notification read/unread/dismiss, Assistant real 503 provider error handling, theme toggle/persistence, responsive mobile/tablet viewports, and console/network audit. It did **not** cover native Android, real SMTP, S3, or public deployment.

## Compatibility notes

- Mobile API base URL defaults: Android emulator `http://10.0.2.2:8080/api/v1`, web/iOS simulator `http://localhost:8080/api/v1` (`src/api/config.ts`).
- Physical Android device requires reachable LAN/HTTPS backend URL via `EXPO_PUBLIC_API_BASE_URL`.
- Web refresh token is intentionally memory-only (`src/lib/secure-storage.ts`); full browser reload requires re-login. This was verified.
- Backend CORS must include the web origin (`http://localhost:4173` used for Batch 16C).

# Device Compatibility

Date: 2026-12-22 (Batch 16E)
Repo: `D:\p` (master, HEAD at report time: `53b1fa2`)

## Tested

| Platform | Device/Runtime | Result | Evidence |
|---|---|---|---|
| Web (real browser) | Chrome (Playwright channel=chrome, headless) + Expo static export (`dist-web-b16c` served on `http://localhost:4173`) + real Spring Boot backend (`http://localhost:8080`) + real PostgreSQL 16.10 | **PASS** (48/48: smoke 10/10, comprehensive 38/38) | `docs/E2E_TEST_RESULTS.md`, `D:\Temp\opencode\b16e-e2e\results.json` |
| Backend API | Spring Boot jar on Java 25.0.1 runtime, real PostgreSQL 16.10 (`personal_ai_os_e2e`) | **PASS** (health 200 UP; Maven suite 32/32 PASS; used by real browser E2E) | `docs/E2E_TEST_RESULTS.md`, `D:\Temp\opencode\b16e_mvn_test.log` |
| Web export / preview | Expo web static export + `serve -s` on port 4173 | **PASS** (HTTP 200; verified in real browser) | `docs/E2E_TEST_RESULTS.md` |
| Android debug APK (fresh build) | Local Gradle `assembleDebug` | **PASS** (BUILD SUCCESSFUL 38m 18s; metadata + signature + zipalign verified; delivery copy SHA-256 matched) | `docs/ANDROID_RELEASE_BUILD.md` |

## Not tested / blocked

| Platform | Target | Status | Reason / evidence |
|---|---|---|---|
| Android physical device | Infinix Note 10 | **BLOCKED** | `adb devices -l` (2026-12-22) showed no connected/authorized device. Install/launch/login/navigation/upload/logcat NOT TESTED. |
| Android emulator | N/A | NOT TESTED | No emulator run in this session. |
| iOS | N/A | NOT TESTED | No iOS environment. |
| Docker runtime / public deployment | N/A | NOT TESTED | Local host processes only; no public URL deployed. |

## Browser E2E coverage note

Real Chrome E2E covered: registration/login/logout/session-expiry-on-reload behavior, protected-route redirect, onboarding gate, dashboard/modules/profile/activity/assistant/search navigation, Finance/Productivity/Study/Career/Workspace/Automation CRUD + reload persistence, Workspace real upload/download SHA-256 proof, Activity notification read/unread/dismiss, Assistant real 503 provider error handling, theme toggle/persistence, responsive mobile/tablet viewports, and console/network audit. It did **not** cover native Android, real SMTP, S3, or public deployment.

## Compatibility notes

- Mobile API base URL defaults: Android emulator `http://10.0.2.2:8080/api/v1`, web/iOS simulator `http://localhost:8080/api/v1` (`src/api/config.ts`); override with `EXPO_PUBLIC_API_BASE_URL`.
- Physical Android device requires a reachable LAN/HTTPS backend URL baked at build time (`EXPO_PUBLIC_API_BASE_URL`); localhost/10.0.2.2 are not valid for a physical device.
- Web refresh token is intentionally memory-only (`src/lib/secure-storage.ts`); full browser reload requires re-login. Verified in E2E.
- Backend CORS must include the web origin (`http://localhost:4173` verified).
- Debug APK is signed with the Android Debug certificate only; not a release/distributable production build.

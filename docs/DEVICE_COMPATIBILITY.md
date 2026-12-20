# Device Compatibility

Date: 2026-12-20
Repo: `D:\p`

## Tested

| Platform | Device/Runtime | Result | Evidence |
|---|---|---|---|
| Backend API | Java 21 + Spring Boot 4.2.0 on Windows, real PostgreSQL 16.10 | PASS (API E2E core flows) | `docs/E2E_TEST_RESULTS.md` |
| Web (static export build) | Expo web export (previously built) | PASS (export/build evidence) | Batch 13 `npx expo export --platform web` PASS |

## Not tested / blocked

| Platform | Target | Status | Reason |
|---|---|---|---|
| Android physical device | Infinix Note 10 | BLOCKED | `adb devices -l` showed no connected/authorized device (`D:\Android\Sdk\platform-tools\adb.exe`) |
| Android emulator | N/A | NOT TESTED | No emulator run in this session |
| Browser interactive (Chrome) | Chrome (installed) + Expo web | PARTIAL PASS | Real Playwright smoke executed (real backend/PG): 10 PASS / 7 FAIL (selector/script limits), 17 checks. Core auth/dashboard/module navigation passed. Full scenario coverage incomplete. |
| iOS | N/A | NOT TESTED | No iOS environment |

## Compatibility notes

- Mobile API base URL defaults: Android emulator `http://10.0.2.2:8080/api/v1`, web/iOS simulator `http://localhost:8080/api/v1` (`src/api/config.ts`).
- Physical Android device requires reachable LAN/HTTPS backend URL via `EXPO_PUBLIC_API_BASE_URL` (localhost/10.0.2.2 not valid for physical device).
- Backend CORS currently configured via `ALLOWED_ORIGINS` env; web origins must be explicit.

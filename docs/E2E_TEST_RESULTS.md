# E2E Test Results

Date: 2026-12-21 (Batch 16C verification update; prior Batch 16B baseline 2026-12-20)
Repo: `D:\p` (master)
Commits under test:
- App/E2E fixes: `911a81f` (`test(e2e): expand real-browser smoke suite with full module CRUD coverage`, includes `59ced33` automation fix and `69e8927` assistant error-visibility fix)
- Evidence commit: this Batch 16C docs update commit (see git log)

Environment: local Windows, real Expo web static export (`dist-web-b16c` served by `npx serve -s` on `http://localhost:4173`), real Spring Boot backend jar (`backend/target/personal-ai-os-backend-0.1.0.jar`, Java 25.0.1) on `http://localhost:8080`, real PostgreSQL 16.10 on `127.0.0.1:5432` (`personal_ai_os_e2e`, Flyway-migrated), real Chrome (Playwright channel `chrome`, headless). No mocked API responses.

## Summary

| Area | Result |
|---|---|
| Real browser E2E (Chrome + real web + real backend + real PostgreSQL) | **PASS** (48/48 checks: smoke 10/10, comprehensive 38/38) |
| Workspace upload/download proof (real backend storage) | **PASS** (uploaded real `.txt` fixture; download SHA-256 matched upload SHA-256) |
| TypeScript (`npx tsc --noEmit`) | **PASS** (Batch 16C rerun after app fixes) |
| Expo web export (`npx expo export --platform web --output-dir dist-web-b16c`) | **PASS** (Batch 16C rerun after app fixes) |
| Android debug APK (fresh build from current HEAD) | **IN PROGRESS / NOT COMPLETE** (Batch 16D build3 still running; active CMake/native compile observed 2026-12-22; stale 2026-12-17 APK unchanged; no fresh APK produced yet) |
| Android physical device E2E (Infinix Note 10) | **BLOCKED** (no device connected/authorized via ADB) |
| Backend integration (real PostgreSQL) | PASS in prior Batch 16 evidence (32/32); no backend source changes in Batch 16C |

## Batch 16B result correction (evidence-based)

The old Batch 16B smoke report was **not trustworthy** for registration/navigation success. Evidence from `D:\Temp\opencode\b16-e2e\`:

- `02-register-filled.png`, `03-after-register.png`, `04-after-login.png`, `nav-Automation.png`, and `after-reload.png` all show the **Create Account** screen with placeholder values (`you@example.com`, `At least 8 characters`).
- The script never submitted registration successfully; it also never completed real login.
- `B03_dashboard` passed falsely via generic body-text matching; `B_reload` was not a meaningful authenticated persistence check.

### 7 Batch 16B FAILs investigated

Source: `D:\Temp\opencode\b16-e2e\results.json` (17 checks, 10 pass / 7 fail), screenshots in `D:\Temp\opencode\b16-e2e\`.

| Check | Failing assertion | Screenshot / evidence | Console / page / request errors | Failed network requests | Classification | Verdict |
|---|---|---|---|---|---|---|
| B_nav_Settings | `waitForLoad('Identity & Control','System')` timed out (no Profile identity heading) | `nav-Settings.png` shows Create Account screen | console 0 / page 0 / request 0 | none | test selector/navigation/sync (registration never completed) | **script issue** |
| B_nav_Activity | `waitForLoad('Activity Log','Refresh')` timed out | `nav-Activity.png` shows Create Account screen | console 0 / page 0 / request 0 | none | test selector/navigation/sync | **script issue** |
| B_nav_Search | `waitForLoad('Search across','Search tasks')` timed out | `nav-Search.png` shows Create Account screen | console 0 / page 0 / request 0 | none | test selector/navigation/sync | **script issue** |
| B_nav_Assistant | `waitForLoad('AI Command Center','New Conversation')` timed out | `nav-Assistant.png` shows Create Account screen | console 0 / page 0 / request 0 | none | test selector/navigation/sync | **script issue** |
| B_nav_Dashboard | `waitForLoad('AI COMMAND READY',"Today's tasks")` timed out | `nav-Dashboard.png` shows Create Account screen | console 0 / page 0 / request 0 | none | test selector/navigation/sync | **script issue** |
| B_theme_toggle | could not find clickable theme control (`Light`/`Dark`/`System`) | `fail-B_theme_toggle.png` shows Create Account screen | console 0 / page 0 / request 0 | none | test selector/navigation/sync | **script issue** |
| B_logout | Sign out control not found after navigation failures | `fail-B_logout.png` shows Create Account screen | console 0 / page 0 / request 0 | none | test selector/navigation/sync | **script issue** |

No product defect was evidenced by these 7 failures; they were caused by invalid test flow/selectors.

## Batch 16C real browser E2E (executed)

Runner: `node scripts/e2e-browser-smoke.mjs` (real Chrome, real backend, real PostgreSQL; no mocked API responses).
Artifact: `D:\Temp\opencode\b16c-e2e-final\results.json` (also console log `D:\Temp\opencode\b16c_e2e_run.log`).

| Field | Value |
|---|---|
| Started | 2026-12-21T17:38:49.653Z |
| Finished | 2026-12-21T17:41:04.276Z |
| Commit | `911a81f29c90dd7096d17f5e66a6e1a02db292cc` |
| User | `browser_e2e_1797874729653@example.test` (created during real registration flow) |
| Browser | Chrome (Playwright channel=chrome, headless) |
| Web URL | `http://localhost:4173` |
| API URL | `http://localhost:8080/api/v1` |
| Total | 48 |
| Passed | 48 |
| Failed | 0 |
| Smoke | 10/10 PASS |
| Comprehensive | 38/38 PASS |
| Screenshots | 35 (`D:\Temp\opencode\b16c-e2e-final\screenshots`) |
| Upload fixture SHA-256 | `b2983cdf22f2be75c16b5eeb144659a2db27035209473521e554c35710748996` |
| Downloaded SHA-256 | `b2983cdf22f2be75c16b5eeb144659a2db27035209473521e554c35710748996` (MATCH) |
| Trace | not captured (no failing check) |

### Console / network / page errors (all expected)

| Kind | Check | Detail | Expected? |
|---|---|---|---|
| Console error + API 503 | `C32_assistant_real_thread_and_provider_error` | `POST /api/v1/assistant/threads/{id}/messages` returned 503 (AI provider not configured) | Yes - explicit unavailable-provider behavior; UI showed real error and preserved user message |
| Console error + API 401 | `C39_login_invalid_credentials_then_success` | `POST /api/v1/auth/login` returned 401 for wrong-password probe | Yes - invalid-credentials negative test |

No unexpected console errors, no page errors, no failed requests.

## Coverage (executed)

### Smoke
- `S01_welcome_load`: welcome screen renders.
- `S02_unauthorized_deeplink_redirect`: unauthenticated `/module/finance` redirected to `/welcome`.
- `S03_register_submit`: real registration submitted through UI; POST `/auth/register` 200; navigated to `/onboarding`.
- `S04_onboarding_gate_and_launch`: default pillars preselected; deselect-all disables Launch with inline hint; reselect + tone selection saved via real `PUT /users/me/settings`; launch reached `/home`.
- `S05_dashboard_home`: dashboard/home shell visible.
- `S06_modules_hub`: all 7 module entry points visible.
- `S07_tab_navigation_all_tabs`: Home/Assistant/Modules/Activity/Profile tabs route correctly.
- `S38_logout_redirects_and_protects_routes`: logout redirected to `/welcome`; protected routes `/home` and `/modules` redirected to `/welcome`.
- `S41_console_and_network_audit`: only expected 401/503 errors present.

### Auth / session
- `C01_register_validation_and_password_toggle`: empty submit blocked with inline validation; password visibility toggle works.
- `C03_finance_reload_requires_signin_and_persists`: browser reload cleared in-memory web session -> `/welcome` (expected by web memory-only refresh-token policy); real UI re-login restored backend-persisted data.
- `C39_login_invalid_credentials_then_success`: invalid password produced real 401 + inline error; valid credentials succeeded.
- `C35_profile_privacy_and_no_tokens_in_web_storage`: Privacy & Data sheet confirms memory-only web refresh storage; no token-like keys found in `localStorage`/`sessionStorage`.

### Module CRUD (create -> visible -> reload/re-login persistence -> update -> verify -> delete -> verify absent)

| Module | Create | Persist after reload+relogin | Update | Delete | Notes |
|---|---:|---:|---:|---:|---|
| Finance | PASS (`C02`, POST `/finance/transactions` 201) | PASS (`C03`) | PASS (`C04`, PUT 200) | PASS (`C05`, DELETE 204) | Tabs/segmented content checks PASS (`C06`) |
| Productivity | PASS (`C07`, POST `/tasks` 201) | PASS (`C08`) | PASS (`C09`, PUT 200 + complete flow) | PASS (`C11`, DELETE 204) | |
| Study | PASS (`C12`, POST `/study/courses` 201) | PASS (`C13`) | PASS (`C14`, PUT 200) | PASS (`C15`, DELETE 204) | |
| Career | PASS (`C16`, POST `/career/applications` 201) | PASS (`C17`) | PASS (`C18`, PUT 200) | PASS (`C19`, DELETE 204) | |
| Workspace | PASS (`C20`, POST folder 201 + multipart document upload 201) | PASS (`C22`) | PASS (`C23`, PUT 200) | PASS (`C24`, DELETE 204) | Real file download SHA-256 matched (`C21`) |
| Automation | PASS (`C25`, POST `/automation/workflows` 201) | PASS (`C26`) | PASS (`C27`, PUT 200 + toggle 200) | PASS (`C29`, DELETE 204) | Run/history PASS (`C28`, POST run 200) |

### Workspace real file proof
- Real file created in OS temp and uploaded through the actual UI file picker.
- Upload used real multipart backend endpoint (`POST /api/v1/workspace/documents/upload`, 201).
- Download used real backend-proxied endpoint (`GET /api/v1/workspace/documents/{id}/download`).
- SHA-256 compared in test: upload `b2983cdf22f2be75c16b5eeb144659a2db27035209473521e554c35710748996` == download `b2983cdf22f2be75c16b5eeb144659a2db27035209473521e554c35710748996`.

### Cross-module / UI reliability
- Global search: found created task and showed empty-state for missing query (`C10`).
- Activity: initial empty state, real notification seeded through authenticated API, refresh/read/unread/dismiss verified (`C30`, `C31`).
- Assistant: real thread creation, real message POST returned explicit 503 provider error, user message remained visible/persisted after reload+relogin, thread persisted and delete worked (`C32`, `C33`).
- Profile/settings: account name update persisted after reload+relogin (`C34`); AI preferences/help sheets opened/closed (`C36`).
- Theme: header light/dark toggle changed rendered heading color (`#FCF7F1` light / `#F5F8FF` dark) and Profile dark selection persisted after reload+relogin (`C37`).
- Responsive: mobile (390x844) and tablet (834x1112) layouts rendered without horizontal overflow and with nav visible (`C40`).

## Confirmed app fixes made during Batch 16C

| Fix | Files | Reason | Evidence |
|---|---|---|---|
| Automation rule Edit/Delete workflow UI + store update/delete + run-id lookup fix | `src/components/automation/AutomationModuleScreen.tsx`, `src/state/workspace-store.ts` | Product gap: backend/store sync supported update/delete but UI lacked edit/delete controls; run path used stale/nonexistent server-id state | `C25-C29` PASS including reload persistence, update, toggle, run, delete |
| Assistant send error visibility after provider failure | `app/(tabs)/assistant.tsx` | Real 503 provider failure could be cleared by post-error thread/message reload; user message is persisted server-side before provider call | `C32` PASS: explicit 503 error shown, user message remains visible and persists |

## Test-harness fixes made during Batch 16C (not product behavior changes)

- Replaced invalid registration assumptions and added real submit/onboarding flow.
- Fixed RN-web selector assumptions (`aria-checked`/`aria-selected` not emitted by custom Pressables; folder chips labeled `Name (n)`; duplicate close buttons; Activity bell vs Notifications chip).
- Added unhandled-rejection protection around Playwright response waits so action failures do not crash the run.
- Fixed stale-result contamination by clearing prior result JSON before run.

## Real-environment note (important)

The first post-fix rerun failed at `C39` with a real `429 RATE_LIMITED` from `POST /api/v1/auth/login` because repeated real E2E runs exhausted the real DB-backed auth throttle counters in `personal_ai_os_e2e`. This confirms throttle behavior is active; it also means the local test DB accumulated throttle rows across runs. For the final verification run only, `auth_throttle_counters` was cleared in the **local test database** and the suite was rerun; the final passing run recorded the expected `401` invalid-credentials response. No product rate-limit logic was weakened.

## Android build / device status (Batch 16C/16D)

- ADB recheck (2026-12-22): `adb devices -l` => no connected devices / daemon started, empty list. **Device E2E BLOCKED**.
- Existing stale APK: `android/app/build/outputs/apk/debug/app-debug.apk` (131,601,794 bytes, 2026-12-17 21:29:46 +05:00, SHA-256 `F89BDD6DA06282DBA0783CAA0FA84B0276A0724A6855CCAF64DD38E1A20C7881`) predates current HEAD and is **not** accepted as proof.
- Fresh debug builds (no duplicates started; no active build terminated):
  - build2 (`D:\Temp\opencode\b16c_gradle_build2.log`) interrupted by harness restart (last write 2026-12-21 23:35:04, no `BUILD SUCCESSFUL`/`BUILD FAILED`).
  - build3 (`D:\Temp\opencode\b16c_gradle_build3.log`, wrapper PID 11220, 2026-12-22): `gradlew.bat assembleDebug --console=plain` in `D:\p\android` with `JAVA_HOME=C:\Program Files\Android\Android Studio\jbr`, `ANDROID_HOME=D:\Android\Sdk`, `GRADLE_USER_HOME=D:\DevCache\gradle`.
  - Observed active state (2026-12-22 00:51:20): Java + active `clang++`/`ninja` native CMake compilation (expo/react-native native modules); log still updating; APK unchanged.
  - Status at report time: **BUILD STILL RUNNING, NOT COMPLETE**. No fresh debug APK timestamp/SHA-256/package/version verification is claimed.

## Not executed / blocked

- Real external SMTP provider live verification (blocked; unconfigured path returns explicit 503 in prior evidence).
- S3-compatible storage live verification (blocked; no credentials/bucket).
- Docker runtime validation / public deployment / TLS / secret-manager / backup-restore on real infra.
- Android physical-device install/launch/logcat/E2E on Infinix Note 10 (blocked: no ADB device).
- Fresh Android debug APK completion (Batch 16D build3 still in progress at report time; no fresh APK).

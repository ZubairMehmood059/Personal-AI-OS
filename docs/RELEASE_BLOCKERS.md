# Release Blockers

Date: 2026-12-21 (Batch 16C)
Repo: `D:\p` (master, HEAD at report time: `911a81f`)

## Blockers / open items

| ID | Severity | Blocker | Status | Evidence |
|---|---|---|---|---|
| RB1 | High | Real external SMTP provider not configured/verified | OPEN/BLOCKED | No provider credentials in this environment. Prior evidence: unconfigured forgot-password path returns explicit 503 `EMAIL_NOT_CONFIGURED`. |
| RB2 | High | Production deployment/TLS/secret manager/backup runbook not executed on real infra | OPEN | Docs/scripts exist; no real infra authorization/deploy/restore drill executed. |
| RB3 | Medium | S3-compatible storage not live-verified | BLOCKED | No S3 credentials/bucket. Local storage path verified by real Workspace upload/download SHA-256 match. |
| RB4 | Medium | Android physical-device E2E (Infinix Note 10) not executed | BLOCKED | `adb devices -l` (2026-12-21) showed no connected/authorized device. |
| RB5 | Medium | Fresh Android debug APK not finished/verified in Batch 16C | IN PROGRESS | Gradle `assembleDebug` restarted after harness interruption (`D:\Temp\opencode\b16c_gradle_build2.log`, wrapper PID 15040, active clang/ninja observed) but not completed at report time. Stale 2026-12-17 APK exists and is not accepted. |
| RB6 | Low | Assistant AI provider not configured in local runtime | KNOWN/EXPECTED | Real E2E observed explicit 503 from `/assistant/threads/{id}/messages`; UI surfaced error and preserved user message. Not a fake-success defect. |
| RB7 | Low | Auth throttle counters accumulate across repeated real E2E runs in same test DB | KNOWN TEST-ENV NOTE | First post-fix rerun hit real 429; clearing local test DB `auth_throttle_counters` allowed final verification. Product throttle behaved as designed; test orchestration should use isolated DB/reset strategy. |

## Cleared in Batch 16C

| Item | Status | Evidence |
|---|---|---|
| Batch 16B smoke false positives (registration never submitted; 7 nav failures were script issues) | CLEARED | Screenshot/JSON investigation documented in `docs/E2E_TEST_RESULTS.md`. |
| Real browser E2E on real web + real backend + real PostgreSQL | CLEARED | 48/48 PASS (`D:\Temp\opencode\b16c-e2e-final\results.json`). |
| Workspace real upload/download binary proof | CLEARED | SHA-256 upload == download (`b2983cdf...896`). |
| Automation edit/delete UI gap | CLEARED | `59ced33` + E2E C25-C29 PASS. |
| Assistant provider-error visibility/persistence | CLEARED | `69e8927` + E2E C32 PASS. |

## Release stance

**Not production-ready.** Core local web flows passed real-browser E2E against real backend/PostgreSQL, but SMTP/S3/real infra deployment, physical Android device validation, and a verified fresh Android APK are still incomplete/blocking.

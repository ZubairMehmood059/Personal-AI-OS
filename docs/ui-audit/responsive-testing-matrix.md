# Responsive Testing Matrix

## Automated rendered audit (headless Chrome CDP, local Expo web export)

| Matrix | Result | Evidence |
|---|---|---|
| 320x568 light (all app screens + auth) | PASS | `final-320-light-report.json`, `screenshots/after/320-light-*.png` |
| 390x844 light (all app screens + auth) | PASS | `final-390-light-report.json`, `screenshots/after/390-light-*.png` |
| 390x844 dark (all app screens + auth) | PASS | `final-390-dark-report.json`, `screenshots/after/390-dark-*.png` |
| 430x932 light (all app screens + auth) | PASS | `final-430-light-report.json`, `screenshots/after/430-light-home.png` |
| 768x1024 light (all app screens + auth) | PASS | `final-768-light-report.json`, `screenshots/after/768-light-*.png` |
| 768x1024 dark (all app screens + auth) | PASS | `final-768-dark-report.json`, `screenshots/after/768-dark-home.png` |
| 932x430 landscape light (all app screens + auth) | PASS | `final-932x430-light-report.json`, `screenshots/after/932x430-light-*.png` |
| 1024x768 desktop-ish light (all app screens + auth) | PASS | `final-1024-light-report.json` |

## Sheet/overlay spot checks

| Check | 320x568 light | 390x844 light |
|---|---|---|
| Home search overlay | — | PASS (`sheets2-390-light-home-search`) |
| Home notifications overlay | PASS | PASS |
| Quick command sheet | PASS | PASS |
| Finance add-transaction sheet | PASS | PASS |
| Productivity add-item sheet | PASS | PASS |
| Workspace upload sheet | PASS (visual) | PASS (visual; audit close-selector miss only) |
| Automation builder screen | PASS | PASS |

## Font scaling / accessibility stress

| Check | Result | Notes |
|---|---|---|
| DOM font-scale 130% stress, 390x844 light | PASS with caveats | No overflow/tiny text; clipped-text flags were stress artifacts from injected inline scaling / hidden mounted-screen measurement. |
| DOM font-scale 130% stress, 320x568 light | PASS with caveats | Same as above. |
| Native Android fontScale / device accessibility settings | NOT VERIFIED | No physical Android device/emulator runtime test performed. |

## Build checks

| Check | Result |
|---|---|
| `npx tsc --noEmit` (`D:\p`) | PASS (exit 0) |
| `npx expo export --platform web --output-dir D:\Temp\opencode\web-audit --clear` (`D:\p`) | PASS (exit 0) |
| `expo prebuild --platform android` twice (disposable copy) | PASS (required gradle properties persisted, no duplicates) |
| `gradlew.bat help --offline` (disposable copy) | FAIL (offline plugin resolution / missing foojay-resolver cache) |

# Android Release Build

Date: 2026-12-22 (Batch 16E — fresh debug APK completed and verified)
Repo: `D:\p` (master, HEAD at verification: `53b1fa2`)

## Environment (inspected)

- JDK: Android Studio JBR / OpenJDK 21.0.10 (`C:\Program Files\Android\Android Studio\jbr`) present.
- Android SDK: `D:\Android\Sdk` present (`android/local.properties` points to it); build-tools `36.0.0` and `37.0.0`, platform-tools (adb 1.0.41 / 37.0.3).
- Gradle wrapper: `android/gradlew.bat` (Gradle 9.4.1).
- Node v24.12.0 / npm 11.21.2.
- Expo/Android project: prebuilt `android/` present (gitignored local native project); `eas.json` present; `app.config.ts` package `com.aistudio.personalaios.vxkmpq`, version `0.1.0`.

## Fresh debug APK (Batch 16E — PASS)

Build command (`android/`):

```powershell
cd D:\p\android
$env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME='D:\Android\Sdk'
$env:GRADLE_USER_HOME='D:\DevCache\gradle'
cmd /c "gradlew.bat assembleDebug --console=plain > D:\Temp\opencode\b16c_gradle_build3.log 2>&1"
```

- Build log: `D:\Temp\opencode\b16c_gradle_build3.log`
- Result: **`BUILD SUCCESSFUL in 38m 18s`**, `780 actionable tasks: 286 executed, 494 up-to-date` (log last write 2026-12-22 00:58:44 +05:00; wrapper PID 11220 exited).
- Source basis: build started at commit `e1215c9`; tree HEAD at verification `53b1fa2`. `git diff e1215c9..53b1fa2` contains **docs only**, so app/backend/native source is identical. No source code changes were made in Batch 16D/16E.

### Artifact verification

| Property | Value |
|---|---|
| Output path | `D:\p\android\app\build\outputs\apk\debug\app-debug.apk` |
| File size | `410,418,443` bytes |
| File modification timestamp | `2026-12-22 00:56:22 +05:00` (fresh, not the 2026-12-17 artifact) |
| SHA-256 | `C93C447F6545D008C984D32352E711ACA5B5821F1612E06D94700A553FCC7CCD` |
| Variant | `debug` (debuggable, debug-signed) |
| Application ID / package | `com.aistudio.personalaios.vxkmpq` |
| Version name / code | `0.1.0` / `1` |
| Application label | `Personal AI OS` |
| Launchable activity | `com.aistudio.personalaios.vxkmpq.MainActivity` |
| minSdk / targetSdk / compileSdk | `24` / `36` / `37` (platformBuildVersion `17`/`37`) |
| Signing | APK Signature Scheme **v2 verified** (`apksigner verify --verbose --print-certs`, exit 0); signer DN `CN=Android Debug, OU=Android, O=Unknown, L=Unknown, ST=Unknown, C=US`; cert SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` |
| Alignment | `zipalign -c -v 4` exit 0 (`Verification successful`) |
| Package validity | `aapt dump badging` exit 0; APK ZIP readable, 1412 entries incl. 9 dex files and native libs for arm64-v8a/armeabi-v7a/x86/x86_64 |

### Delivery copy

- Path: `D:\p\deliverables\Personal-AI-OS-debug.apk` (`deliverables/` is gitignored; APK not committed to Git)
- Size: `410,418,443` bytes; timestamp `2026-12-22 00:56:22 +05:00`
- SHA-256: `C93C447F6545D008C984D32352E711ACA5B5821F1612E06D94700A553FCC7CCD` — **matches original** (`Get-FileHash` comparison = True).

### Verification commands

```powershell
$bt='D:\Android\Sdk\build-tools\37.0.0'
$apk='D:\p\android\app\build\outputs\apk\debug\app-debug.apk'
$bt\aapt.exe dump badging $apk | Select-String "package:|sdkVersion|targetSdkVersion|launchable-activity|application-label"
$bt\apksigner.bat verify --verbose --print-certs $apk
$bt\zipalign.exe -c -v 4 $apk
Get-FileHash $apk -Algorithm SHA256
```

## Historical attempts (superseded)

| Attempt | Log | Result |
|---|---|---|
| Batch 16C build2 | `D:\Temp\opencode\b16c_gradle_build2.log` | Interrupted by harness restart (last write 2026-12-21 23:35:04, no completion marker). |
| Batch 16D build3 | `D:\Temp\opencode\b16c_gradle_build3.log` | Completed **BUILD SUCCESSFUL** after 38m 18s; verified in Batch 16E. |

### Superseded stale artifacts (not accepted)

| Artifact | Path | Size | Last modified | SHA-256 | Status |
|---|---|---:|---|---|---|
| Old debug APK | `android/app/build/outputs/apk/debug/app-debug.apk` (overwritten by fresh build) | 131,601,794 bytes (old) | 2026-12-17 21:29:46 +05:00 | `F89BDD6DA06282DBA0783CAA0FA84B0276A0724A6855CCAF64DD38E1A20C7881` | Superseded |
| Old release APK | `android/app/build/outputs/apk/release/app-release.apk` | 51,515,071 bytes | 2026-12-18 18:48:05 +05:00 | (not re-hashed) | **STALE** - not verified for current HEAD |

## Physical device testing status

- ADB: `D:\Android\Sdk\platform-tools\adb.exe` present.
- `adb devices -l` (2026-12-22): **no connected/authorized devices** (daemon started, empty list).
- Infinix Note 10 physical-device E2E: **BLOCKED**.
- Install/launch/login/navigation/Workspace upload-download/Logcat: **NOT TESTED (no device)**.

## Physical-device checklist (when device is connected)

1. Confirm `adb devices -l` shows authorized Infinix Note 10.
2. Install: `adb install -r D:\p\deliverables\Personal-AI-OS-debug.apk`.
3. Use a build with `EXPO_PUBLIC_API_BASE_URL` pointing to a reachable backend URL for the device (not localhost/10.0.2.2 unless appropriate).
4. Launch app; confirm no crash.
5. Register/login/logout; session persists after restart.
6. Navigate Dashboard/Assistant/Finance/Productivity/Study/Career/Workspace/Automation/Activity/Search/Profile.
7. CRUD smoke per module; verify persistence after app restart.
8. Workspace upload/download/open/delete with a real file.
9. Toggle airplane mode; verify error/retry behavior.
10. Capture logcat: `adb logcat -d > D:\Temp\opencode\device_logcat.txt`.

## Release build

Release signing configuration is not present/verified (`gradlew assembleRelease` requires a signing config/keystore). Do not distribute the debug APK as a production release.

# Android Release Build

Date: 2026-12-20
Repo: `D:\p`

## Environment (inspected)

- Java/JDK: OpenJDK 21.0.10 (Android Studio JBR) ? present.
- Android SDK: `D:\Android\Sdk` (local.properties points to it) ? present.
- Gradle wrapper: `android/gradlew.bat` ? present.
- Expo/Android project: prebuilt `android/` present; `eas.json` present.

## Existing APK artifacts (found)

| Artifact | Path | Size | Last modified | Notes |
|---|---|---:|---|---|
| Debug APK | `D:\p\android\app\build\outputs\apk\debug\app-debug.apk` | 131,601,794 bytes | 2026-12-17 21:29:46 (+05:00) | Pre-dates Batch 11-16 changes; not verified for current HEAD |
| Release APK | `D:\p\android\app\build\outputs\apk\release\app-release.apk` | 51,515,071 bytes | 2026-12-18 18:48:05 (+05:00) | Pre-dates Batch 11-16 changes; not verified for current HEAD |

## Batch 16 build attempt

- Attempted: `gradlew.bat assembleDebug` from `D:\p\android` with `JAVA_HOME`/`ANDROID_HOME` set and `GRADLE_USER_HOME=D:\p\android\.gradle-home`.
- Result: **NOT COMPLETED** (Gradle daemon started; build stopped manually to avoid resource/disk pressure in-session). No new APK produced/verified.

## How to build (local)

```powershell
cd D:\p\android
$env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME='D:\Android\Sdk'
$env:GRADLE_USER_HOME='D:\p\android\.gradle-home'
.\gradlew.bat assembleDebug
# or for release (requires signing config):
.\gradlew.bat assembleRelease
```

## Physical device testing status

- ADB: present (`D:\Android\Sdk\platform-tools\adb.exe`).
- Connected devices: none (`adb devices -l` empty).
- Physical-device E2E (Infinix Note 10): **BLOCKED**.
- Installation/runtime verification: **NOT EXECUTED**.

## Physical-device checklist (Infinix Note 10)

1. Connect device via USB, enable USB debugging, authorize ADB.
2. Confirm `adb devices` shows device.
3. Install APK: `adb install -r <apk-path>`.
4. Set `EXPO_PUBLIC_API_BASE_URL` / app config to reachable backend LAN HTTPS/HTTP URL (not localhost).
5. First launch: app opens without crash.
6. Register/login/logout; session persists after restart.
7. Navigate all main tabs (Dashboard/Assistant/Finance/Productivity/Study/Career/Workspace/Automation/Activity/Search/Settings).
8. CRUD smoke per module; verify persistence after app restart.
9. Workspace upload/download/open/delete with real file.
10. Network interruption/recovery (airplane mode toggle) shows proper errors/retry.
11. Capture logcat for crashes: `adb logcat`.

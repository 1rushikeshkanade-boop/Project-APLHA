# Paperlight for Android

Shows `web/` across the whole screen, and closes social apps when their daily time is used up.

| Part | What it does |
|---|---|
| `MainActivity` | The full-screen page, including behind the camera; opens PDFs from other apps |
| `PageBridge` | `window.PLNative`: brightness, bar colours, keep awake, encrypted secrets |
| `limits/LimitsService` | Runs while an app has a limit; checks which app is open and covers it at the limit |
| `limits/UsageToday`, `UsageTally` | Time used today, added up from Android's own usage record |
| `limits/LimitsBridge` | `window.PLLimits`, used by `web/limits.js` |
| `instagram-standin/` | A test app that takes Instagram's place on an emulator. Never ship it |

## Build

Needs JDK 17 or later and the Android SDK (platform 36).

    ./gradlew :app:assembleDebug        # installs beside the real app, as app.paperlight.reader.debug
    ./gradlew :app:assembleRelease      # signed when PAPERLIGHT_KEYSTORE_PROPERTIES points to the signing details

The signing key is not in the repository. Every update must be signed with the same key, or phones refuse it.

## Permissions

Limits need usage access and "display over other apps". They are asked for only after the user agrees in Paperlight, and
nothing about usage leaves the phone. Don't add an accessibility service, a notification listener or SMS permissions:
[Play Protect blocks](https://developers.google.com/android/play-protect/warning-dev-guidance) downloaded apps that have them.

Before publishing on Google Play, declare usage access and the special-use foreground service in the Play Console.

## Test plan

| Area | How it is tested |
|---|---|
| Adding up time: several visits, midnight, screen off, split screen | `./gradlew :app:testReleaseUnitTest` |
| Closing at the limit, reopening, restarts, missing permission | `tests/phone_test.py` on an emulator with the stand-in |
| Limits screen | `tests/limits.test.cjs` in the repository root |
| Real Instagram, battery use, phone makers that stop background apps | Only on a real phone |

    ADB=path/to/adb SLOW=3 python3 tests/phone_test.py     # SLOW stretches the waits for emulators without KVM

# Paperlight for Android

Shows `web/` across the whole screen, closes social apps when their daily time is used up, and shows reminders.

| Part | What it does |
|---|---|
| `MainActivity` | The full-screen page, including behind the camera; opens PDFs from other apps |
| `PageBridge` | `window.PLNative`: brightness, bar colours, keep awake, encrypted secrets, reminders, app times |
| `PhotoText` | Reads the words in photos of book pages, on the phone, with ML Kit's bundled Latin model |
| `library/FreeLibraries` | Fetches a chosen book from Project Gutenberg or OAPEN for the page, and nothing else |
| `limits/LimitsService` | Runs while an app has a limit; checks which app is open and covers it at the limit |
| `limits/UsageToday`, `UsageTally` | Time used today, added up from Android's own usage record |
| `limits/LimitsBridge` | `window.PLLimits`, used by `web/limits.js` |
| `today/Reminders`, `ReminderTimes` | Reminders, including those for short notes; only the next has an alarm. On time if the user allows exact alarms, otherwise within about 10 minutes, or an hour while the phone lies unused |
| `today/AppTimes` | Time per app over the last week, for the Today page |
| `instagram-standin/` | A test app that takes Instagram's place on an emulator. Never ship it |

## Build

Needs JDK 17 or later and the Android SDK (platform 36).

    ./gradlew :app:assembleDebug        # installs beside the real app, as app.paperlight.reader.debug
    ./gradlew :app:assembleRelease      # signed when PAPERLIGHT_KEYSTORE_PROPERTIES points to the signing details

The signing key is not in the repository. Every update must be signed with the same key, or phones refuse it.

## Permissions

Reminders ask for notifications, and app times for usage access, when the user turns them on in Today.
Limits need usage access and "display over other apps". They are asked for only after the user agrees in Paperlight, and
nothing about usage leaves the phone. Don't add an accessibility service, a notification listener or SMS permissions:
[Play Protect blocks](https://developers.google.com/android/play-protect/warning-dev-guidance) downloaded apps that have them.

Photos of book pages come from the phone's own camera app, so there is no camera permission. ML Kit normally reports its use
to Google. The manifest removes the parts that send those reports; keep it that way when updating the library.

Before publishing on Google Play, declare usage access and the special-use foreground service in the Play Console.

## Test plan

| Area | How it is tested |
|---|---|
| Adding up time: several visits, midnight, screen off, split screen | `./gradlew :app:testReleaseUnitTest` |
| Closing at the limit, reopening, restarts, missing permission | `tests/phone_test.py` on an emulator with the stand-in |
| Which reminder is next, weekdays, late alarms, task done | `./gradlew :app:testReleaseUnitTest` |
| A reminder with Paperlight closed, tapping it, none after the goal | `tests/phone_test.py` |
| App times, reminder permission | `./gradlew :app:connectedDebugAndroidTest` with the stand-in installed (takes 2 minutes) |
| Reading bent, sideways, blurred and open-book photos | `PhotoTextTest` with `connectedDebugAndroidTest`; the pictures come from `tests/make-photos.py` |
| Taking a photo with the camera app | Only on a real phone |
| Free library: which addresses can be reached, redirects | `./gradlew :app:testReleaseUnitTest` |
| Limits screen | `tests/limits.test.cjs` in the repository root |
| The page inside the app (the emulator's WebView crashes without KVM), real Instagram, battery use, phone makers that stop background apps | Only on a real phone |

    ADB=path/to/adb SLOW=3 python3 tests/phone_test.py     # SLOW stretches the waits for emulators without KVM

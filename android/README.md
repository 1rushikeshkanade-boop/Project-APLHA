# Paperlight for Android

Shows `web/` across the whole screen, and adds app time limits and an Instagram reel counter.

| Part | What it does |
|---|---|
| `MainActivity` | The full-screen page, including behind the camera; opens PDFs from other apps |
| `PageBridge` | `window.PLNative`: brightness, bar colours, keep awake, encrypted secrets |
| `limits/LimitsService` | The accessibility service: times limited apps, counts reels, closes them at the limit |
| `limits/ReelTracker` | The counting rules, without any Android code |
| `limits/LimitsOverlay` | The floating counter and the "done for today" card |
| `limits/LimitsBridge` | `window.PLLimits`, used by `web/limits.js` |
| `instagram-standin/` | A test app that takes Instagram's place on an emulator. Never ship it |

## Build

Needs JDK 17 or later and the Android SDK (platform 36).

    ./gradlew :app:assembleDebug        # installs beside the real app, as app.paperlight.reader.debug
    ./gradlew :app:assembleRelease      # signed when PAPERLIGHT_KEYSTORE_PROPERTIES points to the signing details

The signing key is not in the repository. Every update must be signed with the same key, or phones refuse it.

## When reel counting stops working

Counting relies on the name of one Instagram view, `SocialApps.REELS_VIEW`. If an Instagram update renames it, the
counter no longer appears. In Paperlight, Settings > Reels > "Last reel counted" shares a report with the names of the
lists that were scrolled; put the new name in `SocialApps`.

## Limits and privacy

- Android sends the service events only from the apps that have a limit, plus Instagram while reels are counted.
- Only limits, today's numbers, the time of the last counted reel and names of scrolled Instagram lists are saved, on the phone.
- The service does nothing until the user agrees in Paperlight, which Google Play requires. Before publishing there, the
  Play Console also needs the accessibility declaration and a video.

## Test plan

| Area | How it is tested |
|---|---|
| Counting rules: repeats, going back, flings, refreshed list, missing page numbers | `./gradlew :app:testReleaseUnitTest` |
| Counter, reel limit, time limit, consent, new day | `tests/phone_test.py` on an emulator with the stand-in |
| Limits screen | Browser, with a stand-in for `window.PLLimits` (`tests/limits.test.cjs` in the repository root) |
| Real Instagram, battery use, phone makers that stop background services | Only on a real phone |

    ADB=path/to/adb SLOW=3 python3 tests/phone_test.py     # SLOW stretches the waits for emulators without KVM

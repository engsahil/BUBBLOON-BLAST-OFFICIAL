# Bubbloon Blast — Google Play Compliance Pack (v1.0.0)

Audit date: August 2026. Target API requirement verified against Google's
target API level requirement page (new apps must target Android 16 / API 36
from Aug 31, 2026).

---

## A. Build configuration

| Item | Value |
|---|---|
| Application ID | `com.engineersahil.bubbloonblast` |
| Version | 1.0.0 (versionCode 1) |
| compileSdk / targetSdk | **36** (Android 16) |
| minSdk | 24 (Android 7.0) |
| AGP | 8.7.3 · Java 17 |
| Build type | release: minify + shrinkResources, keystore via user-level gradle.properties |
| Output | `.aab` via `bundleRelease` |

**Build commands (developer machine with Android SDK 36 installed):**
```bash
cd android
./sync-web-assets.sh          # copies the web game into app assets
gradle wrapper --gradle-version 8.9   # first time only
./gradlew bundleRelease       # produces app/build/outputs/bundle/release/app-release.aab
./gradlew assembleRelease     # optional: APK for local device testing
```

## B. Permission list (complete)

| Permission | Type | Why |
|---|---|---|
| `android.permission.VIBRATE` | normal, install-time, no prompt | Optional haptic feedback; user-toggleable in Settings |

That is the **entire** list. Deliberately absent: INTERNET, ACCESS_NETWORK_STATE,
location, contacts, SMS, call log, microphone, camera, phone, Bluetooth,
storage, calendar, accessibility, notifications, foreground services.

Because `INTERNET` is **not declared**, the OS guarantees the app cannot
transmit anything — this is the strongest possible privacy posture.

## C. Dependency / SDK audit (complete)

| Dependency | Version | License | Purpose | Data collected | Necessary? |
|---|---|---|---|---|---|
| `androidx.webkit` | 1.12.1 | Apache-2.0 | WebViewAssetLoader — serve bundled game files on a secure origin, offline | None | Yes (only dependency) |

No ads SDK. No analytics SDK. No crash-reporting SDK. No billing SDK.
No social SDK. No advertising ID usage. No Firebase. Nothing else.

## D. Data collection (actual behavior)

- **Collected:** nothing.
- **Shared:** nothing.
- **Transmitted off device:** nothing (no INTERNET permission; WebViewClient
  additionally blocks all non-asset requests and all external navigation).
- **Stored locally only:** level progress, stars, coins, bombs, settings,
  daily-reward day counter, activation flag — in WebView localStorage.
  Contains no personal data. Erasable via Settings → Reset Progress,
  Android App Info → Clear data, or uninstall.
- Corrupted save data is validated and sanitized on load; it can never crash
  the app (falls back to a fresh save).

## E. Data Safety form answers (Play Console → App content → Data safety)

- "Does your app collect or share any of the required user data types?" → **No**
- Security practices: data is not transmitted (n/a for encryption in transit)
- Data deletion: n/a (no collected data) — in-app Reset Progress exists anyway
- Result shown to users: **"No data collected / No data shared"**

These answers match the APK behavior exactly (three-way check: app behavior =
in-app privacy policy = Data Safety form). Do not change one without the others.

## F. Content rating questionnaire guidance (IARC)

Answer truthfully; expected outcome ≈ Everyone / PEGI 3:
- Violence: none (cartoon bubbles popping only)
- Sexual content / nudity: none
- Profanity: none
- Drugs/alcohol/tobacco: none
- Gambling (simulated or real): **none** — daily rewards are a fixed, fully
  visible 7-day schedule (no randomness, no wagering, no loot boxes)
- User interaction / UGC / chat: none
- Shares location: no · Personal info: no · Purchases: **no**

## G. Target audience

Recommended declaration: **13+** (or "Everyone" excluding the child-directed
designation). The game is family-friendly but is NOT specifically directed at
children (no child-targeted marketing). If you instead include children in the
target audience, the Families Policy applies — the app already satisfies its
technical side (no ads, no data, no purchases, one normal permission), but
re-review store marketing before declaring it. Never pick an audience just to
game the rating.

## H. Monetization / activation

- No ads. No in-app purchases. No Google Play Billing needed.
- The `SAHIL2026` activation code is a **developer/testing unlock only**. It
  does not bypass any paid content because nothing is sold. If PRO is ever
  monetized, it MUST move to Google Play Billing and the code path must be
  removed from production builds first.
- **Play review note (add in Play Console → App access):** "All content is
  free. Optional tester unlock: Settings → Activation → code SAHIL2026
  unlocks all levels for review convenience. No login required."

## I. Intellectual property

- All bubble art, backgrounds, cannon, particles, UI: procedurally drawn in
  code (original).
- All audio: procedurally synthesized at runtime with WebAudio (original,
  no recorded samples, no licensed tracks bundled).
- Fonts: system font stack only — no bundled font files.
- Logo: supplied by the developer as the game's own brand. Developer must
  confirm they own the logo artwork (it was provided as the official asset).
- If a music track is supplied later: DO NOT bundle it into a release until
  written license/permission is confirmed.
- Name check: "Bubbloon Blast" — before submission, search Google Play for
  conflicting titles and confirm no trademark conflict (developer action;
  cannot be fully verified from code).

## J. Cleanliness

- No debug menus, FPS counters, test buttons, console panels, or placeholder
  screens in the shipped build.
- No `console.log`, no TODO/FIXME markers in shipped JS (verified by grep).
- No API keys, tokens, credentials, or secrets anywhere in the project
  (verified by scan; the activation code is a feature constant, not a secret
  credential, and gates nothing monetary).
- No fake system UI, no notifications, no background services, no external
  activity launches (WebViewClient blocks all external navigation).

## K. Battery / lifecycle

- `onPause()` calls `webView.onPause()` + `pauseTimers()` — JS, rAF and audio
  fully stop in background.
- The web layer independently suspends its AudioContext and music scheduler on
  `visibilitychange`, and auto-pauses gameplay.
- Rendering uses a single rAF loop; no wake locks; no polling; no network.

## L. Store listing rules (accuracy)

- Advertise exactly **1,000 levels** (that is the shipped count).
- Do not claim multiplayer, online features, or affiliation with any existing
  bubble-shooter franchise.
- Screenshots must be captured from the actual game (no Google Play UI, no
  competitor content). The in-repo screenshots workflow can regenerate them.
- Privacy policy URL: host the text of the in-app policy (index.html →
  Privacy screen content) at a public URL and enter it in Play Console.

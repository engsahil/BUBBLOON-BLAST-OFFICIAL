# Bubbloon Blast — Final Release Build Report
Build date: 2026-08-15 · Toolchain: JDK 17.0.20 (Temurin) · Gradle 8.9 · AGP 8.7.3 · Android SDK Platform 36 · Build-Tools 36.0.0

## BUILD STATUS
- AAB build (`bundleRelease`): **PASS** — BUILD SUCCESSFUL, 41 tasks
- Release APK build (`assembleRelease`): **PASS**
- Signing: **CONFIGURED & APPLIED** — RSA-2048 release keystore at
  `/home/user/keys/bubbloon-release.jks` (outside the repo); credentials only in
  user-level `~/.gradle/gradle.properties`; `.jks`/`.keystore` git-ignored.
  Certificate: CN=Engineer Sahil, O=Bubbloon Blast (valid to 2053-12-31),
  SHA-256 `1976568b…ac96f7`
- Signature verification:
  - APK: `apksigner verify` → **Verifies** (v2 scheme, 1 signer)
  - AAB: `jarsigner -verify` → **jar verified**
- Final outputs (preserved in `android/artifacts/`):
  - `app-release.aab` (SIGNED) — 1,187,077 bytes — sha256 `5465be9c…b0f95f`
  - `app-release.apk` (SIGNED) — 1,151,059 bytes — sha256 `f0abaa7c…da05c9`

## ANDROID CONFIGURATION (verified from the built artifact via aapt2)
- Application ID: `com.engineersahil.bubbloonblast` (no debug suffix)
- versionName 1.0.0 · versionCode 1
- compileSdk 36 · targetSdk 36 · minSdk 24
- R8 minification: ON · resource shrinking: ON
- Launchable activity: `.MainActivity` · label "Bubbloon Blast"

## PERMISSIONS (from the merged release manifest, dumped with aapt2)
- `android.permission.VIBRATE`

That is the complete list. Confirmed ABSENT: INTERNET, ACCESS_NETWORK_STATE,
location, camera, microphone, contacts, SMS, phone state, Bluetooth,
POST_NOTIFICATIONS, FOREGROUND_SERVICE, storage — none present.

## DEPENDENCIES ACTUALLY IN THE RELEASE (from DEX + AAB inspection)
- `androidx.webkit` (WebViewAssetLoader) + its transitive androidx deps
  (core, lifecycle-runtime, annotation, versionedparcelable) and the
  org.chromium support-library glue that ships inside androidx.webkit
- No native libraries (.so): none found
- No ads/analytics/crash SDKs, no network libraries
- Secret scan of shipped assets: no API keys / tokens / passwords / private keys
- Shipped assets: exactly the 9 game files (index.html, style.css, 4 JS, logo + 2 icons)

## DEVICE TEST
**ACTUALLY TESTED (in this environment):**
- Full 37-check gameplay/UI/persistence regression in mobile-emulated Chromium
  (390×844, 360×640, 320×568 touch; 1280×800 mouse) — all pass, zero console errors
- Save-corruption suite (invalid JSON, null, array, hostile values ×5) — recovers to safe defaults
- Background/visibility behavior of the web layer (auto-pause, audio suspend)
- Static verification of the built APK/AAB (permissions, config, contents) as above

**NOT TESTED (no physical Android device is attachable to this sandbox — `adb devices` shows none):**
- Install/launch of the release APK on real hardware
- The 30-step on-device checklist (touch, vibration, airplane mode, screen lock,
  process-level lifecycle, multi-device screens)
- Signed-artifact verification

## REMAINING DEVELOPER ACTIONS
1. BACK UP `/home/user/keys/bubbloon-release.jks` and its passwords somewhere
   safe (password manager). Losing them means losing the ability to update the
   app unless Play App Signing is used — enrolling in Play App Signing at first
   upload is strongly recommended.
2. Run the 30-step test on at least one real device (install `artifacts/`
   APK after signing, or a `bundletool` universal APK from the AAB).
3. Play Console: Data Safety ("No data collected/shared"), content rating
   questionnaire, target audience, privacy-policy URL (host the in-app text),
   reviewer access note for the SAHIL2026 tester unlock, original screenshots.

## VERDICT
**NOT READY — RELEASE VERIFICATION REMAINS**
(The signed AAB and APK build and verify cleanly with the correct configuration
and a single benign permission — but the 30-step physical-device test has not
been executed, as no real Android device can attach to this environment.
That on-device pass is the sole remaining gate. No Google Play approval is
implied.)

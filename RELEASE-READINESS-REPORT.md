# BUBBLOON BLAST — FINAL RELEASE READINESS REPORT
Date: 2026-08-15 · Toolchain: JDK 17.0.20 (Temurin) · Gradle 8.9 · AGP 8.7.3 · SDK Platform 36 · Build-Tools 36.0.0

## 1. BUILD
- Debug build: not built (release-only pass; debug variant compiles via lint task)
- Release APK (`assembleRelease`): **PASS**
- Release AAB (`bundleRelease`): **PASS**
- Lint (`gradle lint`): **PASS — 0 errors, 2 warnings** (both = intentional portrait
  orientation lock for a portrait-designed game; documented, not suppressed)
- Web validation: node syntax checks on all 4 JS files — PASS. (This project has
  no package.json/npm pipeline by design; `npm lint/typecheck/build/test` do not exist.)
- Automated web QA suite (`tools/qa-suite.js`): **44/44 PASS**, zero console errors

## 2. RELEASE CONFIGURATION
- Package: `com.engineersahil.bubbloonblast` (no debug suffix)
- Version: 1.0.0 · VersionCode: 1
- minSdk 24 · targetSdk 36 · compileSdk 36
- R8 minification: ON · Resource shrinking: ON

## 3. SIGNING
- Keystore configured: YES (path + passwords in user-level ~/.gradle/gradle.properties,
  keystore outside repo; untouched this pass; no values exposed)
- APK signature: `apksigner verify` → **Verifies** (v2, 1 signer)
- AAB signature: `jarsigner -verify` → **jar verified**

## 4. PERMISSIONS (merged release manifest, aapt2)
- `android.permission.VIBRATE` — complete list; INTERNET absent.

## 5. SECURITY
- Secrets: full scan — none in tree, none in artifacts, .gitignore covers
  *.jks/*.keystore/*.p12/*.pem/.env*/local.properties/service-account JSON
- Network: no fetch/XHR/WebSocket/beacon in shipped code; no INTERNET permission
- WebView: asset-only via WebViewAssetLoader; non-asset requests 404'd;
  no JS bridge; file/content access disabled; cleartext off
- External navigation: blocked except user-initiated mailto (ACTION_SENDTO)
- Debug code: none (no console.log/TODO/FIXME/debug menus)

## 6. GAMEPLAY QA (all automated, all PASS)
Boot/splash exit · home buttons · stage/level locks · shooting · aiming ·
collision/attach · matching/popping · floater drops · bombs · Bubble Swap
(incl. 6x rapid + swap-during-shot) · next-bubble · pause/resume (incl. during
bubble flight) · win flow · lose flow (both reasons) · restart · exit-to-map ·
level 2 unlock · level 1000 loads · scoring/stars/coins/best-score ·
daily reward claim + duplicate-claim rejection · activation (wrong key
rejected, SAHIL2026 unlocks, persists) · reset-progress.

## 7. SAVE QA (all recover to safe defaults, zero errors)
No save · malformed JSON (`{{{bad`) · `null` · array · wrong-typed fields ·
negative bombs · stars>3 · level index 99999 · highestUnlocked 1e12 ·
settings as string · daily as array · pro as string.

## 8. MOBILE QA (all PASS: no overflow, no h-scroll, level playable)
320x568 · 360x640 · 375x667 · 390x844 · 412x915 · 430x932 · 768x1024 ·
1024x1366 · desktop 1280x800 with mouse drag-aim/shoot.

## 9. PERFORMANCE
- Long-session test (40 shots + level transitions on a dense level 450):
  JS heap growth **0.0 MB**; DOM nodes stable at 533
- Earlier measurement: 61 FPS sustained during bomb blast + mass drops
  (vsync-capped environment)
- Single rAF loop, pooled particles (hard caps), pre-rendered sprites,
  audio + timers fully suspended on visibilitychange / activity onPause

## 10. PRIVACY / DATA SAFETY (actual behavior)
Collects nothing · shares nothing · no analytics/crash reporting/ads/
identifiers/accounts/servers · localStorage game data only · policy
(in-game + privacy-policy.html + PRIVACY-POLICY.md) matches implementation.
PUBLIC PRIVACY POLICY URL — USER ACTION REQUIRED (not deployed; not claimed).

## 11. PLAY POLICY AUDIT
Deceptive behavior PASS · malware/unwanted software PASS · spam/min-functionality
PASS (full 1000-level game) · gambling/simulated gambling/loot boxes PASS (fixed
visible reward calendar) · misleading claims PASS (store copy verified against
build) · inappropriate content PASS · IP/copyright PASS (all art/audio original;
logo is developer's own brand — trademark search USER ACTION REQUIRED) ·
hidden monetization/payment bypass PASS (nothing is sold; SAHIL2026 is a free
tester unlock) · child-directed decision USER ACTION REQUIRED · permissions PASS.

## 12. FIXES MADE (each reproduced → fixed → re-verified)
1. **Stale end-of-level timer race (reproduced):** winning then restarting/exiting
   within the 0.5–0.9s result delay made the stale Win overlay appear over the
   fresh level (or the level map). Root cause: untracked setTimeout in endLevel.
   Fix: tracked `endTimer`, cleared on start/stop, delivery guarded by
   `over && running`. Re-verified: both repro paths clean; normal win delivery
   intact (deterministic bomb-sweep win test).
2. **androidx.webkit 1.12.1 → 1.17.0** (lint GradleDependency; current stable).
   Rebuilt + re-verified signatures.
3. **Launcher icon lint:** bitmap moved out of densityless `drawable/` →
   `drawable-xxxhdpi/`; added **monochrome layer** to the adaptive icon
   (Android 13+ themed icons). Lint warnings resolved.
4. **WebView render-process crash handling:** implemented `onRenderProcessGone`
   (recreate activity instead of app crash on renderer OOM/kill) + null-guarded
   all WebView lifecycle calls. NOT TESTED — ENVIRONMENT LIMITATION (requires a
   real renderer kill on device); code path is the androidx-documented pattern.
5. QA-suite correction (test-side only): duplicate daily-claim attempt now
   force-clicks the correctly-disabled button to assert the guard.

## 13. ARTIFACTS (built from final fixed source, commit f210422)
- APK: `android/artifacts/app-release.apk`
  SHA-256 `8368117fdb9682881356dc7a726326b6d462a0746c6f1f21a9ed341ce0756d61`
- AAB: `android/artifacts/app-release.aab`
  SHA-256 `031011789b38840091d65493ef545b022908126e376db90cccb94a1d3d20329b`
- (Rebuilt after PWA-install feature: manifest.webmanifest, sw.js, js/pwa.js,
  maskable icon, INSTALL button. Signatures re-verified. Web QA 44/44 re-run.)

## 14. PHYSICAL DEVICE
**PHYSICAL DEVICE TEST — NOT TESTED.** `adb devices` lists no hardware in this
environment. The 30-step on-device checklist remains for the developer.

## 15. REMAINING ACTIONS
1. Back up keystore + passwords (sandbox does not persist /home/user/keys/)
2. Run the 30-step physical-device test with the signed APK
3. Host privacy-policy.html publicly; enter URL in Play Console
4. Play Console: Data Safety, content rating, target audience, screenshots,
   feature graphic, descriptions (STORE-DESCRIPTION.md), reviewer access note
5. Trademark/name availability check for "Bubbloon Blast"

## 16. FINAL VERDICT
SOURCE QA: PASS (44/44 + fix verifications)
BUILD QA: PASS
SIGNING QA: PASS
PLAY POLICY QA: PASS with 3 USER ACTION items (privacy URL, audience decision, trademark check)
PHYSICAL DEVICE QA: NOT TESTED
ZIP QA: see FINAL PROJECT ZIP section below

### NOT READY — ACTIONS REMAIN
(All environment-testable requirements pass. The ZIP below is a release
candidate; physical-device verification has NOT been performed and is not claimed.)

## FINAL PROJECT ZIP
Filename: `BUBBLOON_BLAST_FINAL_PRODUCTION_v1.0.0.zip`
Size: 3,534,058 bytes (3.4 MB)
SHA-256: `11b72a4b2b1aa85a241e494bb7e1b23981bd166ee32d2ee2307dabd572e139bc`
Location: project root (`/home/user/bubbloon-blast/`)

ZIP QA: integrity test PASS · full content list reviewed · zero secret files
(no .jks/.keystore/.p12/.pem/.env/local.properties/passwords) · extracted to a
clean directory and re-validated (JS syntax, manifest XML, all three RC fixes
present, signed artifact hashes match §13) · contains complete source, Android
project, docs, signing template (SIGNING-SETUP.md), and the signed v1.0.0
AAB/APK in android/artifacts/.

DIRECT PUBLIC DOWNLOAD URL — NOT AVAILABLE FROM CURRENT ENVIRONMENT.
The ZIP is delivered as a workspace file (downloadable from the file viewer).

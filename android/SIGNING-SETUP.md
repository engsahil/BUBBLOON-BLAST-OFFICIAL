# Bubbloon Blast — Release Signing Setup

The repository intentionally contains **no keystore and no passwords**.
To build a signed release you must supply your own credentials.

## 1. Create (or reuse) an upload keystore
```bash
keytool -genkeypair -keystore /secure/path/bubbloon-release.jks \
  -alias bubbloon -keyalg RSA -keysize 2048 -validity 10000
```
Keep the `.jks` OUTSIDE the repository. Back it up plus both passwords in a
password manager. (The original v1.0.0 release was signed with an RSA-2048
key, alias `bubbloon`; its public certificate is in `artifacts/upload_certificate.der`.
If you are continuing that release line, reuse that same keystore — do NOT
generate a new one, or Play will reject updates unless Play App Signing
resets your upload key.)

## 2. Configure user-level Gradle properties
Append to `~/.gradle/gradle.properties` (NEVER to the repo copy):
```
BUBBLOON_STORE_FILE=/secure/path/bubbloon-release.jks
BUBBLOON_STORE_PASSWORD=<store password>
BUBBLOON_KEY_ALIAS=bubbloon
BUBBLOON_KEY_PASSWORD=<key password>
```
`app/build.gradle` picks these up automatically; if they are absent the
release build is produced unsigned.

## 3. Build
```bash
cd android
./sync-web-assets.sh          # copy the web game into app assets
gradle bundleRelease          # AAB for Play Console
gradle assembleRelease        # APK for local device testing
```
(First time: `gradle wrapper --gradle-version 8.9` then use `./gradlew`.)
Requires JDK 17 and Android SDK Platform 36 + Build-Tools 36.

## 4. Verify signatures
```bash
$ANDROID_HOME/build-tools/36.0.0/apksigner verify app/build/outputs/apk/release/app-release.apk
jarsigner -verify app/build/outputs/bundle/release/app-release.aab
```
Expected: "Verifies" and "jar verified."

## Never commit
`*.jks`, `*.keystore`, passwords, `local.properties`, or any credential —
`.gitignore` already blocks these.

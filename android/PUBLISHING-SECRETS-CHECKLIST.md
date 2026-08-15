# Bubbloon Blast — Private Secrets Checklist

This file contains NO secrets. It tells you what to create, where to keep it,
and what to never commit.

## What already exists (created during the release build)
| Item | Location | Secret? |
|---|---|---|
| Upload keystore `bubbloon-release.jks` (RSA-2048, alias `bubbloon`, valid to 2053) | `/home/user/keys/` — OUTSIDE the repo | YES — back it up, never commit |
| Keystore + key passwords | `~/.gradle/gradle.properties` as `BUBBLOON_STORE_FILE / BUBBLOON_STORE_PASSWORD / BUBBLOON_KEY_ALIAS / BUBBLOON_KEY_PASSWORD` | YES — copy values into your password manager |
| Public upload certificate (`upload_certificate.der`, SHA-1/SHA-256) | `android/artifacts/` | No — public info, safe to share with Google |
| Signed AAB + APK v1.0.0 | `android/artifacts/` | No, but keep archived per release |

## What YOU must create (Claude cannot)
| Item | Where to create | Notes |
|---|---|---|
| Google Play Developer account ($25 one-time) | play.google.com/console | Requires identity verification, D-U-N-S if registering as organization |
| Public privacy-policy URL (HTTPS) | Any host you control (GitHub Pages is fine) | Use the exact text from the in-app Privacy screen |
| Support email | Your mail provider | Shown publicly on the listing |
| Store listing assets | From the real game | Screenshots (min 2 phone), feature graphic 1024×500, icon 512×512 (`assets/icon-512.png` exists) |

## Google-managed vs developer-managed
- **GOOGLE-MANAGED (if you enroll in Play App Signing — strongly recommended):**
  the *app signing key* that signs what users download. Google stores it;
  it enables key recovery if you lose your upload key.
- **DEVELOPER-MANAGED (always yours):** the *upload key* (`bubbloon-release.jks`),
  its passwords, your Play Console account + 2FA, the source repo, this
  project's artifacts, the privacy-policy hosting.
- With Play App Signing, a lost upload key can be RESET via Google support;
  without it, a lost signing key means you can NEVER update the app.

## Backup list (store in a password manager + one offline copy)
1. `bubbloon-release.jks` (the file itself)
2. Keystore password, key password, alias name
3. Play Console account credentials + 2FA recovery codes
4. Source repository (the whole `bubbloon-blast/` folder)
5. Signed release artifacts per version (`android/artifacts/`)
6. Privacy-policy text + its URL
7. Store listing assets

## Never commit (already enforced by .gitignore)
`*.jks` · `*.keystore` · `*.p12` · `*.pem` · `.env` / `.env.*` ·
`local.properties` · `keystore.properties` · service-account JSON ·
any file containing passwords. Signing values live ONLY in
`~/.gradle/gradle.properties` (user-level, outside the repo).

## Never do
- Paste passwords/private keys into chat tools, issues, or logs
- Email the keystore unencrypted
- Reuse the keystore password for other accounts
- Keep the ONLY copy of the keystore on one machine

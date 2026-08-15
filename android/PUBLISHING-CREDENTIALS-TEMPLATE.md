# Bubbloon Blast — Publishing Credentials Template

> Fill this in **inside your password manager** — NEVER in this repository.
> This file contains only placeholder names. Committing it is safe;
> committing a filled-in copy is NOT.

## Google account
GOOGLE_PLAY_ACCOUNT=                # the Google account that owns the developer account
GOOGLE_PLAY_DEVELOPER_EMAIL=        # public developer contact email (shown on Play)
GOOGLE_PLAY_DEVELOPER_PHONE=        # contact phone for account verification
PLAY_CONSOLE_2FA_BACKUP_CODES=      # store in password manager, never in repo

## Upload/signing key (developer-managed)
KEYSTORE_FILE=                      # path to bubbloon-release.jks backup
KEYSTORE_ALIAS=                     # key alias (currently: bubbloon)
KEYSTORE_PASSWORD=                  # store password
KEY_PASSWORD=                       # key password
UPLOAD_CERT_SHA1=                   # public — see android/artifacts/upload_certificate.der
UPLOAD_CERT_SHA256=                 # public — same source

## Gradle signing properties (live in ~/.gradle/gradle.properties, NOT in repo)
# BUBBLOON_STORE_FILE=      -> absolute path to the .jks
# BUBBLOON_STORE_PASSWORD=  -> keystore password
# BUBBLOON_KEY_ALIAS=       -> key alias
# BUBBLOON_KEY_PASSWORD=    -> key password

## Store listing
PRIVACY_POLICY_URL=                 # public HTTPS URL you will host (REQUIRED before submission)
SUPPORT_EMAIL=                      # required in Play Console
WEBSITE_URL=                        # optional
APP_NAME=Bubbloon Blast
APPLICATION_ID=com.engineersahil.bubbloonblast

## Not used by this project (leave empty — see COMPLIANCE.md)
FIREBASE_PROJECT_ID=                # NOT REQUIRED
ADMOB_APP_ID=                       # NOT REQUIRED
ANALYTICS_KEY=                      # NOT REQUIRED
CRASHLYTICS=                        # NOT REQUIRED

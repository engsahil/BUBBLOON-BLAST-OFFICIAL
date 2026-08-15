# Bubbloon Blast — Play Console Data Safety Answers
Inspected against the FINAL signed build (app-release.aab, 2026-08-15).
Verification method: aapt2 permission dump of the signed APK, DEX class
inventory, grep of all shipped JS/HTML for network APIs, dependency list.

## Verified facts about the final build
- Permissions in merged manifest: `android.permission.VIBRATE` only
- INTERNET permission: **absent** — the app cannot transmit data
- Network calls in shipped code: none (no fetch/XHR/WebSocket/beacon)
- Third-party SDKs: androidx.webkit only (no data collection)
- Ads / analytics / crash reporting: none
- Account system / login: none
- The only external action: user-initiated `mailto:` link that opens the
  user's own email app (no data is sent by the game itself)

## Form answers

**Does your app collect or share any of the required user data types?**
→ **No**

(That single answer completes the form; Play will display
"No data collected · No data shared". The items below document why.)

| Category | Collected? | Shared? |
|---|---|---|
| Personal info (name, email, address, phone) | No | No |
| Financial info | No | No |
| Location (precise/approximate) | No | No |
| App activity | No | No |
| App info & performance (crash logs, diagnostics) | No | No |
| Device or other IDs | No | No |
| Advertising data | No | No |
| Messages / Photos / Audio / Files / Contacts / Calendar / Health | No | No |

**Account creation:** none — the game is playable immediately with no login.
**Encryption in transit:** not applicable — no data is transmitted.
**Data deletion mechanism:** not applicable for collected data (none exists).
Local save data can be erased by the user at any time: in-game
Settings → Reset Progress, Android Settings → Clear data, or uninstall.
**Purpose of any processing:** n/a — no processing of user data occurs.
**Third-party SDKs and their collection:** androidx.webkit — collects nothing.

## Related console entries
- Privacy policy URL: **USER ACTION REQUIRED** — host `privacy-policy.html`
  at a public HTTPS URL (suggested: GitHub Pages, e.g.
  `https://<your-github-username>.github.io/bubbloon-blast/privacy-policy.html`)
  and enter that URL. This URL is NOT live yet; nothing has been deployed
  from this environment.
- App access (reviewer note): "All content is free, no login required.
  Optional tester unlock: Settings → Activation → code SAHIL2026 unlocks all
  levels for review convenience."
- Ads declaration: **App contains no ads.**

## Consistency check (performed)
App behavior = in-app Privacy Policy = privacy-policy.html = this document.
If any future update adds network features, all four must change together.

# 🫧 BUBBLOON BLAST — v1.0.0

A complete, production-quality mobile Bubble Shooter built around the official
**BUBBLOON BLAST** logo (used unmodified as the master brand asset).

> Made for my Papa ♥ · Made by Engineer Sahil

## Run it
Serve the folder with any static server and open on a phone or narrow browser window:

```bash
cd bubbloon-blast
python3 -m http.server 8000
# open http://localhost:8000
```

No build step, no dependencies, works fully offline.

## What's inside
| File | Purpose |
|---|---|
| `index.html` | All screens (splash, home, stages, levels, game, settings, rewards, events) |
| `style.css` | Full UI design system — buttons, panels, cards, safe areas |
| `js/levels.js` | Data-driven level system: **1,000 levels / 10 themed stages**, generated deterministically & lazily (only the current level is ever in memory) |
| `js/game.js` | Canvas engine: hex grid, dotted aim guide (exactly matches shot physics), wall bounces, flood-fill matching, floating-bubble drops, combos, bombs, specials, particles, ceiling pressure |
| `js/audio.js` | 100% procedural WebAudio: soothing generative ambient music loop + 17 SFX (zero copyrighted audio, zero downloads) |
| `js/ui.js` | Screen flow, save system (localStorage), progression, stars, daily rewards, events, PRO activation |
| `assets/logo.jpg` | Official logo (untouched) |
| `assets/icon-512.png / icon-192.png` | App-icon exports derived from the logo |

## Features
- **10 stages × 100 levels = 1,000 levels**, sequential unlocks, ★★★ ratings, best scores
- Stage themes: Desert Oasis → Enchanted Forest → Ocean Kingdom → Frozen Wonderland → Candy Kingdom → Volcano Valley → Tropical Paradise → Mystic Mountains → Cosmic Galaxy → Sky Kingdom
- Special bubbles introduced progressively: 💣 bomb, 🌈 rainbow, 🪨 stone obstacles (from level 51+)
- Bomb power-up with counter, arming, blast radius, screen shake
- Combo system (NICE! / GREAT! / AMAZING! / MEGA POP! / COMBO xN)
- Falling detached bubbles with physics + drop bonuses
- Ceiling-pressure mechanic (miss too many shots → the ceiling descends)
- 7-day daily rewards with claim persistence & countdown
- Expandable events framework (Daily Challenge & Bubble Rush live)
- Full save system: progress, stars, coins, bombs, settings, rewards, PRO
- Settings: music / SFX / vibration / FX quality / reset progress
- Activation in Settings (Settings → 🔑 Activation, code `SAHIL2026`) unlocks all levels — persists locally
- Bubble Swap button (cannon ↔ next bubble) with arc animation
- Cannon recoil, muzzle flash, bubble load-in animation, first-play tutorial hint
- Best-score tracking with "NEW BEST!" callout, win confetti, low-shots warning
- "MORE LEVELS COMING SOON" card; architecture supports future 2000+/3000+ packs
- Responsive 16:9 → 20:9, safe-area aware, DPR-capped rendering, sprite caching,
  object-pooled particles, auto-pause on backgrounding

## Android packaging
The game is a self-contained PWA-style web app — wrap it with a WebView
(e.g. Android Studio WebView activity, Capacitor, or Trusted Web Activity) to
produce an APK/AAB. `assets/icon-512.png` is the launcher-icon source.

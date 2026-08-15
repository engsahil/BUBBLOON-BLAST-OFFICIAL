/* ============================================================
   Bubbloon Blast — PWA install system
   - Registers the service worker
   - Shows the INSTALL button only when installation is actually
     possible (beforeinstallprompt captured, not already installed)
   - Triggers the NATIVE browser install prompt on click
   - iOS Safari fallback: shows Add-to-Home-Screen instructions
     (beforeinstallprompt does not exist on iOS)
   ============================================================ */
'use strict';

(function () {
  const btn = document.getElementById('btn-install');
  if (!btn) return;

  /* ---------- already running as an installed app? ---------- */
  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches
        || window.navigator.standalone === true; // iOS
  }

  /* ---------- service worker ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {
        /* SW failure must never break the game (e.g. non-HTTPS preview) */
      });
    });
  }

  if (isStandalone()) return; // installed: never show the button

  /* ---------- native install prompt (Android Chrome / desktop) ---------- */
  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();          // stop the mini-infobar; we show our button
    deferredPrompt = e;
    btn.hidden = false;          // only now is install genuinely available
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    btn.hidden = true;
    if (window.UI && UI.toast) UI.toast('🎉 Bubbloon Blast installed!');
  });

  /* ---------- iOS Safari fallback ---------- */
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = isIOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  if (isSafari && !isStandalone()) {
    // beforeinstallprompt never fires on iOS — show the button as a helper
    btn.hidden = false;
  }

  btn.addEventListener('click', async () => {
    if (deferredPrompt) {
      // NATIVE browser install prompt
      deferredPrompt.prompt();
      try {
        const choice = await deferredPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') btn.hidden = true;
      } catch (e) { /* user dismissed */ }
      deferredPrompt = null;
    } else if (isSafari) {
      if (window.UI && UI.toast) {
        UI.toast('On iPhone/iPad: tap Share (□↑) then "Add to Home Screen"', 4000);
      }
    }
    // On unsupported browsers the button is never shown, so no dead-end here.
  });
})();

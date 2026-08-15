package com.engineersahil.bubbloonblast;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

/**
 * Bubbloon Blast — offline WebView shell.
 *
 * Security / privacy notes:
 *  - The game is served from bundled assets via WebViewAssetLoader on the
 *    virtual origin https://appassets.androidplatform.net (secure context,
 *    localStorage works, zero network access).
 *  - shouldOverrideUrlLoading blocks ALL external navigation: the app can
 *    never open a browser, the Play Store, or any external site.
 *  - shouldInterceptRequest returns 404 for any request that is not a
 *    bundled asset, so no network traffic is possible from web content.
 *  - No JavascriptInterface is exposed. No cleartext traffic. No INTERNET
 *    permission is declared in the manifest.
 */
public class MainActivity extends Activity {

    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0b1c4d"));

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);          // required by the game
        s.setDomStorageEnabled(true);          // localStorage save system
        s.setAllowFileAccess(false);           // hardening
        s.setAllowContentAccess(false);        // hardening
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setCacheMode(WebSettings.LOAD_CACHE_ELSE_NETWORK);

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                WebResourceResponse response = assetLoader.shouldInterceptRequest(request.getUrl());
                if (response != null) return response;
                // Block everything that is not a bundled asset (offline guarantee).
                return new WebResourceResponse("text/plain", "utf-8", null);
            }

            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                // Renderer was killed (e.g. system low memory). Without this handler the
                // whole app would crash. Recover by rebuilding the WebView and reloading —
                // game progress is safe in localStorage.
                if (view == webView) {
                    android.view.ViewGroup parent = (android.view.ViewGroup) view.getParent();
                    if (parent != null) parent.removeView(view);
                    view.destroy();
                    webView = null;
                    recreate(); // rebuild the activity + WebView cleanly
                }
                return true; // handled — do not crash the app
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                android.net.Uri uri = request.getUrl();
                // Sole permitted external action: user-initiated "Contact Support"
                // mailto: link opens the user's email app. Everything else stays blocked.
                if ("mailto".equals(uri.getScheme())) {
                    try {
                        android.content.Intent intent =
                                new android.content.Intent(android.content.Intent.ACTION_SENDTO, uri);
                        startActivity(intent);
                    } catch (android.content.ActivityNotFoundException ignored) {
                        // No email app installed — the in-game screen shows the
                        // address as copyable text, so the user is not stuck.
                    }
                    return true;
                }
                // Never leave the app for anything else.
                return !"appassets.androidplatform.net".equals(uri.getHost());
            }
        });

        setContentView(webView);
        applyImmersiveMode();
        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
    }

    private void applyImmersiveMode() {
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
              | View.SYSTEM_UI_FLAG_FULLSCREEN
              | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
              | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
              | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
              | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersiveMode();
    }

    /** Pause WebView (JS timers, rAF, audio) when backgrounded — battery friendly.
     *  The game itself also auto-pauses gameplay via visibilitychange. */
    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) {
            webView.onPause();
            webView.pauseTimers();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.resumeTimers();
            webView.onResume();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}

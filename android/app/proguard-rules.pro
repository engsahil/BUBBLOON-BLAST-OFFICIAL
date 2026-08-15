# Bubbloon Blast — release rules.
# The app has a single Activity and one androidx library; defaults suffice.
# Keep the WebViewAssetLoader path handlers (reflection-free, but explicit is safe):
-keep class androidx.webkit.** { *; }
# No JavascriptInterface is used, so no additional keep rules are needed.

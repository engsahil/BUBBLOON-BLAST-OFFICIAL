#!/usr/bin/env python3
"""
Bubbloon Blast — launcher icon generator.

Reads assets/logo.jpg and regenerates the Android launcher icons
(ic_launcher.png) for every density bucket. Safe to re-run any time.

Usage:  python3 tools/sync-assets.py
"""
import os
import sys

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGO = os.path.join(ROOT, "assets", "logo.jpg")
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")

DENSITIES = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}


def rounded_icon(logo, size):
    """Scale the logo to size x size and apply rounded corners."""
    im = logo.resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    radius = int(size * 0.18)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, size - 1, size - 1], radius=radius, fill=255
    )
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(im, (0, 0), mask)
    return out


def main():
    if not os.path.isfile(LOGO):
        sys.exit(f"ERROR: logo not found at {LOGO}")
    logo = Image.open(LOGO).convert("RGBA")

    for density, size in DENSITIES.items():
        folder = os.path.join(RES, f"mipmap-{density}")
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, "ic_launcher.png")
        rounded_icon(logo, size).save(path)
        print(f"wrote {path} ({size}x{size})")

    print("done")


if __name__ == "__main__":
    main()

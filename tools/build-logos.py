#!/usr/bin/env python3
"""One round logo (rule: README "One logo, one picture per machine"). icons/logo.png is the master, drawn on screens and PDFs.
This makes the phone's app icons from it: the logo on navy. After a change to logo.png run: python3 tools/build-logos.py (needs Pillow)."""
from pathlib import Path
from PIL import Image
I = Path(__file__).resolve().parent.parent / 'icons'; logo = Image.open(I / 'logo.png').convert('RGBA'); NAVY = (11, 53, 117)
for name, size, part in (('icon-512', 512, .82), ('icon-192', 192, .82), ('maskable-512', 512, .62), ('apple-touch-icon', 180, .82), ('favicon-32', 32, .94)):
    w = round(size * part); im = Image.new('RGB', (size, size), NAVY); l = logo.resize((w, w), Image.LANCZOS); im.paste(l, ((size - w) // 2,) * 2, l); im.save(I / (name + '.png'), optimize=True); print(name, size)

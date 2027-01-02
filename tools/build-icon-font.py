#!/usr/bin/env python3
"""Builds icons/bco-icons.woff2 from the drawings in icons/r2 (rule: README "App icons").
Each sign the app writes (✓ ✎ 📍 …) gets the Blue Cranes drawing, in the colour of the words around it.
Run from the repo: pip install picosvg fonttools brotli, then: python3 tools/build-icon-font.py"""
import re, sys
from pathlib import Path
from picosvg.svg import SVG
from picosvg.svg_types import SVGPath
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path

ROOT = Path(__file__).resolve().parent.parent
MAP = {
 'pin':'📍', 'truck':'🚚', 'home':'🏠⌂', 'phone':'📞', 'lock':'🔒', 'holiday':'🎉', 'signed':'👍', 'camera':'📷', 'gallery':'🖼', 'receipt':'🧾', 'ruler':'📏',
 'auto-number':'🔢', 'next-item':'▶', 'refurbish':'♻', 'technician':'👷', 'swap':'⇄', 'preview':'👁', 'repair':'🔧', 'replace':'🔁', 'control-room':'🎛', 'settings':'⚙',
 'tidy':'🧹', 'update':'🆕✨', 'jobs':'📋', 'certificate':'📄', 'printer':'🖨', 'history':'🕘', 'updated':'🕓', 'calendar':'📅', 'note':'📝', 'box':'📦', 'email':'✉',
 'inbox':'📥', 'person':'👤', 'folder':'📁', 'factory':'🏭', 'search':'🔍', 'find-description':'🔎', 'question':'❓', 'edit':'✎✏', 'keep':'📌', 'backup':'🗂', 'open-folder':'📂',
 'save':'💾', 'delete':'🗑', 'share':'📤', 'check':'✓✔', 'close':'✕', 'warning':'⚠', 'waiting':'⏳', 'plus':'＋', 'signature':'✍', 'download':'⬇', 'up':'⬆', 'refresh':'↻',
 'undo':'↺', 'restore':'↩', 'expand':'▾', 'collapse':'▴', 'disclosure':'▸', 'previous':'‹', 'next':'›', 'checked':'☑', 'unchecked':'☐', 'info':'ⓘ' }
BOLD = { 'check':2.4, 'close':2.4, 'plus':2.2, 'expand':2.2, 'collapse':2.2, 'disclosure':2.2, 'previous':2.2, 'next':2.2 }   # must be easy to see on site
CROP = { 'expand':(4, 21), 'collapse':(4, 21), 'disclosure':(5, 20), 'previous':(6, 17.5), 'next':(6.5, 18), 'check':(2, 24), 'close':(4, 23), 'plus':(3, 23) }   # narrow signs take less room
EM, K, DOWN = 1000, 1250 / 24, 250   # a drawing is 1.25 × the letter size and drops 0.25 below the line

def glyph(name):
    s = (ROOT / 'icons/r2' / (name + '.svg')).read_text()
    if name in BOLD: s = re.sub(r'stroke-width="[\d.]+"', f'stroke-width="{BOLD[name]}"', s, count=1)
    pico = SVG.fromstring(s).topicosvg(); x0, x1 = CROP.get(name, (0, 24))
    whole = SVGPath(d=' '.join(p.as_path().d for p in pico.shapes())).remove_overlaps()
    tt = TTGlyphPen(None); parse_path(whole.d, TransformPen(Cu2QuPen(tt, 1.0, reverse_direction=True), (K, 0, 0, -K, -x0 * K, 24 * K - DOWN)))
    return tt.glyph(), round((x1 - x0) * K)

glyphs, metrics, cmap = {}, {}, {}
empty = TTGlyphPen(None).glyph(); glyphs['.notdef'] = empty; metrics['.notdef'] = (EM, 0); glyphs['vs16'] = empty; metrics['vs16'] = (0, 0); cmap[0xFE0F] = 'vs16'
for name, chars in MAP.items():
    g, w = glyph(name); glyphs[name] = g; metrics[name] = (w, 0)
    for c in chars: cmap[ord(c)] = name
fb = FontBuilder(EM, isTTF=True); fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cmap, uvs=[(c, 0xFE0F, None) for c in cmap if c != 0xFE0F]); fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({ n:(w, fb.font['glyf'][n].xMin if hasattr(fb.font['glyf'][n], 'xMin') else 0) for n, (w, _) in metrics.items() })
fb.setupHorizontalHeader(ascent=900, descent=-200); fb.setupNameTable({ 'familyName':'BcoIcons', 'styleName':'Regular' }); fb.setupOS2(sTypoAscender=900, sTypoDescender=-200, usWinAscent=900, usWinDescent=200); fb.setupPost()
fb.font['head'].created = fb.font['head'].modified = 0   # the same drawings always give the same file
fb.font.recalcTimestamp = False; fb.font.flavor = 'woff2'; out = ROOT / 'icons/bco-icons.woff2'; fb.save(out)
rng = ','.join('U+%X' % c for c in sorted(cmap)); print(len(MAP), 'drawings,', out.stat().st_size, 'bytes'); print(rng)

"""Builds the outlines into a font file. The vertical metrics are Figtree's, so the symbols never
change the height of a line.
"""

from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

from .outlines import GLYPHS

FAMILY = "Deadline Symbols"
OUTPUT = Path(__file__).resolve().parents[2] / "src" / "ui" / "fonts" / "symbols.woff2"
UNITS_PER_EM = 1000
ASCENT = 950
DESCENT = 250
# A fixed date (seconds since 1904), so the same outlines give the same bytes.
BUILT_AT = 3_870_000_000


def build() -> None:
    names = {code: f"uni{code:04X}" for code in GLYPHS}
    order = [".notdef", *names.values()]
    pens = {name: TTGlyphPen(None) for name in order}
    widths = {".notdef": 500}
    for code, (width, draw) in GLYPHS.items():
        draw(pens[names[code]])
        widths[names[code]] = width
    glyphs = {name: pen.glyph() for name, pen in pens.items()}

    font = FontBuilder(UNITS_PER_EM, isTTF=True)
    font.setupGlyphOrder(order)
    font.setupCharacterMap(names)
    font.setupGlyf(glyphs)
    table = font.font["glyf"]
    for glyph in glyphs.values():
        glyph.recalcBounds(table)
    font.setupHorizontalMetrics(
        {name: (widths[name], getattr(glyphs[name], "xMin", 0)) for name in order}
    )
    font.setupHorizontalHeader(ascent=ASCENT, descent=-DESCENT)
    font.setupNameTable({"familyName": FAMILY, "styleName": "Regular"})
    font.setupOS2(
        version=4,
        sTypoAscender=ASCENT,
        sTypoDescender=-DESCENT,
        sTypoLineGap=0,
        usWinAscent=ASCENT,
        usWinDescent=DESCENT,
        # USE_TYPO_METRICS and REGULAR, as Figtree sets them.
        fsSelection=(1 << 7) | (1 << 6),
    )
    font.setupPost()
    font.updateHead(created=BUILT_AT, modified=BUILT_AT)
    font.font.recalcTimestamp = False
    font.font.flavor = "woff2"
    font.save(OUTPUT)

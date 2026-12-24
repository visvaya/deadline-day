# /// script
# requires-python = ">=3.12"
# dependencies = ["fonttools==4.69.1", "brotli==1.2.1"]
# ///
"""Draws src/ui/fonts/symbols.woff2: the symbols the game prints and Figtree does not have.

Without this file every phone draws them with a font of its own, in its own size. Run it after a change
of the outlines below and commit the result: uv run scripts/build-symbols-font.py

All lengths are font units, 1000 to the em, with y going up from the baseline. The vertical metrics are
Figtree's, so the symbols never change the height of a line.
"""

import argparse
import math
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

FAMILY = "Deadline Symbols"
OUTPUT = Path(__file__).resolve().parent.parent / "src" / "ui" / "fonts" / "symbols.woff2"
UNITS_PER_EM = 1000
ASCENT = 950
DESCENT = 250
# A fixed date (seconds since 1904), so the same outlines give the same bytes.
BUILT_AT = 3_870_000_000

# The double arrow beside a rating with no change to show. It is as tall as the digits of Figtree
# (712). On its left it has the side bearing of Figtree's "+" (85). On its right it has more: it is only
# followed by "0" or "?", whose own side space is small (22 and 19), while "+" is followed by a tabular
# digit with more of it (65 for "3"). So the arrow is spaced like "+3".
ARROW_HEIGHT = 712
ARROW_WIDTH = round(0.68 * ARROW_HEIGHT)
ARROW_HEAD = round(0.37 * ARROW_HEIGHT)
ARROW_STEM = round(0.18 * ARROW_HEIGHT)
ARROW_BEARINGS = (85, 85 + 65 - 20)

# The age triangles are 0.76 of the age digits' height when set at 5/6 of the age's type size
# (src/ui/styles.css, .dd-age-trend), and 1.1 of their own height wide. No left side bearing. The gap to
# the age is the row's own 1 px and the side space of the age's first digit; the marks take a little of
# it back, so that it is about 1.3 px on a tile.
AGE_MARK_RIGHT_BEARING = -30
TRIANGLE_HEIGHT = round(0.76 * ARROW_HEIGHT * 6 / 5)
TRIANGLE_WIDTH = round(1.1 * TRIANGLE_HEIGHT)


def polygon(*points):
    """One straight-edged contour; an outer contour runs clockwise, a hole the other way."""

    def draw(pen):
        pen.moveTo(points[0])
        for point in points[1:]:
            pen.lineTo(point)
        pen.closePath()

    return draw


def arrow():
    left, right = ARROW_BEARINGS[0], ARROW_BEARINGS[0] + ARROW_WIDTH
    middle = (left + right) // 2
    stem_left = middle - ARROW_STEM // 2
    stem_right = stem_left + ARROW_STEM
    lower, upper = ARROW_HEAD, ARROW_HEIGHT - ARROW_HEAD
    return polygon(
        (middle, ARROW_HEIGHT),
        (right, upper),
        (stem_right, upper),
        (stem_right, lower),
        (right, lower),
        (middle, 0),
        (left, lower),
        (stem_left, lower),
        (stem_left, upper),
        (left, upper),
    )


def star_points(scale):
    """The ten corners of a regular five-pointed star, clockwise from the top."""
    outer, inner = 495 * scale, 495 * 0.382 * scale
    corners = []
    for index in range(10):
        angle = math.radians(90 - 36 * index)
        radius = inner if index % 2 else outer
        corners.append((round(500 + radius * math.cos(angle)), round(306 + radius * math.sin(angle))))
    return corners


def hollow_star(pen):
    polygon(*star_points(1))(pen)
    polygon(*reversed(star_points(0.57)))(pen)


def wave(pen, middle):
    """One stroke of the approximate-equality sign."""
    left, width, half = 27, 660, 66

    def x(share):
        return round(left + width * share)

    pen.moveTo((x(0), middle - 45 + half))
    pen.qCurveTo((x(0.22), middle + 150 + half), (x(0.5), middle + half))
    pen.qCurveTo((x(0.78), middle - 150 + half), (x(1), middle + 45 + half))
    pen.lineTo((x(1), middle + 45 - half))
    pen.qCurveTo((x(0.78), middle - 150 - half), (x(0.5), middle - half))
    pen.qCurveTo((x(0.22), middle + 150 - half), (x(0), middle - 45 - half))
    pen.closePath()


def almost_equal(pen):
    wave(pen, 430)
    wave(pen, 214)


# code point: (advance width, outline). Apart from the arrow and the two age triangles, the sizes follow
# what the game showed when these characters came from system fonts. The strokes are as thick as what a
# symbol stands with: "≈" as the age digits of a squad tile (weight 600, the symbol set at 5/6 of
# their size), the check as the cross beside it in a notification. The stars stand in a bold row and in
# a regular one, so their size is between the two.
GLYPHS = {
    0x2195: (sum(ARROW_BEARINGS) + ARROW_WIDTH, arrow()),
    0x2248: (687 + AGE_MARK_RIGHT_BEARING, almost_equal),
    0x25B2: (
        TRIANGLE_WIDTH + AGE_MARK_RIGHT_BEARING,
        polygon((0, 0), (TRIANGLE_WIDTH // 2, TRIANGLE_HEIGHT), (TRIANGLE_WIDTH, 0)),
    ),
    0x25BC: (
        TRIANGLE_WIDTH + AGE_MARK_RIGHT_BEARING,
        polygon(
            (0, TRIANGLE_HEIGHT), (TRIANGLE_WIDTH, TRIANGLE_HEIGHT), (TRIANGLE_WIDTH // 2, 0)
        ),
    ),
    0x25B4: (488, polygon((38, 116), (244, 469), (450, 116))),
    0x25BE: (488, polygon((38, 436), (450, 436), (244, 83))),
    0x2605: (1000, polygon(*star_points(1))),
    0x2606: (1000, hollow_star),
    0x2713: (
        1000,
        polygon(
            (205, 345), (313, 405), (428, 185), (852, 745), (952, 670), (475, 40), (362, 40)
        ),
    ),
    0x2715: (
        762,
        polygon(
            (8, 631), (96, 719), (381, 434), (666, 719), (754, 631), (469, 346),
            (754, 61), (666, -27), (381, 258), (96, -27), (8, 61), (293, 346),
        ),
    ),
}


def build():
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


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    build()
    print(f"{OUTPUT.name}: {len(GLYPHS)} symbols, {OUTPUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()

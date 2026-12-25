"""Draws src/ui/fonts/symbols.woff2: the symbols the game prints and Figtree does not have.

Without this file every phone draws them with a font of its own, in its own size. Run it after a
change of the outlines below and commit the result: uv run scripts/build-symbols-font.py

All lengths are font units, 1000 to the em, with y going up from the baseline. The vertical metrics
are Figtree's, so the symbols never change the height of a line.
"""

import argparse
import math
from collections.abc import Callable
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.basePen import AbstractPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

Point = tuple[int, int]
Outline = Callable[[AbstractPen], None]

FAMILY = "Deadline Symbols"
OUTPUT = Path(__file__).resolve().parent.parent / "src" / "ui" / "fonts" / "symbols.woff2"
UNITS_PER_EM = 1000
ASCENT = 950
DESCENT = 250
# A fixed date (seconds since 1904), so the same outlines give the same bytes.
BUILT_AT = 3_870_000_000

# The age marks and the change mark are one shape: an open caret, a stroke with a sharp corner whose
# arms stand this far off the vertical.
CARET_ARM = math.radians(25)
# Of Figtree's "0": its top, and how far its round foot reaches under the baseline.
DIGIT_TOP, DIGIT_FOOT = 712, -12

# The change mark beside a rating with nothing to show: a caret up above a caret down, together
# exactly as tall as a digit. The stroke is the minus sign at the weight of the change (700). On its
# left it has the side bearing of Figtree's "+" (85). On its right it has more: it is only followed
# by "0" or "?", whose own side space is small (22 and 19), while "+" is followed by a tabular digit
# with more of it (65 for "3"). So the pair is spaced like "+3".
PAIR_GAP = 100
PAIR_CARET_HEIGHT = (DIGIT_TOP - DIGIT_FOOT - PAIR_GAP) // 2
PAIR_STROKE = 109
PAIR_BEARINGS = (85, 85 + 65 - 20)

# The age carets are set at 5/6 of the age's type size (src/ui/styles.css, .dd-age-trend). Their
# stroke is the same minus sign, between what the two rows of a squad tile ask for (123 and 109).
# The ink ends a little inside the advance on the left and reaches a little past it on the right, so
# that the mark is about 1.3 px from the age on a tile.
AGE_CARET_TIP = (584, 65)  # of the caret up and of the caret down
AGE_CARET_HEIGHT = 519
AGE_CARET_STROKE = 116
AGE_CARET_MIDDLE = round(AGE_CARET_HEIGHT * math.tan(CARET_ARM))
AGE_MARK_RIGHT_BEARING = -30
AGE_CARET_ADVANCE = 2 * AGE_CARET_MIDDLE + AGE_MARK_RIGHT_BEARING

# The "≈" stroke: the minus sign at the weight of a squad tile's age (600), at 5/6 of its size.
WAVE_STROKE = 113


def polygon(*points: Point) -> Outline:
    """One straight-edged contour; an outer contour runs clockwise, a hole the other way."""

    def draw(pen: AbstractPen) -> None:
        pen.moveTo(points[0])
        for point in points[1:]:
            pen.lineTo(point)
        pen.closePath()

    return draw


def caret_points(
    middle: float, tip: int, height: float, stroke: int, direction: int
) -> list[Point]:
    """The filled outline of a stroked caret: miter corner at the tip, ends cut square to the arms.

    "height" is measured from the outer tip to the ends of the stroke's centre line; "direction" is
    1 for a caret pointing up and -1 for one pointing down.
    """
    half = stroke / 2
    apex = height - half / math.sin(CARET_ARM)  # above the ends of the centre line
    spread = apex * math.tan(CARET_ARM)
    across, along = half * math.cos(CARET_ARM), half * math.sin(CARET_ARM)
    end = tip - direction * height
    right = (
        (spread + across, along),
        (spread - across, -along),
    )
    points = [
        (middle, tip),
        *((middle + x, end + direction * y) for x, y in right),
        (middle, end + direction * (apex - half / math.sin(CARET_ARM))),
        *((middle - x, end + direction * y) for x, y in reversed(right)),
    ]
    corners = [(round(x), round(y)) for x, y in points]
    return corners if direction > 0 else corners[::-1]


def pair_half_width() -> int:
    """From the middle of the change mark to the edge of its ink."""
    xs = [x for x, _ in caret_points(0, DIGIT_TOP, PAIR_CARET_HEIGHT, PAIR_STROKE, 1)]
    return max(xs)


def caret_pair(pen: AbstractPen) -> None:
    middle = PAIR_BEARINGS[0] + pair_half_width()
    for tip, direction in ((DIGIT_TOP, 1), (DIGIT_FOOT, -1)):
        polygon(*caret_points(middle, tip, PAIR_CARET_HEIGHT, PAIR_STROKE, direction))(pen)


def age_caret(direction: int) -> Outline:
    tip = AGE_CARET_TIP[0 if direction > 0 else 1]
    return polygon(
        *caret_points(AGE_CARET_MIDDLE, tip, AGE_CARET_HEIGHT, AGE_CARET_STROKE, direction)
    )


def star_points(scale: float) -> list[Point]:
    """The ten corners of a regular five-pointed star, clockwise from the top."""
    outer, inner = 495 * scale, 495 * 0.382 * scale
    corners = []
    for index in range(10):
        angle = math.radians(90 - 36 * index)
        radius = inner if index % 2 else outer
        corners.append(
            (round(500 + radius * math.cos(angle)), round(306 + radius * math.sin(angle)))
        )
    return corners


def hollow_star(pen: AbstractPen) -> None:
    polygon(*star_points(1))(pen)
    polygon(*reversed(star_points(0.57)))(pen)


def wave(pen: AbstractPen, middle: int) -> None:
    """One stroke of the approximate-equality sign: two curves, half a stroke each side."""
    curves = (
        ((27, middle - 45), (172, middle + 150), (357, middle)),
        ((357, middle), (542, middle - 150), (687, middle + 45)),
    )
    upper, lower = [], []
    for index, (start, control, end) in enumerate(curves):
        # The second curve starts where the first one ends.
        for step in range(index, 13):
            t = step / 12
            x, y = (
                (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t**2 * c
                for a, b, c in zip(start, control, end, strict=True)
            )
            dx, dy = (
                (1 - t) * (b - a) + t * (c - b) for a, b, c in zip(start, control, end, strict=True)
            )
            scale = WAVE_STROKE / 2 / math.hypot(dx, dy)
            upper.append((round(x - dy * scale), round(y + dx * scale)))
            lower.append((round(x + dy * scale), round(y - dx * scale)))
    polygon(*upper, *reversed(lower))(pen)


def almost_equal(pen: AbstractPen) -> None:
    wave(pen, 430)
    wave(pen, 214)


# code point: (advance width, outline). Apart from the change mark and the two age carets, the sizes
# follow what the game showed when these characters came from system fonts. The strokes are as thick
# as what a symbol stands with: "≈" as the minus sign at the weight of a squad tile's age, the check
# as the cross beside it in a notification. The stars stand in a bold row and in a regular one, so
# their size is between the two.
GLYPHS = {
    0x2195: (sum(PAIR_BEARINGS) + 2 * pair_half_width(), caret_pair),
    0x2248: (687 + AGE_MARK_RIGHT_BEARING, almost_equal),
    0x25B2: (AGE_CARET_ADVANCE, age_caret(1)),
    0x25BC: (AGE_CARET_ADVANCE, age_caret(-1)),
    0x25B4: (488, polygon((38, 116), (244, 469), (450, 116))),
    0x25BE: (488, polygon((38, 436), (450, 436), (244, 83))),
    0x2605: (1000, polygon(*star_points(1))),
    0x2606: (1000, hollow_star),
    0x2713: (
        1000,
        polygon((205, 345), (313, 405), (428, 185), (852, 745), (952, 670), (475, 40), (362, 40)),
    ),
    0x2715: (
        762,
        polygon(
            (8, 631),
            (96, 719),
            (381, 434),
            (666, 719),
            (754, 631),
            (469, 346),
            (754, 61),
            (666, -27),
            (381, 258),
            (96, -27),
            (8, 61),
            (293, 346),
        ),
    ),
}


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


def main() -> None:
    argparse.ArgumentParser(description=__doc__).parse_args()
    build()
    print(f"{OUTPUT.name}: {len(GLYPHS)} symbols, {OUTPUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()

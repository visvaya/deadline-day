"""Draws src/ui/fonts/symbols.woff2: the symbols the game prints and Figtree does not have.

Without this file every phone draws them with a font of its own, in its own size. Run it after a
change of the outlines in scripts/symbols/outlines.py and commit the result:
uv run scripts/build-symbols-font.py
"""

import argparse

from symbols import font
from symbols.outlines import GLYPHS


def main() -> None:
    argparse.ArgumentParser(description=__doc__).parse_args()
    font.build()
    print(f"{font.OUTPUT.name}: {len(GLYPHS)} symbols, {font.OUTPUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()

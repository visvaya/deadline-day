"""The committed symbol font is what scripts/build-symbols-font.py draws."""

import importlib.util
import sys
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest
from fontTools.pens.recordingPen import RecordingPen
from symbols import font, outlines

ROOT = Path(__file__).resolve().parents[2]


def load_script() -> ModuleType:
    """Imports the command by path: a kebab-case file name is not a module name."""
    spec = importlib.util.spec_from_file_location(
        "build_symbols_font", ROOT / "scripts" / "build-symbols-font.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


script = load_script()


def contours(draw: Any) -> list[list[tuple[int, int]]]:
    """The corners of each closed contour that an outline function draws."""
    pen = RecordingPen()
    draw(pen)
    found: list[list[tuple[int, int]]] = []
    for operator, points in pen.value:
        if operator == "moveTo":
            found.append([points[0]])
        elif operator == "lineTo":
            found[-1].append(points[0])
    return found


def signed_area(points: list[tuple[int, int]]) -> float:
    """Negative for a clockwise contour, with y going up."""
    pairs = zip(points, [*points[1:], points[0]], strict=True)
    return sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in pairs) / 2


def test_build_reproduces_the_committed_font(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    built = tmp_path / "symbols.woff2"
    committed = font.OUTPUT.read_bytes()
    monkeypatch.setattr(font, "OUTPUT", built)
    monkeypatch.setattr(sys, "argv", ["build-symbols-font.py"])

    script.main()

    assert built.read_bytes() == committed
    assert capsys.readouterr().out == f"symbols.woff2: 10 symbols, {len(committed)} bytes\n"


def test_unknown_argument_stops_before_writing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    built = tmp_path / "symbols.woff2"
    monkeypatch.setattr(font, "OUTPUT", built)
    monkeypatch.setattr(sys, "argv", ["build-symbols-font.py", "--dry-run"])

    with pytest.raises(SystemExit) as stopped:
        script.main()

    assert stopped.value.code == 2
    assert not built.exists()


def test_change_mark_is_two_carets_exactly_as_tall_as_a_digit() -> None:
    up, down = contours(outlines.caret_pair)

    assert max(y for _, y in up) == outlines.DIGIT_TOP
    assert min(y for _, y in down) == outlines.DIGIT_FOOT
    assert min(y for _, y in up) > max(y for _, y in down)
    assert min(x for x, _ in up) == outlines.PAIR_BEARINGS[0]


def test_both_age_carets_run_clockwise_and_mirror_each_other() -> None:
    [up] = contours(outlines.age_caret(1))
    [down] = contours(outlines.age_caret(-1))
    tip_up, tip_down = outlines.AGE_CARET_TIP

    assert signed_area(up) < 0
    assert signed_area(down) < 0
    assert sorted((x, tip_up - y) for x, y in up) == sorted((x, y - tip_down) for x, y in down)


def test_hollow_star_has_a_hole_wound_the_other_way() -> None:
    outer, hole = contours(outlines.hollow_star)

    assert outer[0] == (500, 801)
    assert signed_area(outer) < 0 < signed_area(hole)
    assert max(y for _, y in hole) < max(y for _, y in outer)

import { expect, test, type Locator, type Page } from "@playwright/test";

import { act, openGame, openOffer, openPlayerReport } from "./open-offer";

/**
 * Small marks standing in a line of text (the "?" of a tooltip, a crest, a cup
 * logo) sit level with it: their middle lies between the middle of the capitals
 * and the middle of the small letters. A mark one pixel off is plain to see on a
 * phone, and no screenshot at normal size or overflow check notices it.
 */
const TOLERANCE_PX = 0.5;
const MARKS = ".dd-info-popover-trigger, .dd-club-mark, .dd-cup-i";

/** How far below (negative) or above the target each visible mark stands. */
const measureMarks = (page: Page) =>
  page.evaluate((selector) => {
    const context = document.createElement("canvas").getContext("2d");
    return [...document.querySelectorAll(selector)]
      .filter((mark) => mark.getClientRects().length > 0)
      .map((mark) => {
        const anchor = mark.closest(".dd-info-popover") ?? mark;
        const parent = anchor.parentElement;
        if (!context || !parent) throw new Error("Cannot measure a mark");
        // An empty inline block ends on the baseline of the line it is put in.
        const probe = document.createElement("span");
        probe.style.cssText = "display:inline-block;width:0;height:0";
        const isFlexItem = getComputedStyle(parent).display.includes("flex");
        if (isFlexItem && anchor.previousElementSibling) {
          anchor.previousElementSibling.append(probe);
        } else anchor.before(probe);
        const baseline = probe.getBoundingClientRect().bottom;
        const text = getComputedStyle(probe.parentElement ?? parent);
        probe.remove();
        // Measured large, so that the font metrics are not rounded.
        context.font = `${text.fontWeight} 200px ${text.fontFamily}`;
        const capAndX =
          context.measureText("H").actualBoundingBoxAscent +
          context.measureText("x").actualBoundingBoxAscent;
        const target = (capAndX / 4) * (Number.parseFloat(text.fontSize) / 200);
        const box = mark.getBoundingClientRect();
        return {
          kind: mark.classList[0],
          host: parent.className || parent.tagName,
          offBy: baseline - (box.top + box.height / 2) - target,
        };
      });
  }, MARKS);

const misaligned = async (page: Page) => {
  const marks = await measureMarks(page);
  return {
    kinds: [...new Set(marks.map((mark) => String(mark.kind)))].sort((a, b) => a.localeCompare(b)),
    off: marks.filter((mark) => Math.abs(mark.offBy) > TOLERANCE_PX),
  };
};

test("keeps every mark in a line of text level with it", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openGame(page);
  await openOffer(page);

  const offer = await misaligned(page);
  expect(offer).toEqual({
    kinds: ["dd-club-mark", "dd-cup-i", "dd-info-popover-trigger"],
    off: [],
  });

  // The squad drawer's reports have their own "?" marks, in other type sizes.
  await openPlayerReport(page);
  // Without a "?" on the screen the measurement below would pass on nothing.
  await expect(
    page.locator(".dd-player-report:not([hidden]) .dd-info-popover-trigger").first()
  ).toBeVisible();
  expect((await misaligned(page)).off).toEqual([]);
});

/**
 * The ring and the "?" have to be one drawing: a browser rounds a text and a
 * border to the screen's pixels separately, which put the "?" up to a pixel off.
 */
test("keeps the question mark in the centre of its ring", async ({ page }) => {
  await openGame(page);
  await openOffer(page);

  const marks = page.locator(".dd-info-popover-trigger:visible");
  await expect(marks.first()).toBeVisible();
  const offCentre = await marks.evaluateAll((buttons) =>
    buttons.map((button) => {
      const ring = button.querySelector("svg > circle");
      const glyph = button.querySelector("svg > path");
      if (!ring || !glyph) throw new Error("The ring and the question mark are not one drawing");
      const [outer, inner] = [ring.getBoundingClientRect(), glyph.getBoundingClientRect()];
      return Math.hypot(
        inner.x + inner.width / 2 - (outer.x + outer.width / 2),
        inner.y + inner.height / 2 - (outer.y + outer.height / 2)
      );
    })
  );
  expect(Math.max(...offCentre)).toBeLessThan(0.05);
});

/**
 * The "?" marks on the screen, and those that leave the line of the word before
 * them. The box each one stands in is narrowed pixel by pixel, so that every
 * place where its line can break is tried, whatever the words are.
 */
const strandedMarks = (page: Page) =>
  page.evaluate(() => {
    const onTheLineOfItsWord = (mark: Element) => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      walker.currentNode = mark.parentElement ?? mark;
      let text = walker.previousNode();
      while (text && !text.textContent?.trim()) text = walker.previousNode();
      if (!text) throw new Error("A help button follows no text");
      const end = (text.textContent ?? "").trimEnd().length;
      const range = document.createRange();
      range.setStart(text, end - 1);
      range.setEnd(text, end);
      // A clipped name's last letter is out of sight: the mark follows the box it is cut to.
      const host = text.parentElement;
      const clipped = host && host.clientHeight > 0 && getComputedStyle(host).overflow === "hidden";
      const letter = clipped ? host.getBoundingClientRect() : [...range.getClientRects()].at(-1);
      const box = mark.getBoundingClientRect();
      const middle = box.top + box.height / 2;
      return letter !== undefined && middle > letter.top && middle < letter.bottom;
    };
    const marks = [...document.querySelectorAll<HTMLElement>(".dd-info-popover-trigger")].filter(
      (mark) => mark.checkVisibility()
    );
    const stranded = marks.flatMap((mark) => {
      const line = mark.closest<HTMLElement>(".dd-staff-confidence, .dd-metric-name, dt");
      if (!line) throw new Error("A help button stands in an unknown kind of line");
      const found: string[] = [];
      for (let width = Math.ceil(line.getBoundingClientRect().width); width >= 90; width -= 1) {
        line.style.maxWidth = `${width}px`;
        if (!onTheLineOfItsWord(mark)) found.push(`${mark.dataset["ddAction"]} at ${width} px`);
      }
      line.style.maxWidth = "";
      return found.slice(0, 1);
    });
    const actions = new Set(marks.map((mark) => String(mark.dataset["ddAction"])));
    return { actions: [...actions].sort((a, b) => a.localeCompare(b)), stranded };
  });

for (const width of [360, 320]) {
  test(`never leaves a "?" alone on a line at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openGame(page);
    await openOffer(page);
    expect(await strandedMarks(page)).toEqual({
      actions: ["forecast-help", "metric-help", "pewnosc-objasnienie"],
      stranded: [],
    });

    // The dotted leader to the stars stays a leader when the words beside it wrap.
    const leader = await page.locator(".dd-staff-confidence .dd-staff-leader").boundingBox();
    expect(leader?.width).toBeGreaterThanOrEqual(24);

    await openPlayerReport(page);
    expect((await strandedMarks(page)).stranded).toEqual([]);
  });
}

/** The report's rows that reach past its right edge. */
const outsideReport = (page: Page) =>
  page.locator(".dd-offer-card .dd-analyst-report").evaluate((report) => {
    const edge = report.getBoundingClientRect().right + 0.5;
    const parts = report.querySelectorAll(
      ".dd-analyst-report-header > span, .dd-metric-name, .dd-metric-result, .dd-metadata-label, .dd-metadata-value"
    );
    return [...parts]
      .filter((part) => part.getBoundingClientRect().right > edge)
      .map((part) => part.textContent);
  });

test("keeps the analyst report inside narrow screens", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openGame(page);
  await openOffer(page);
  // The longest of the metric names, whichever this card deals.
  const name = page.locator(".dd-offer-card .dd-metric-label-text").first();
  await name.evaluate((element) => {
    element.textContent = "Pass Completion Ratio Under High Pressure";
  });
  const shape = () =>
    name.evaluate((element) => ({
      oneLine:
        element.getBoundingClientRect().height <
        1.5 * Number.parseFloat(getComputedStyle(element.parentElement ?? element).lineHeight),
      complete:
        element.scrollWidth <= element.clientWidth &&
        element.scrollHeight <= element.clientHeight + 1,
    }));

  // An inline box has no client size, so it counts as complete once it wraps.
  expect(await shape()).toEqual({ oneLine: true, complete: false });
  // text-overflow would look the same here but leave a space before some ellipses.
  await expect(name).toHaveCSS("-webkit-line-clamp", "1");
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await shape()).toEqual({ oneLine: false, complete: true });
  expect(await outsideReport(page)).toEqual([]);
});

/** The baseline of the first line of an element, in CSS pixels. */
const baselineOf = (line: Locator) =>
  line.evaluate((element) => {
    const probe = document.createElement("span");
    probe.style.cssText = "display:inline-block;width:0;height:0";
    element.prepend(probe);
    const { bottom } = probe.getBoundingClientRect();
    probe.remove();
    return bottom;
  });

test("lines up the two columns at the top of the offer card", async ({ page }) => {
  await openGame(page);
  await openOffer(page);
  // The name is set smaller on the narrowest phones.
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const [name, rating, club, age] = await Promise.all(
      [".dd-offer-name", ".dd-offer-rating > strong", ".dd-offer-club", ".dd-offer-age"].map(
        (line) => baselineOf(page.locator(line))
      )
    );
    expect(Math.abs((rating ?? 0) - (name ?? 0)), `rating and name at ${width}`).toBeLessThan(0.5);
    expect(Math.abs((age ?? 0) - (club ?? 0)), `age and club at ${width}`).toBeLessThan(1);
  }
});

/** Whether a symbol is on the screen, and where one is printed without the game's symbols font. */
const symbolsOnScreen = (page: Page) =>
  page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const outside: string[] = [];
    let seen = false;
    while (walker.nextNode()) {
      const host = walker.currentNode.parentElement;
      const symbol = /[↕≈▲▼▴▾★☆✓✕]/u.exec(walker.currentNode.textContent ?? "")?.[0];
      if (!host || !symbol || host.getClientRects().length === 0) continue;
      seen = true;
      if (!getComputedStyle(host).fontFamily.includes("Deadline Symbols")) {
        outside.push(`${symbol} in ${host.className || host.tagName}`);
      }
    }
    return { seen, outside };
  });

const DRAWN_HERE = { seen: true, outside: [] };

test("prints every symbol in a font stack that ends in the game's own drawing", async ({
  page,
}) => {
  await openGame(page);
  await expect.poll(() => symbolsOnScreen(page)).toEqual(DRAWN_HERE);
  await openOffer(page);
  // A stack that names the font says nothing about the file having arrived.
  const loaded = await page.evaluate(() =>
    [...document.fonts].some(
      (face) => face.family.includes("Deadline Symbols") && face.status === "loaded"
    )
  );
  expect(loaded).toBe(true);
  await expect.poll(() => symbolsOnScreen(page)).toEqual(DRAWN_HERE);
  await page.locator(".dd-offer-squad-trigger").click();
  await page.locator("button.dd-player-tile").first().click();
  await page.locator(".dd-player-trigger").first().click();
  await expect.poll(() => symbolsOnScreen(page)).toEqual(DRAWN_HERE);
  await act(page, "kadra-zamknij").click();
  await act(page, "bierz").click();
  await expect(page.locator(".dd-notification")).toBeVisible();
  await expect.poll(() => symbolsOnScreen(page)).toEqual(DRAWN_HERE);
});

/** Every mark and age text on the screen that is not the faded grey, and how many were looked at. */
const notFaded = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--text-faint)";
    document.querySelector(".dd-root")?.append(probe);
    const faded = getComputedStyle(probe).color;
    probe.remove();
    const shown = [
      ...document.querySelectorAll(
        ".dd-age-trend, .dd-player-age, .dd-player-row-age, .dd-offer-age, .dd-offer-age strong, " +
          ".dd-season-change-marker, .dd-formation-note .dd-mark"
      ),
    ].filter((element) => element.getClientRects().length > 0);
    return {
      seen: shown.length > 0,
      other: shown
        .filter((element) => getComputedStyle(element).color !== faded)
        .map((element) => `${element.className || element.tagName}: ${element.textContent}`),
    };
  });

const ALL_FADED = { seen: true, other: [] };

test("prints every age, age mark and change mark in one faded grey", async ({ page }) => {
  await openGame(page);
  await act(page, "losuj").click();
  await page.locator('[data-timer-choice="off"]').click();
  await act(page, "dalej").click();
  await page.locator('[data-dd-action="klub:lech-poznan"]').click();
  await act(page, "zacznij-kariere").click();
  // The squad tiles and the legend under them, which marks each of its signs.
  await expect(page.locator(".dd-formation-note .dd-mark")).toHaveText(["▲", "≈", "▼", "↕"]);
  expect(await notFaded(page)).toEqual(ALL_FADED);
  await act(page, "oferty").click();
  expect(await notFaded(page)).toEqual(ALL_FADED);
  await page.locator(".dd-offer-squad-trigger").click();
  await page.locator("button.dd-player-tile").first().click();
  await expect(page.locator(".dd-player-row-age").first()).toBeVisible();
  expect(await notFaded(page)).toEqual(ALL_FADED);
});

/**
 * The stroke width of each sample, as a share of its type size: at every inked pixel the shortest way
 * across the ink in four directions, and of those the middle one.
 */
const strokesOf = (page: Page, samples: readonly (readonly [string, number])[]) =>
  page.evaluate(async (wanted) => {
    const [side, size] = [600, 400];
    const widths: number[] = [];
    for (const [glyph, weight] of wanted) {
      const font = `${weight} ${size}px "Figtree", "Deadline Symbols"`;
      await document.fonts.load(font, glyph);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = side;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Cannot draw a glyph");
      context.font = font;
      context.fillText(glyph, 80, 450);
      const alpha = context.getImageData(0, 0, side, side).data;
      const inked = (x: number, y: number) =>
        x >= 0 && y >= 0 && x < side && y < side && (alpha[(y * side + x) * 4 + 3] ?? 0) > 127;
      const run = (x: number, y: number, dx: number, dy: number) => {
        let length = 1;
        for (const sign of [1, -1]) {
          for (let step = 1; inked(x + sign * step * dx, y + sign * step * dy); step++) length++;
        }
        return length * Math.hypot(dx, dy);
      };
      const across: number[] = [];
      for (let y = 0; y < side; y += 2) {
        for (let x = 0; x < side; x += 2) {
          if (!inked(x, y)) continue;
          across.push(
            Math.min(run(x, y, 1, 0), run(x, y, 0, 1), run(x, y, 1, 1), run(x, y, 1, -1))
          );
        }
      }
      across.sort((a, b) => a - b);
      widths.push((across[Math.floor(across.length / 2)] ?? 0) / size);
    }
    return widths;
  }, samples);

test("draws ≈ and ✓ as thick as what they stand with", async ({ page }) => {
  await openGame(page);
  // "≈" is set at 5/6 of the age's type size, and a squad tile sets the age at weight 600: its
  // strokes are as thick as that weight's minus sign, the thinnest line of the text beside it.
  const [wave = 0, minus = 0, tick = 0, cross = 0] = await strokesOf(page, [
    ["≈", 700],
    ["−", 600],
    ["✓", 700],
    ["✕", 700],
  ]);
  expect(Math.abs((wave * 5) / 6 / minus - 1), `≈ ${wave} against ${minus}`).toBeLessThan(0.06);
  expect(Math.abs(tick / cross - 1), `✓ ${tick} against ✕ ${cross}`).toBeLessThan(0.12);
});

type Ink = { left: number; right: number; bottom: number; width: number; height: number };

/**
 * The inked columns of an element, one box per glyph from the left, in CSS
 * pixels. `analyst` is a blank page of the same context, which may read the
 * picture; the game's own page may not under its content security policy.
 */
const inkOf = async (analyst: Page, element: Locator): Promise<Ink[]> => {
  const picture = (await element.screenshot()).toString("base64");
  return analyst.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Cannot read a picture");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    const runs: { from: number; to: number; top: number; bottom: number }[] = [];
    let run: (typeof runs)[number] | undefined;
    for (let x = 0; x < image.width; x++) {
      const inked: number[] = [];
      for (let y = 0; y < image.height; y++) {
        const at = (y * image.width + x) * 4;
        const [red = 255, green = 255, blue = 255] = pixels.subarray(at, at + 3);
        const darkness = 765 - red - green - blue;
        if (darkness > 90) inked.push(y);
      }
      if (inked.length === 0) {
        run = undefined;
        continue;
      }
      if (!run) runs.push((run = { from: x, to: x, top: image.height, bottom: 0 }));
      run.to = x;
      run.top = Math.min(run.top, ...inked);
      run.bottom = Math.max(run.bottom, ...inked);
    }
    const css = (devicePixels: number) => devicePixels / window.devicePixelRatio;
    return runs.map(({ from, to, top, bottom }) => ({
      left: css(from),
      right: css(to + 1),
      bottom: css(bottom + 1),
      width: css(to + 1 - from),
      height: css(bottom + 1 - top),
    }));
  }, picture);
};

/** Writes another change beside a rating: the same markup the game renders. */
const showChange = (rating: Locator, marker: string, value: string) =>
  rating.evaluate(
    (element, change) => {
      const badge = element.querySelector(".dd-season-change");
      const number = badge?.querySelector(".dd-season-change-value");
      if (!badge || !number) throw new Error("A rating shows its season change");
      badge.querySelector(".dd-season-change-marker")?.remove();
      number.textContent = change.value;
      if (change.marker) {
        const sign = document.createElement("span");
        sign.className = "dd-season-change-marker";
        sign.textContent = change.marker;
        badge.prepend(sign);
      }
    },
    { marker, value }
  );

/** The sign of a change, the glyph after it, and the space on both sides of the sign. */
const signOf = async (analyst: Page, rating: Locator) => {
  const [number, sign, next] = (await inkOf(analyst, rating)).slice(-3);
  if (!number || !sign || !next) throw new Error("A rating shows its number, a sign and a glyph");
  return { sign, next, before: sign.left - number.right, after: next.left - sign.right };
};

/** Where the ink of an element starts and ends on the page. */
const inkEdges = async (analyst: Page, element: Locator) => {
  const [box, ink] = [await element.boundingBox(), await inkOf(analyst, element)];
  const [first, last] = [ink.at(0), ink.at(-1)];
  if (!box || !first || !last) throw new Error("A part of a rating is on the screen");
  // The picture of an element starts on a whole CSS pixel.
  return { left: Math.floor(box.x) + first.left, right: Math.floor(box.x) + last.right };
};

/** How far two measurements of one thing may differ, in CSS pixels. */
const SAME_PX = 0.35;
const near = (actual: number, wanted: number, what: string) =>
  expect(Math.abs(actual - wanted), `${what}: ${actual} against ${wanted}`).toBeLessThanOrEqual(
    SAME_PX
  );

test.describe("the marks of a squad tile's rating", () => {
  // Read off the ink, so with many device pixels to a CSS one.
  test.use({ deviceScaleFactor: 8, viewport: { width: 414, height: 896 } });

  test.beforeEach(async ({ page }) => {
    await openGame(page);
    await openOffer(page);
    await page.locator(".dd-offer-squad-trigger").click();
    await expect(page.locator("button.dd-player-tile").first()).toBeVisible();
    // Headless Chromium on Linux rounds glyphs of one text run to whole pixels, which phones do not:
    // lay the tiles out by the fonts' own widths. On each tile, as a button does not inherit it, and
    // from script, as the content security policy bans added styles.
    await page.locator("button.dd-player-tile").evaluateAll((tiles) => {
      for (const tile of tiles) {
        if (tile instanceof HTMLElement) tile.style.textRendering = "geometricPrecision";
      }
    });
  });

  test("draws the arrow as the digits are and spaces it like a plus", async ({ page, context }) => {
    const analyst = await context.newPage();
    // The offer's own tile has coloured bars at its edges, which are ink too.
    const tile = page
      .locator("button.dd-player-tile:not(.is-highlighted)")
      .filter({ has: page.locator(".dd-player-rating.is-reserve") })
      .first();
    const gaps: number[] = [];
    for (const row of [".dd-player-rating:not(.is-reserve)", ".dd-player-rating.is-reserve"]) {
      const rating = tile.locator(row).first();
      await showChange(rating, "", "+3");
      const plus = await signOf(analyst, rating);
      gaps.push(plus.before);
      // Season 1 has no change to show yet; the "0" of later seasons is written in.
      for (const value of ["?", "0"]) {
        await showChange(rating, "↕", value);
        const arrow = await signOf(analyst, rating);
        near(arrow.sign.height, arrow.next.height, `${row} ↕${value} height`);
        near(arrow.sign.bottom, arrow.next.bottom, `${row} ↕${value} baseline`);
        // Two narrow carets, one above the other.
        expect(arrow.sign.width / arrow.sign.height).toBeLessThan(0.5);
        near(arrow.before, plus.before, `${row} ↕${value} gap after the number`);
        near(arrow.after, plus.after, `${row} ↕${value} gap after the sign`);
      }
      // The number stands between the age and the change, about as far from one as from the other.
      const age = await inkEdges(analyst, rating.locator(".dd-player-age"));
      const number = await inkEdges(analyst, rating.locator("strong"));
      const { before } = await signOf(analyst, rating);
      near(before, number.left - age.right, `${row} change side against age side`);
    }
    // The bottom row is set smaller, and the space beside its number with it.
    const [top = 0, reserve = 0] = gaps;
    expect(reserve / top).toBeGreaterThan(0.5);
    expect(reserve / top).toBeLessThan(0.85);
  });

  test("draws the peak-age mark as large beside its age on every screen", async ({
    page,
    context,
  }) => {
    const analyst = await context.newPage();
    /** The height of each "≈" against the age digit after it. */
    const ratiosOf = async (lines: Locator) => {
      const count = await lines.filter({ hasText: "≈" }).count();
      expect(count).toBeGreaterThan(0);
      const ratios: number[] = [];
      for (let index = 0; index < count; index++) {
        const line = lines.filter({ hasText: "≈" }).nth(index);
        await line.evaluate((element) => {
          if (element instanceof HTMLElement) element.style.textRendering = "geometricPrecision";
        });
        const [mark, digit] = await inkOf(analyst, line);
        if (!mark || !digit) throw new Error("A line shows its mark and the age");
        ratios.push(mark.height / digit.height);
      }
      return ratios;
    };

    const tiles = "button.dd-player-tile:not(.is-highlighted) .dd-player-rating";
    const top = await ratiosOf(page.locator(`${tiles}:not(.is-reserve)`));
    const reserve = await ratiosOf(page.locator(`${tiles}.is-reserve`));
    await page.locator("button.dd-player-tile").first().click();
    const report = await ratiosOf(page.locator(".dd-player-row-age"));
    await act(page, "kadra-zamknij").click();
    const card = await ratiosOf(page.locator(".dd-offer-age"));

    const [wanted = 0] = top;
    for (const [where, ratios] of Object.entries({ top, reserve, report, card })) {
      for (const ratio of ratios) {
        expect(Math.abs(ratio - wanted), `${where}: ${ratio} against ${wanted}`).toBeLessThan(0.04);
      }
    }
  });

  test("sizes the age carets to the age digits", async ({ page, context }) => {
    const analyst = await context.newPage();
    const ratings = page
      .locator("button.dd-player-tile:not(.is-highlighted) .dd-player-rating")
      .filter({ hasText: /[▲▼]/u });
    const count = await ratings.count();
    expect(count).toBeGreaterThan(0);
    for (let index = 0; index < count; index++) {
      const [caret, digit] = await inkOf(analyst, ratings.nth(index));
      if (!caret || !digit) throw new Error("A rating shows its caret and the age");
      expect(caret.height / digit.height).toBeGreaterThan(0.58);
      expect(caret.height / digit.height).toBeLessThan(0.7);
      expect(caret.width / caret.height).toBeGreaterThan(0.75);
      expect(caret.width / caret.height).toBeLessThan(0.95);
      // About 1.3 px. The age's first digit brings side space of its own: a "1" has up to about
      // 0.8 px more of it than the others.
      expect(digit.left - caret.right).toBeGreaterThan(0.9);
      expect(digit.left - caret.right).toBeLessThan(2.25);
    }
  });
});

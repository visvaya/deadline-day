import { expect, test, type Page } from "@playwright/test";

import { act, openGame, openOffer } from "./open-offer";

/**
 * Every text on the offer card reaches WCAG AA against what is painted behind
 * it: 4.5:1, or 3:1 for large text. Measured from computed colours, because axe
 * gives up on most of this card (see a11y.spec.ts).
 */

/** Left below the floor on purpose (docs/decisions/design-system.md). */
const EXEMPT = [
  // Ages and the marks beside them, the change marks: one faded grey and the
  // pale trend colours.
  ".dd-offer-age",
  ".dd-player-age",
  ".dd-age-trend",
  ".dd-season-change",
  // Decoration that repeats the words beside it: the stars of the staff report
  // and the number printed on the shirt.
  ".dd-star",
  ".dd-kn",
];

const measure = (page: Page) =>
  page.locator(".dd-offer-card").evaluate((card, exempt) => {
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("No canvas to resolve colours with");
    /** The sRGB pixel left by painting the colours over one another. */
    const paint = (colours: string[]) => {
      for (const colour of ["#fff", ...colours]) {
        context.fillStyle = colour;
        context.fillRect(0, 0, 1, 1);
      }
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const luminance = (pixel: number[]) => {
      const [r = 0, g = 0, b = 0] = pixel.map((value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const failures: string[] = [];
    let measured = 0;
    const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      const text = node.textContent?.trim();
      if (!element || !text || element.getClientRects().length === 0) continue;
      if (element.closest(exempt)) continue;
      const backgrounds: string[] = [];
      for (let box: Element | null = element; box; box = box.parentElement) {
        backgrounds.unshift(getComputedStyle(box).backgroundColor);
      }
      const style = getComputedStyle(element);
      const behind = luminance(paint(backgrounds));
      const ink = luminance(paint([...backgrounds, style.color]));
      const ratio = (Math.max(ink, behind) + 0.05) / (Math.min(ink, behind) + 0.05);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      measured += 1;
      if (ratio < (large ? 3 : 4.5)) {
        const name = element.className || element.parentElement?.className;
        failures.push(`${String(name)} "${text}" ${ratio.toFixed(2)}`);
      }
    }
    return { failures, measured };
  }, EXEMPT.join(", "));

const cardKind = (page: Page) =>
  page.locator(".dd-offer-card").evaluate((card) => {
    const kind = card.querySelector(".dd-offer-kind")?.textContent?.split("·")[0]?.trim();
    const lastMinute = card.querySelector(".dd-st")?.textContent?.includes("ostatniej chwili");
    return lastMinute ? "Ostatnia chwila" : (kind ?? "?");
  });

const KINDS = ["Kupno", "Ostatnia chwila", "Przedłużenie", "Sprzedaż", "Wolny agent"];

test("every offer card keeps its text readable", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openGame(page);
  await openOffer(page);

  const seen = new Set<string>();
  const failures = new Set<string>();
  // The career of this seed, passing on every offer, until each kind of card
  // has been on screen.
  for (let step = 0; step < 300 && seen.size < KINDS.length; step += 1) {
    if (await page.locator(".dd-offer-card").count()) {
      seen.add(await cardKind(page));
      const card = await measure(page);
      expect(card.measured).toBeGreaterThan(20);
      for (const failure of card.failures) failures.add(failure);
    }
    const next = act(page, "oferty").or(act(page, "pas")).or(act(page, "dalej"));
    await next.first().click();
  }

  expect([...seen].sort()).toEqual(KINDS);
  expect([...failures]).toEqual([]);
});

/** The greys the owner keeps: they must not follow the darkened text. */
test("ages and change marks on an offer card stay faded", async ({ page }) => {
  await openGame(page);
  await openOffer(page);

  const colours = await page.locator(".dd-offer-card").evaluate((card) => {
    const faint = document.createElement("span");
    faint.style.color = "var(--text-faint)";
    card.append(faint);
    const expected = getComputedStyle(faint).color;
    faint.remove();
    const kept = card.querySelectorAll(
      ".dd-offer-age, .dd-player-age, .dd-age-trend, .dd-season-change.is-neutral"
    );
    return {
      expected,
      actual: [...kept].map((element) => getComputedStyle(element).color),
      changeMarks: card.querySelectorAll(".dd-season-change.is-neutral").length,
    };
  });

  expect(colours.actual.length).toBeGreaterThan(3);
  expect(colours.changeMarks).toBeGreaterThan(0);
  expect(new Set(colours.actual)).toEqual(new Set([colours.expected]));
});

test("the running clock on an offer card keeps its text readable", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openGame(page);
  await openOffer(page, "on");

  await expect(page.locator(".dd-offer-clock")).toBeVisible();
  expect((await measure(page)).failures).toEqual([]);

  // A declined renewal leaves a rating drawn without its tone for the rest of
  // the season; the walk above may not meet one. A substitute's row, because the
  // starter's is large text, which passes at 3:1.
  await page
    .locator(".dd-offer-position-tiles .dd-player-rating.is-reserve")
    .first()
    .evaluate((rating) => {
      rating.classList.remove("is-negative", "is-warning", "is-positive");
      rating.classList.add("is-expiring");
    });
  expect((await measure(page)).failures).toEqual([]);
});

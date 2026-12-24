import { expect, test, type Page } from "@playwright/test";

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
  await page.addInitScript(() => {
    crypto.getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint32Array) array.fill(11);
      return array;
    };
  });
  await page.goto("/");
  const act = (action: string) => page.locator(`[data-dd-action="${action}"]:not([disabled])`);
  await act("losuj").click();
  await page.locator('[data-timer-choice="off"]').click();
  await act("dalej").click();
  await page.locator('[data-dd-action="klub:lech-poznan"]').click();
  await act("zacznij-kariere").click();
  await act("oferty").click();
  await expect(page.locator(".dd-offer-card")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  const offer = await misaligned(page);
  expect(offer).toEqual({
    kinds: ["dd-club-mark", "dd-cup-i", "dd-info-popover-trigger"],
    off: [],
  });

  // The squad drawer's reports have their own "?" marks, in other type sizes.
  await page.locator(".dd-offer-squad-trigger").click();
  await page.locator("button.dd-player-tile").first().click();
  await page.locator(".dd-player-trigger").first().click();
  await expect(page.locator(".dd-player-report:not([hidden])")).toHaveCount(1);
  expect((await misaligned(page)).off).toEqual([]);
});

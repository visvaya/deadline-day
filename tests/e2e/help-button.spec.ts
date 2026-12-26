import { expect, test, type Locator, type Page } from "@playwright/test";

import { openGame, openOffer, openPlayerReport } from "./open-offer";

test.use({ hasTouch: true, viewport: { width: 360, height: 800 } });

/** A finger that lands beside the 13 px mark, not on it. */
const MISS_PX = 10;

const tapNear = async (page: Page, mark: Locator, dx: number, dy: number) => {
  // Centred, so that neither the club bar nor the action bar covers the mark.
  await mark.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const box = await mark.boundingBox();
  if (!box) throw new Error("The help button is not measurable");
  await page.touchscreen.tap(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy);
};

const panelOf = (mark: Locator) => mark.locator("..").locator(".dd-info-popover-panel");

/** One tap opens the explanation, the next one closes it. */
const expectOneTapEach = async (page: Page, mark: Locator) => {
  for (const [dx, dy] of [
    [0, 0],
    [MISS_PX, 0],
    [0, MISS_PX],
  ] as const) {
    await tapNear(page, mark, dx, dy);
    await expect(panelOf(mark), `one tap at ${dx},${dy}`).toHaveAttribute("data-open", "true");
    await tapNear(page, mark, dx, dy);
    await expect(panelOf(mark), `the next tap at ${dx},${dy}`).toHaveAttribute(
      "data-open",
      "false"
    );
  }
};

for (const focusOnTap of [true, false]) {
  test.describe(`a browser that ${focusOnTap ? "focuses" : "does not focus"} a tapped button`, () => {
    test.beforeEach(async ({ page }) => {
      if (focusOnTap) return;
      // Safari's behaviour, which the WebKit build used here does not have.
      await page.addInitScript(() => {
        document.addEventListener(
          "mousedown",
          (event) => {
            if ((event.target as Element).closest("button")) event.preventDefault();
          },
          true
        );
      });
    });

    test("opens a help panel with one tap, also just beside the mark", async ({ page }) => {
      await page.clock.install();
      await openGame(page);
      await openOffer(page, "on");

      const forecast = page.locator('[data-dd-action="forecast-help"]');
      for (const mark of [
        forecast,
        page.locator('.dd-offer-card [data-dd-action="metric-help"]').first(),
        page.locator('.dd-offer-card [data-dd-action="pewnosc-objasnienie"]'),
      ]) {
        await expectOneTapEach(page, mark);
      }

      // The running clock redraws the card every second.
      await tapNear(page, forecast, 0, 0);
      await page.clock.runFor(3000);
      await expect(panelOf(forecast)).toHaveAttribute("data-open", "true");
      await page.touchscreen.tap(5, 300);
      await expect(panelOf(forecast)).toHaveAttribute("data-open", "false");

      await openPlayerReport(page);
      await expectOneTapEach(
        page,
        page.locator(".dd-player-report:not([hidden]) .dd-info-popover-trigger").first()
      );
    });
  });
}

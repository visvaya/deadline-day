import { expect, type Page } from "@playwright/test";

export const act = (page: Page, action: string) =>
  page.locator(`[data-dd-action="${action}"]:not([disabled])`);

/** The start screen of a career that always deals the same offers. */
export const openGame = async (page: Page) => {
  await page.addInitScript(() => {
    crypto.getRandomValues = <T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint32Array) array.fill(11);
      return array;
    };
  });
  await page.goto("/");
};

/** From the start screen to the first offer card, by default without the clock. */
export const openOffer = async (page: Page, timer: "on" | "off" = "off") => {
  await act(page, "losuj").click();
  await page.locator(`[data-timer-choice="${timer}"]`).click();
  await act(page, "dalej").click();
  await page.locator('[data-dd-action="klub:lech-poznan"]').click();
  await act(page, "zacznij-kariere").click();
  await act(page, "oferty").click();
  await expect(page.locator(".dd-offer-card")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
};

/** From the offer card to the first player report in the squad drawer. */
export const openPlayerReport = async (page: Page) => {
  await page.locator(".dd-offer-squad-trigger").click();
  await page.locator("button.dd-player-tile").first().click();
  await page.locator(".dd-player-trigger").first().click();
  await expect(page.locator(".dd-player-report:not([hidden])")).toHaveCount(1);
};

// Takes the README's picture of the game: the first offer card of a career with a fixed seed, on a
// 360 px phone. The seed and the clicks are fixed, so a re-run gives the same image. Chromium only;
// the font is the game's own, served by the build.
//
// Usage: pnpm screenshot:readme (builds first). Needs `pnpm exec playwright install chromium`.
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";
import { preview } from "vite";

const OUTPUT_FILE = fileURLToPath(new URL("../docs/screenshots/offer-card.png", import.meta.url));
const VIEWPORT_PX = { width: 360, height: 780 };
const DEVICE_SCALE_FACTOR = 2;
const SEED = 11;
const CLUB_ID = "lech-poznan";

const server = await preview({ preview: { port: 4174 } });
const browser = await chromium.launch();
try {
  const baseURL = server.resolvedUrls?.local[0];
  if (!baseURL) throw new Error("the preview server reports no local address");
  const page = await browser.newPage({
    baseURL,
    viewport: VIEWPORT_PX,
    deviceScaleFactor: DEVICE_SCALE_FACTOR,
    locale: "pl-PL",
    colorScheme: "light",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    // Phone emulation: no scrollbar gutter beside the page.
    isMobile: true,
    hasTouch: true,
  });
  // A stub that failed would leave the seed random without a word.
  page.on("pageerror", (error) => {
    throw error;
  });
  // Every seed the game draws, the random manager's included, is this one. Source text, not a
  // function: tsx adds a helper to a function that the page does not have.
  await page.addInitScript(`crypto.getRandomValues = (array) => array.fill(${SEED});`);
  await page.goto("/");
  const act = (action: string) => page.locator(`[data-dd-action="${action}"]`).click();
  await act("losuj");
  // No countdown, which would differ between runs.
  await page.locator('[data-timer-choice="off"]').click();
  await act("dalej");
  await act(`klub:${CLUB_ID}`);
  await act("zacznij-kariere");
  await act("oferty");
  await page.locator('[data-dd-screen="okno"]').waitFor();
  await page.screenshot({ path: OUTPUT_FILE, animations: "disabled" });
} finally {
  await browser.close();
  await server.close();
}

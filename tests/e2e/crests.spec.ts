import { expect, test } from "@playwright/test";

import { CLUB_VISUALS, crestThumbnailPath } from "../../src/data/club-visuals";
import { CLUBS } from "../../src/data/clubs";

// Screens this dense draw the club list from thumbnails (src/data/club-visuals.ts).
test.use({ deviceScaleFactor: 1.25 });
// No worker: a crest that is drawn without a network can only have been fetched by the page itself.
test.use({ serviceWorkers: "block" });

test("a crest is already there when its screen appears", async ({ page, context }) => {
  const fetched = new Set<string>();
  page.on("requestfinished", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/crests/")) fetched.add(pathname);
  });

  await page.goto("/");
  await expect.poll(() => fetched.size).toBe(Object.keys(CLUB_VISUALS).length + CLUBS.length);
  expect(fetched).toContain(crestThumbnailPath("rakow-czestochowa", 25));

  // Drops images nothing holds, as the browser does by itself later in a game.
  await page.requestGC();
  await context.setOffline(true);
  await page.locator('[data-dd-action="losuj"]').click();
  await page.locator('[data-dd-action="dalej"]').click();
  const crests = page.locator(".dd-club-badge img");
  await expect(crests.first()).toBeVisible();
  await expect
    .poll(() =>
      crests.evaluateAll((images) =>
        images.every((img) => img instanceof HTMLImageElement && img.naturalWidth > 0)
      )
    )
    .toBe(true);
  // Chromium prefers a denser copy it already holds, so the list must not offer it the full crest.
  const drawn = await page
    .locator("label .dd-club-badge img")
    .evaluateAll((images) =>
      images.map((img) => (img instanceof HTMLImageElement ? new URL(img.currentSrc).pathname : ""))
    );
  expect(drawn).toHaveLength(CLUBS.length);
  expect(drawn.filter((path) => !path.endsWith("-25.png"))).toEqual([]);
});

// Fetches started before the first render hold that render back in WebKit.
test("crests are not asked for before the game is on screen", async ({ page }) => {
  await page.addInitScript(() => {
    const NativeImage = window.Image;
    window.Image = class extends NativeImage {
      constructor() {
        super();
        document.documentElement.dataset["crestsAfterScreen"] ??= String(
          document.querySelector(".dd-root") !== null
        );
      }
    };
  });

  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("data-crests-after-screen", "true");
});

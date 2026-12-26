import { expect, test } from "@playwright/test";

import { CLUB_VISUALS } from "../../src/data/club-visuals";

// No worker: a crest that is drawn without a network can only have been fetched by the page itself.
test.use({ serviceWorkers: "block" });

test("a crest is already there when its screen appears", async ({ page, context }) => {
  const fetched = new Set<string>();
  page.on("requestfinished", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/crests/")) fetched.add(pathname);
  });

  await page.goto("/");
  await expect.poll(() => fetched.size).toBe(Object.keys(CLUB_VISUALS).length);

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

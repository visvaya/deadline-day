import { execFileSync } from "node:child_process";
import { cp, readFile, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { CLUB_VISUALS } from "../../src/data/club-visuals";

/**
 * The installable, offline game: the service worker (scripts/service-worker-template.js) and the manifest.
 * The worker's life cycle across releases is checked without a browser in
 * tests/scripts/service-worker.test.ts; this file proves that a real browser installs it and starts the game
 * from it with no network.
 */

/** Resolves once this release is stored in full and its worker is active. */
const offlineReady = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

test("after one visit the game starts without a network, fonts included", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await offlineReady(page);

  await context.setOffline(true);
  await page.reload();

  await expect(page.locator(".dd-root[data-dd-screen]")).toBeVisible();
  const figtreeFaces = await page.evaluate(
    async () => (await document.fonts.load('400 16px "Figtree"', "Deadline Day ąę")).length
  );
  expect(figtreeFaces).toBeGreaterThan(0);
});

test.describe("on a screen whose club list draws the full crests", () => {
  test.use({ deviceScaleFactor: 2 });

  test("a crest fetched once is still drawn when the game starts without a network", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await offlineReady(page);
    // The first page is not controlled by the worker yet; reload online so the crest request passes through it.
    await page.reload();
    await page.locator('[data-dd-action="losuj"]').click();
    await page.locator('[data-dd-action="dalej"]').click();
    await expect(page.locator(".dd-root")).toHaveAttribute("data-dd-screen", "wybor");

    const crest = page.locator(".dd-club-badge img").first();
    await expect(crest).toBeVisible();
    await expect
      .poll(() => crest.evaluate((img) => (img instanceof HTMLImageElement ? img.naturalWidth : 0)))
      .toBeGreaterThan(0);
    // The runtime cache holds only the full crests; the small ones are part of the install.
    expect(
      await crest.evaluate((img) => (img instanceof HTMLImageElement ? img.currentSrc : ""))
    ).not.toContain("/crests/list/");

    await context.setOffline(true);
    await page.reload();

    await expect(page.locator(".dd-root")).toHaveAttribute("data-dd-screen", "wybor");
    const offlineCrest = page.locator(".dd-club-badge img").first();
    await expect(offlineCrest).toBeVisible();
    await expect
      .poll(() =>
        offlineCrest.evaluate((img) => (img instanceof HTMLImageElement ? img.naturalWidth : 0))
      )
      .toBeGreaterThan(0);
  });
});

test("the second visit stores every crest, the ones no screen has shown yet included", async ({
  page,
}) => {
  await page.goto("/");
  await offlineReady(page);
  await page.reload();

  await expect
    .poll(() =>
      page.evaluate(async () => {
        const names = await caches.keys();
        const name = names.find((entry) => entry.endsWith("-crests"));
        return name === undefined ? 0 : (await (await caches.open(name)).keys()).length;
      })
    )
    .toBe(Object.keys(CLUB_VISUALS).length);
});

test("the change history opens without a network, from the file the worker keeps", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await offlineReady(page);
  await context.setOffline(true);

  const requested: string[] = [];
  page.on("request", (request) => {
    if (/\/assets\/changelog-[^/]+\.json$/.test(request.url())) requested.push(request.url());
  });
  await page.reload();
  const rows = page.locator(".dd-changelog > li");
  await expect(rows).toHaveCount(1);
  expect(requested).toEqual([]);

  await page.locator('[data-dd-action="historia-zmian"]').click();
  await expect.poll(() => rows.count()).toBeGreaterThan(1);
  expect(requested).toHaveLength(1);
});

// The control for the test above: the same steps with the worker blocked must find no game.
test.describe("without the service worker", () => {
  test.use({ serviceWorkers: "block" });

  test("the game does not start without a network", async ({ page, context }) => {
    await page.goto("/");
    await expect(page.locator(".dd-root[data-dd-screen]")).toBeVisible();
    await context.setOffline(true);
    await expect(page.reload()).rejects.toThrow();
  });
});

test("a page whose script cannot be fetched says so and offers a reload", async ({ page }) => {
  await page.route("**/assets/index-*.js", (route) => route.abort());
  await page.goto("/");
  const note = page.locator(".dd-boot-note");
  await expect(note).toBeVisible();
  await expect(note.getByRole("link")).toHaveAttribute("href", "/");
});

test("a normal start replaces the loading note with the game", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".dd-root[data-dd-screen]")).toBeVisible();
  await expect(page.locator(".dd-boot-note")).toHaveCount(0);
});

test("a check for an update without a network says so, not that the game is up to date", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await offlineReady(page);
  await page.reload();

  await context.setOffline(true);
  await page.locator('[data-dd-action="sprawdz-aktualizacje"]').click();
  await expect(page.getByText("Brak połączenia: nie można sprawdzić.")).toBeVisible();
  await expect(page.getByText("Masz najnowszą wersję.")).toHaveCount(0);
});

test("the game is installable", async ({ page, browserName }) => {
  test.skip(
    browserName !== "chromium",
    "only Chromium reports what keeps a page from being installed"
  );
  await page.goto("/");
  await offlineReady(page);

  const session = await page.context().newCDPSession(page);
  const { installabilityErrors } = await session.send("Page.getInstallabilityErrors");
  // Every context of the tests is a private one, which no browser installs from (Edge reports it, Chromium does
  // not), so that one reason is left out.
  expect(installabilityErrors.filter((error) => error.errorId !== "in-incognito")).toEqual([]);
});

const NEXT_RELEASE_MARK = '<meta name="e2e-release" content="next" />';
const nextReleaseMark = (page: Page) => page.locator('meta[name="e2e-release"]');

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain",
};

/**
 * A copy of the built game on a server of its own, so a test can put a new release on it without touching
 * the server the other tests share. No caching headers: the browser asks for the worker every time anyway.
 */
const serveCopyOfBuild = async () => {
  // The test's own output directory, which Playwright empties before the next run.
  const root = test.info().outputPath("release");
  await cp("dist", root, { recursive: true });
  const server: Server = createServer((request, response) => {
    const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
    const file = path.join(root, path.normalize(pathname === "/" ? "/index.html" : pathname));
    readFile(file).then(
      (body) => {
        const type = CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream";
        response.writeHead(200, { "Content-Type": type });
        response.end(body);
      },
      () => {
        response.writeHead(404);
        response.end();
      }
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://localhost:${port}/`,
    /** The next release: a start page that says so, and the worker the build makes for it. */
    release: async () => {
      const startPage = path.join(root, "index.html");
      const html = await readFile(startPage, "utf8");
      await writeFile(startPage, html.replace("</head>", `${NEXT_RELEASE_MARK}</head>`));
      execFileSync(process.execPath, ["scripts/write-service-worker.mjs", root]);
    },
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
};

test("a release found on demand installs from the start screen and the page reloads under it", async ({
  page,
  context,
}) => {
  const host = await serveCopyOfBuild();
  try {
    await page.goto(host.url);
    await offlineReady(page);
    // A page of the release, as on every start after the first: the page of the first visit is not one,
    // and with no page of its own the running release lets a new one take over at once instead of waiting.
    await page.reload();
    expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
    const check = page.locator('[data-dd-action="sprawdz-aktualizacje"]');
    await check.click();
    await expect(page.getByText("Masz najnowszą wersję.")).toBeVisible();

    await host.release();
    // The browser looks for a new worker on its own too and may find this one first; the button then
    // already offers the install. Clicked in one step in the page, so the click cannot land on a button
    // that changed meaning in between.
    await page.evaluate(() =>
      document.querySelector<HTMLButtonElement>('[data-dd-action="sprawdz-aktualizacje"]')?.click()
    );
    const install = page.locator('[data-dd-action="zainstaluj-aktualizacje"]');
    await expect(install).toBeVisible();
    await expect(nextReleaseMark(page)).toHaveCount(0);

    // With no network the page after the reload can only come from the new release's own cache.
    // What the player has saved lives in localStorage, which the worker never touches.
    await page.evaluate(() => localStorage.setItem("dd-e2e-kept", "yes"));
    await context.setOffline(true);
    await install.click();
    await expect(nextReleaseMark(page)).toHaveCount(1);
    expect(await page.evaluate(() => localStorage.getItem("dd-e2e-kept"))).toBe("yes");
    await expect(check).toBeVisible();
    const waitingAfter = await page.evaluate(
      async () => (await navigator.serviceWorker.getRegistration())?.waiting ?? null
    );
    expect(waitingAfter).toBeNull();
  } finally {
    await host.close();
  }
});

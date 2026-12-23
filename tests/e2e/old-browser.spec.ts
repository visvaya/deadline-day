import { expect, test, type Page } from "@playwright/test";

const NOTICE_TEXT =
  "Ta przeglądarka jest za stara, żeby uruchomić grę. Zaktualizuj ją albo otwórz grę w innej przeglądarce.";

const SIZES = [
  { name: "phone", viewport: { width: 360, height: 740 } },
  { name: "desktop", viewport: { width: 1280, height: 800 } },
];

// Safari before 16.4: a regular expression with a lookbehind does not parse.
const removeLookbehind = (page: Page) =>
  page.addInitScript(() => {
    window.RegExp = new Proxy(RegExp, {
      construct(target, args: [string | RegExp, string?]) {
        if (String(args[0]).includes("(?<=")) throw new SyntaxError("invalid group specifier name");
        return new target(args[0], args[1]);
      },
    });
  });

const expectNoticeInsteadOfGame = async (page: Page) => {
  const notice = page.getByRole("status");
  await expect(notice).toBeVisible();
  await expect(notice).toHaveText(NOTICE_TEXT);
  await expect(page.locator(".dd-boot-note")).toBeHidden();
  await expect(page.locator(".dd-root")).toHaveCount(0);
};

test.use({ serviceWorkers: "block" });

for (const { name, viewport } of SIZES) {
  test.describe(`at a ${name} width`, () => {
    test.use({ viewport });

    test("an old browser that cannot run the scripts reads why", async ({ page }) => {
      await removeLookbehind(page);
      // In a real old browser the module fails to parse, so nothing of the game runs.
      await page.route("**/assets/*.js", (route) => route.abort());
      await page.goto("/");
      await expectNoticeInsteadOfGame(page);
      await expect(page.locator("html")).toHaveAttribute("data-unsupported-browser");
    });

    test("an old browser that can parse the scripts does not start the game", async ({ page }) => {
      await removeLookbehind(page);
      await page.goto("/");
      await expectNoticeInsteadOfGame(page);
      await expect(page.locator("html")).toHaveAttribute("data-unsupported-browser");
    });

    test("a current browser never sees the notice", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator(".dd-root[data-dd-screen]")).toBeVisible();
      await expect(page.getByText(NOTICE_TEXT)).toBeHidden();
      await expect(page.locator("html")).not.toHaveAttribute("data-unsupported-browser");
    });
  });
}

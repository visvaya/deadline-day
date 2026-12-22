import type { Page } from "@playwright/test";

/**
 * Switches real motion on mid-test and returns once the page has heard about it.
 * `matchMedia(...).matches` flips before the `change` event is delivered, and the
 * app's hooks act on the event: a scroll issued in between is read as still under
 * reduced motion and is ignored. The listener added here runs after the app's own,
 * which were registered earlier.
 */
export const enableMotion = async (page: Page): Promise<void> => {
  const heard = await page.evaluateHandle(() => ({
    change: new Promise<void>((resolve) => {
      window
        .matchMedia("(prefers-reduced-motion: reduce)")
        .addEventListener("change", () => resolve(), { once: true });
    }),
  }));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await heard.evaluate(({ change }) => change);
};

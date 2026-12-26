/**
 * @vitest-environment jsdom
 */
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, test, vi } from "vitest";

import { ChangelogSection } from "../../src/ui/components/changelog-section";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HISTORY = readFileSync("src/data/changelog.json", "utf8");
const LOADING_TEXT = "Wczytuję starsze wersje…";
const FAILED_TEXT =
  "Nie udało się wczytać starszych wersji. Jeśli to się powtarza, odśwież stronę.";

const served = (): Promise<Response> => Promise.resolve(new Response(HISTORY));

let mounted: { container: HTMLDivElement; root: Root } | undefined;

afterEach(() => {
  if (mounted) {
    const { container, root } = mounted;
    act(() => root.unmount());
    container.remove();
    mounted = undefined;
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** The section on its own, with the history file answered by `respond`. */
const mount = async (respond: (signal?: AbortSignal | null) => Promise<Response>) => {
  const request = vi.fn((_url: string, init?: RequestInit) => respond(init?.signal));
  vi.stubGlobal("fetch", request);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  await act(async () => root.render(createElement(ChangelogSection)));
  const toggle = container.querySelector<HTMLButtonElement>('[data-dd-action="historia-zmian"]');
  if (toggle === null) throw new Error("no history toggle");
  toggle.focus();
  return {
    request,
    toggle,
    rows: () => container.querySelectorAll(".dd-changelog > li").length,
    status: () => container.querySelector('[aria-live="polite"]')?.textContent,
    click: () => act(async () => toggle.click()),
  };
};

describe("the change history is loaded when it is opened", () => {
  test("the newest row needs no request; older versions come from one, kept for reopening", async () => {
    const section = await mount(served);
    expect(section.rows()).toBe(1);
    expect(section.request).not.toHaveBeenCalled();

    await section.click();
    expect(section.request).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("changelog.json"),
      expect.anything()
    );
    expect(section.rows()).toBeGreaterThan(1);
    expect(section.status()).toBe("");

    await section.click();
    expect(section.rows()).toBe(1);
    await section.click();
    expect(section.rows()).toBeGreaterThan(1);
    expect(section.request).toHaveBeenCalledTimes(1);
  });

  test("says that it is loading, in a region present before the text, and keeps the focus", async () => {
    let answer: (response: Response) => void = () => {};
    const pending = new Promise<Response>((resolve) => {
      answer = resolve;
    });
    const section = await mount(() => pending);
    expect(section.status()).toBe("");

    await section.click();
    expect(section.status()).toBe(LOADING_TEXT);
    expect(section.toggle.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(section.toggle);

    // Closing and reopening while the file is on its way asks for it once.
    await section.click();
    expect(section.status()).toBe("");
    await section.click();
    expect(section.request).toHaveBeenCalledTimes(1);

    await act(async () => answer(new Response(HISTORY)));
    expect(section.status()).toBe("");
    expect(section.rows()).toBeGreaterThan(1);
    expect(document.activeElement).toBe(section.toggle);
  });

  test("a request with no answer is given up after ten seconds, and the retry appears", async () => {
    const deadline = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
    // As fetch does: it settles only when the signal it was given aborts.
    const section = await mount(
      (signal) =>
        new Promise<Response>((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(new Error("aborted")));
        })
    );

    await section.click();
    expect(section.status()).toBe(LOADING_TEXT);
    await act(async () => deadline.abort());
    expect(timeout).toHaveBeenCalledExactlyOnceWith(10_000);
    expect(section.status()).toBe(FAILED_TEXT);
    expect(section.toggle.textContent).toBe("Spróbuj ponownie");
    expect(document.activeElement).toBe(section.toggle);
  });

  test.each([
    ["no connection", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["a missing file", () => Promise.resolve(new Response("", { status: 404 }))],
    ["a page instead of the file", () => Promise.resolve(new Response("<!doctype html>"))],
    ["an entry without notes", () => Promise.resolve(new Response('[{"version":"0.01"}]'))],
  ])("after %s it says so and the same button tries again", async (_case, broken) => {
    let respond: () => Promise<Response> = broken;
    const section = await mount(() => respond());

    await section.click();
    expect(section.status()).toBe(FAILED_TEXT);
    expect(section.rows()).toBe(1);
    expect(section.toggle.textContent).toBe("Spróbuj ponownie");
    expect(section.toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(section.toggle);

    respond = served;
    await section.click();
    expect(section.status()).toBe("");
    expect(section.rows()).toBeGreaterThan(1);
    expect(section.toggle.textContent).toContain("Zwiń starsze wersje");
    expect(section.toggle.isConnected).toBe(true);
  });
});

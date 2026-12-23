/**
 * @vitest-environment jsdom
 *
 * A desktop or Android browser keeps firing the countdown in a hidden tab. The
 * hidden time is charged once, from the wall clock, when the tab comes back.
 */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { App } from "../../src/ui/app";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let mounted: { container: HTMLDivElement; root: Root } | undefined;
let visibility: DocumentVisibilityState = "visible";

const storedSave = (): { savedAt: number; state: { czas: number; decisionIndex: number } } =>
  JSON.parse(localStorage.getItem("deadline-day:game-save") ?? "null");

const setVisibility = async (next: DocumentVisibilityState): Promise<void> => {
  visibility = next;
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
};

const pass = async (seconds: number): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(Math.round(seconds * 1000));
  });
};

const click = async (action: string): Promise<void> => {
  const control = mounted?.container.querySelector(`[data-dd-action="${action}"]`);
  if (!control) throw new Error(`No control for action "${action}"`);
  await act(async () => control.dispatchEvent(new MouseEvent("click", { bubbles: true })));
};

const mount = async (): Promise<void> => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  await act(async () => root.render(createElement(App)));
};

const unmount = async (): Promise<void> => {
  if (!mounted) return;
  const { container, root } = mounted;
  await act(async () => root.unmount());
  container.remove();
  mounted = undefined;
};

/** Leaves the page and opens it again in the same, still hidden or visible, tab. */
const reload = async (): Promise<void> => {
  await act(async () => {
    window.dispatchEvent(new Event("pagehide"));
  });
  await unmount();
  await mount();
};

const startCareer = async (): Promise<void> => {
  await mount();
  for (const action of ["losuj", "dalej", "klub:gornik-zabrze", "zacznij-kariere"]) {
    await click(action);
  }
};

/** The countdown as a flush would store it now. */
const countdown = async (): Promise<number> => {
  await act(async () => {
    window.dispatchEvent(new Event("pagehide"));
  });
  return storedSave().state.czas;
};

beforeEach(() => {
  vi.useFakeTimers();
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  );
});

afterEach(async () => {
  await unmount();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("countdown in a hidden tab", () => {
  test("hidden time is charged once", async () => {
    await startCareer();
    await click("oferty");
    const before = await countdown();

    await setVisibility("hidden");
    await pass(6);
    await setVisibility("visible");

    expect(await countdown()).toBe(before - 6);
  });

  test("going into the background stores the countdown as it stands", async () => {
    await startCareer();
    await click("oferty");
    const opened = storedSave().state.czas;

    await pass(4);
    await setVisibility("hidden");

    expect(storedSave().state.czas).toBe(opened - 4);
  });

  test("closing a hidden tab keeps the time it was hidden at", async () => {
    await startCareer();
    await click("oferty");
    await setVisibility("hidden");
    const hiddenSave = storedSave();

    await pass(6);
    await act(async () => {
      window.dispatchEvent(new Event("pagehide"));
    });

    expect(storedSave().savedAt).toBe(hiddenSave.savedAt);
  });

  test("an offer window opened while hidden is still charged", async () => {
    await startCareer();
    await setVisibility("hidden");
    await click("oferty");
    const opened = storedSave().state.czas;

    await pass(6);
    await setVisibility("visible");

    expect(await countdown()).toBe(opened - 6);
  });

  test("reloading a hidden tab gives no time back", async () => {
    await startCareer();
    await click("oferty");
    const before = await countdown();
    await setVisibility("hidden");

    await pass(6);
    await reload();
    await reload();
    await pass(3);
    await setVisibility("visible");

    expect(await countdown()).toBe(before - 9);
  });

  test("a crash right after a reload gives no time back", async () => {
    await startCareer();
    await click("oferty");
    const before = await countdown();
    await unmount();

    await pass(6);
    await mount();
    // No pagehide: the tab dies with whatever the mount left in storage.
    await unmount();
    await mount();

    expect(await countdown()).toBe(before - 6);
  });

  test("a reload just after a skipped tick still charges it", async () => {
    await startCareer();
    await click("oferty");
    const before = await countdown();

    await pass(0.9);
    await setVisibility("hidden");
    await pass(0.2);
    await reload();
    await setVisibility("visible");

    expect(await countdown()).toBeLessThanOrEqual(before - 1);
  });

  test("one long absence with a reload in it passes one offer", async () => {
    await startCareer();
    await click("oferty");
    await countdown();
    const { decisionIndex } = storedSave().state;
    await setVisibility("hidden");

    await pass(20);
    await reload();
    await pass(20);
    await reload();
    await setVisibility("visible");
    await countdown();

    expect(storedSave().state.decisionIndex).toBe(decisionIndex + 1);
  });

  test("hides shorter than a second cannot freeze the countdown", async () => {
    await startCareer();
    await click("oferty");
    const before = await countdown();

    for (let tick = 0; tick < 4; tick += 1) {
      await pass(0.9);
      await setVisibility("hidden");
      await pass(0.2);
      await setVisibility("visible");
    }

    expect(await countdown()).toBeLessThanOrEqual(before - 4);
  });
});

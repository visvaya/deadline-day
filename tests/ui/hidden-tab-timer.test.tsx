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

const storedSave = (): { savedAt: number; state: { czas: number } } =>
  JSON.parse(localStorage.getItem("deadline-day:game-save") ?? "null");

const setVisibility = async (next: DocumentVisibilityState): Promise<void> => {
  visibility = next;
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
};

const pass = async (seconds: number): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(seconds * 1000);
  });
};

const click = async (action: string): Promise<void> => {
  const control = mounted?.container.querySelector(`[data-dd-action="${action}"]`);
  if (!control) throw new Error(`No control for action "${action}"`);
  await act(async () => control.dispatchEvent(new MouseEvent("click", { bubbles: true })));
};

const startCareer = async (): Promise<void> => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  await act(async () => root.render(createElement(App)));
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
  if (mounted) {
    const { container, root } = mounted;
    await act(async () => root.unmount());
    container.remove();
    mounted = undefined;
  }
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
});

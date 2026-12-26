/**
 * @vitest-environment jsdom
 */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, test, vi } from "vitest";

import { UpdateCheck } from "../../src/ui/components/update-check";
import { registerGameWorker, type RegistrationLike } from "../../src/ui/game-update";
import { makeRegistration, makeWorker } from "./service-worker-fakes";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOT_STORED_TEXT =
  "Gra nie zapisała się do grania bez sieci. Odśwież stronę, aby spróbować ponownie.";

let mounted: { container: HTMLDivElement; root: Root } | undefined;

const mount = async (registration: RegistrationLike | undefined): Promise<HTMLDivElement> => {
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: () => Promise.resolve(registration) },
  });
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  await act(async () => root.render(createElement(UpdateCheck)));
  return container;
};

const unmount = (): void => {
  if (mounted === undefined) return;
  const { container, root } = mounted;
  act(() => root.unmount());
  container.remove();
  mounted = undefined;
};

afterEach(() => {
  unmount();
  Reflect.deleteProperty(navigator, "serviceWorker");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const click = async (container: HTMLElement, action: string): Promise<void> => {
  const button = container.querySelector(`[data-dd-action="${action}"]`);
  if (button === null) throw new Error(`No control for action "${action}"`);
  await act(async () => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
};

const statusText = (container: HTMLElement): string | null =>
  container.querySelector(".dd-update-status")?.textContent ?? null;

describe("the update controls", () => {
  test("installing asks the waiting release once and keeps saying so until the reload", async () => {
    const reload = vi.fn();
    vi.stubGlobal("location", { reload });
    const waiting = makeWorker("installed");
    const container = await mount(makeRegistration({ active: makeWorker("activated"), waiting }));

    await click(container, "zainstaluj-aktualizacje");
    await click(container, "zainstaluj-aktualizacje");
    expect(waiting.messages).toEqual([{ type: "deadline-day:take-over" }]);
    expect(statusText(container)).toBe("Instaluję…");

    act(() => waiting.moveTo("activated"));
    expect(statusText(container)).toBe("Instaluję…");
    expect(reload).toHaveBeenCalledOnce();
  });

  test("leaving the screen stops watching", async () => {
    const waiting = makeWorker("installed");
    const registration = makeRegistration({ active: makeWorker("activated"), waiting });
    await mount(registration);
    expect(registration.found.size).toBe(1);

    unmount();
    expect(registration.found.size).toBe(0);
    expect(waiting.listeners.size).toBe(0);
  });

  test("with no registration the check does not blame the browser", async () => {
    const container = await mount(undefined);
    await click(container, "sprawdz-aktualizacje");
    expect(statusText(container)).toBe("Nie można teraz sprawdzić.");
  });

  test("a server that never answers is given up after ten seconds, and the check can be repeated", async () => {
    const deadline = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
    // As fetch does: it settles only when the signal it was given aborts.
    vi.stubGlobal(
      "fetch",
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        })
    );
    const container = await mount(makeRegistration({ active: makeWorker("activated") }));

    await click(container, "sprawdz-aktualizacje");
    expect(statusText(container)).toBe("Sprawdzam…");
    await act(async () => deadline.abort());
    expect(timeout).toHaveBeenCalledExactlyOnceWith(10_000);
    expect(statusText(container)).toBe("Brak połączenia: nie można sprawdzić.");

    vi.stubGlobal("fetch", () => Promise.resolve({ ok: true }));
    await click(container, "sprawdz-aktualizacje");
    expect(statusText(container)).toBe("Masz najnowszą wersję.");
  });

  test("a first install that fails during a check is not reported as no network", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve({ ok: true }));
    const first = makeWorker();
    const registration = makeRegistration({ installing: first }, () => {
      // As the browser does: the failed worker is dropped and the check is refused.
      registration.installing = null;
      first.moveTo("redundant");
      return Promise.reject(new TypeError("Failed to update"));
    });
    const container = await mount(registration);

    await click(container, "sprawdz-aktualizacje");
    expect(statusText(container)).toBe(NOT_STORED_TEXT);
  });

  test("a first visit reports a failed install although no registration existed yet", async () => {
    const first = makeWorker();
    const registration = makeRegistration({ installing: first });
    // The page asks for the worker before the screen mounts; the browser knows of no registration yet.
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register: () => Promise.resolve(registration) },
    });
    registerGameWorker();
    const container = await mount(undefined);

    act(() => first.moveTo("redundant"));
    expect(statusText(container)).toBe(NOT_STORED_TEXT);
  });
});

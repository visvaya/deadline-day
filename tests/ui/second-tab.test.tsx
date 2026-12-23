/**
 * @vitest-environment jsdom
 *
 * Two tabs share one save slot. The slot belongs to the last tab the player
 * acted in; the other one is played by writing to storage directly.
 */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { App } from "../../src/ui/app";
import { GAME_SAVE_STORAGE_KEY } from "../../src/ui/game-save";
import { UI_PREFERENCES_STORAGE_KEY } from "../../src/ui/ui-preferences";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** An action named here leaves the state as it is, like one the reducer turns down. */
const turnedDown = vi.hoisted(() => ({ type: "" }));

vi.mock(import("../../src/logic/game-reducer"), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    gameReducer: (...args: Parameters<typeof original.gameReducer>) =>
      args[1].type === turnedDown.type ? args[0] : original.gameReducer(...args),
  };
});

const SUPERSEDED_TEXT =
  "Ta gra zmieniła się w innej karcie. Zapisze się stan z karty, w której zagrasz jako ostatniej. Odśwież stronę, żeby wczytać najnowszy zapis.";

const REMOVED_TEXT =
  "Zapis tej gry usunięto w innej karcie. Jeśli będziesz tu dalej grać, gra zapisze się ponownie.";

const SAVE_FAILED_TEXT =
  "Nie udało się zapisać postępu. Możesz grać dalej, ale po zamknięciu lub odświeżeniu strony ta kariera przepadnie.";

let mounted: { container: HTMLDivElement; root: Root } | undefined;
let visibility: DocumentVisibilityState = "visible";

const stored = (): string | null => localStorage.getItem(GAME_SAVE_STORAGE_KEY);

const storedState = (): { faza: string; kasa: number; decisionIndex: number } =>
  JSON.parse(stored() ?? "null").state;

/** What another tab's write leaves behind: the same career, played further. */
const playedFurther = (raw: string | null): string => {
  const save = JSON.parse(raw ?? "null");
  save.savedAt += 1;
  save.state.kasa += 1;
  return JSON.stringify(save);
};

const writeFromOtherTab = (): string => {
  const raw = playedFurther(stored());
  localStorage.setItem(GAME_SAVE_STORAGE_KEY, raw);
  return raw;
};

const fillQuota = () =>
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("QuotaExceededError");
  });

/** This tab cannot write, the other one still did before the storage filled up. */
const writeFromOtherTabThenFillQuota = (quota: ReturnType<typeof fillQuota>): string => {
  quota.mockRestore();
  const raw = writeFromOtherTab();
  fillQuota();
  return raw;
};

const emit = async (target: EventTarget, event: Event): Promise<void> => {
  await act(async () => {
    target.dispatchEvent(event);
  });
};

const storageEvent = (): Promise<void> => emit(window, new StorageEvent("storage"));

const setVisibility = async (next: DocumentVisibilityState): Promise<void> => {
  visibility = next;
  await emit(document, new Event("visibilitychange"));
};

/** Hides and then closes this tab. */
const leave = async (): Promise<void> => {
  await setVisibility("hidden");
  await emit(window, new Event("pagehide"));
};

const click = async (selector: string): Promise<void> => {
  const control = mounted?.container.querySelector<HTMLElement>(selector);
  if (!control) throw new Error(`No control matching "${selector}"`);
  await act(async () => control.click());
};

const action = (name: string): Promise<void> => click(`[data-dd-action="${name}"]`);

const notice = (): string | null =>
  mounted?.container.querySelector(".dd-notification p")?.textContent ?? null;

const passSeconds = async (seconds: number): Promise<void> => {
  for (let second = 0; second < seconds; second += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
  }
};

/** Makes the banner close at once instead of waiting for an animation jsdom never ends. */
const stubMedia = (reducedMotion: boolean): void => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: reducedMotion && query === "(prefers-reduced-motion: reduce)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  );
};

const mount = async (): Promise<void> => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  await act(async () => root.render(createElement(App)));
};

const pickClubAndStart = async (): Promise<void> => {
  await action("klub:gornik-zabrze");
  await action("zacznij-kariere");
};

const unmount = async (): Promise<void> => {
  if (!mounted) return;
  const { container, root } = mounted;
  await act(async () => root.unmount());
  container.remove();
  mounted = undefined;
};

const startCareer = async (): Promise<void> => {
  await mount();
  await action("losuj");
  await action("dalej");
  await pickClubAndStart();
};

beforeEach(() => {
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  stubMedia(false);
});

afterEach(async () => {
  await unmount();
  turnedDown.type = "";
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("a tab left behind by another one", () => {
  test("hiding or closing it leaves the other tab's save", async () => {
    await startCareer();
    await action("oferty");
    const other = writeFromOtherTab();

    await leave();

    expect(stored()).toBe(other);
  });

  test("an offer that expires in it is not saved, and the player is told", async () => {
    vi.useFakeTimers();
    await startCareer();
    await action("oferty");
    const other = writeFromOtherTab();

    await passSeconds(20);

    expect(stored()).toBe(other);
    expect(notice()).toBe(SUPERSEDED_TEXT);
  });

  test("it does not bring back a career the other tab abandoned", async () => {
    await startCareer();
    localStorage.removeItem(GAME_SAVE_STORAGE_KEY);

    await leave();

    expect(stored()).toBeNull();
  });

  test("playing on in it takes the save back and says so", async () => {
    await startCareer();
    await action("oferty");
    const { kasa } = storedState();
    writeFromOtherTab();

    await action("pas");

    expect(notice()).toBe(SUPERSEDED_TEXT);
    expect(storedState()).toMatchObject({ kasa, decisionIndex: 1 });
  });

  test("abandoning its own career keeps the other tab's", async () => {
    await startCareer();
    const other = writeFromOtherTab();

    await action("restart-pytaj");
    await action("restart-tak");

    expect(stored()).toBe(other);
  });

  test("asking to abandon and backing out does not take the save back", async () => {
    await startCareer();
    const other = writeFromOtherTab();

    await action("restart-pytaj");
    await action("restart-nie");
    await leave();

    expect(stored()).toBe(other);
  });

  test("abandoning after a trip to the background keeps the other tab's career", async () => {
    await startCareer();
    const other = writeFromOtherTab();

    await action("restart-pytaj");
    await leave();
    await setVisibility("visible");
    await action("restart-tak");

    expect(stored()).toBe(other);
  });

  test("an offer that expires under the abandon dialog is not saved", async () => {
    vi.useFakeTimers();
    await startCareer();
    await action("oferty");
    const other = writeFromOtherTab();

    await action("restart-pytaj");
    await passSeconds(20);

    expect(stored()).toBe(other);
  });

  test("a save removed elsewhere is named as removed, also after another warning", async () => {
    await startCareer();
    writeFromOtherTab();
    await storageEvent();

    localStorage.removeItem(GAME_SAVE_STORAGE_KEY);
    await storageEvent();

    expect(notice()).toBe(REMOVED_TEXT);
  });

  test("playing on after the warning closes it and saves here", async () => {
    await startCareer();
    await action("oferty");
    writeFromOtherTab();
    await storageEvent();

    await action("pas");

    expect(notice()).not.toBeNull();
    expect(notice()).not.toBe(SUPERSEDED_TEXT);
    expect(storedState().decisionIndex).toBe(1);
  });

  test("closing the warning on a takeover leaves the action's own notice", async () => {
    stubMedia(true);
    await startCareer();
    await action("oferty");
    writeFromOtherTab();
    await storageEvent();
    await click(".dd-notification-close");

    await action("czas");

    expect(notice()).toContain("Przeciągnąłeś negocjacje");
  });

  test("an action that changes nothing still saves this tab's career", async () => {
    await startCareer();
    await action("oferty");
    const { kasa } = storedState();
    writeFromOtherTab();
    await storageEvent();
    turnedDown.type = "DECIDE";

    await action("pas");

    expect(storedState().kasa).toBe(kasa);
    expect(notice()).toBeNull();
  });

  test("a warning closes on the first save, however many takeovers came before it", async () => {
    await startCareer();
    writeFromOtherTab();
    await storageEvent();
    await action("restart-pytaj");
    await action("restart-tak");
    await action("wstecz");
    writeFromOtherTab();

    await action("dalej");
    await pickClubAndStart();

    expect(storedState().faza).toBe("przeglad");
    expect(notice()).toBeNull();
  });

  test("the warning stays while the takeover saved nothing", async () => {
    stubMedia(true);
    await startCareer();
    await action("oferty");
    const quota = fillQuota();
    await action("pas");
    await click(".dd-notification-close");
    const other = writeFromOtherTabThenFillQuota(quota);
    await storageEvent();

    await action("pas");

    expect(notice()).toBe(SUPERSEDED_TEXT);
    expect(stored()).toBe(other);
  });

  test("a failure warning it replaced comes back when saving still fails", async () => {
    await startCareer();
    await action("oferty");
    const quota = fillQuota();
    await action("pas");
    expect(notice()).toBe(SAVE_FAILED_TEXT);
    writeFromOtherTabThenFillQuota(quota);
    await storageEvent();
    expect(notice()).toBe(SUPERSEDED_TEXT);

    await action("pas");

    expect(notice()).toBe(SAVE_FAILED_TEXT);
  });

  test("a stall with the warning open shows its own notice in a new banner", async () => {
    await startCareer();
    await action("oferty");
    writeFromOtherTab();
    await storageEvent();
    const warning = mounted?.container.querySelector(".dd-notification");

    await action("czas");

    expect(notice()).toContain("Przeciągnąłeś negocjacje");
    expect(mounted?.container.querySelector(".dd-notification")).not.toBe(warning);
  });

  test("a write from another tab while this one loads is not taken for its own", async () => {
    await startCareer();
    await unmount();
    const getItem = localStorage.getItem.bind(localStorage);
    let other: string | undefined;
    vi.spyOn(Storage.prototype, "getItem").mockImplementation((key) => {
      const value = getItem(key);
      if (key === GAME_SAVE_STORAGE_KEY && other === undefined) {
        other = playedFurther(value);
        localStorage.setItem(key, other);
      }
      return value;
    });

    await mount();
    await leave();

    expect(stored()).toBe(other);
  });

  test("a write from another tab right after this one is not taken for its own", async () => {
    await startCareer();
    await action("oferty");
    const setItem = localStorage.setItem.bind(localStorage);
    let other: string | undefined;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation((key, value) => {
      setItem(key, value);
      if (key !== GAME_SAVE_STORAGE_KEY || other !== undefined) return;
      other = playedFurther(value);
      setItem(key, other);
    });

    await action("pas");
    await leave();

    expect(stored()).toBe(other);
  });

  test("the other tab's write is announced at once, another key is not", async () => {
    await startCareer();

    localStorage.setItem(UI_PREFERENCES_STORAGE_KEY, "{}");
    await storageEvent();
    expect(notice()).toBeNull();

    writeFromOtherTab();
    await storageEvent();
    expect(notice()).toBe(SUPERSEDED_TEXT);
  });

  test("a suspended tab that missed the event is told when it comes back", async () => {
    await startCareer();
    writeFromOtherTab();

    await setVisibility("visible");

    expect(notice()).toBe(SUPERSEDED_TEXT);
  });
});

describe("a tab that never held a career", () => {
  test("leaves a career from another tab until the player starts one here", async () => {
    await mount();
    localStorage.setItem(GAME_SAVE_STORAGE_KEY, "another tab's career");

    await click('[data-timer-choice="off"]');
    await action("losuj");
    await action("dalej");
    await storageEvent();

    expect(stored()).toBe("another tab's career");
    expect(notice()).toBeNull();

    await pickClubAndStart();

    expect(storedState().faza).toBe("przeglad");
  });
});

describe("a save that cannot be read", () => {
  test("is still removed", async () => {
    localStorage.setItem(GAME_SAVE_STORAGE_KEY, "not-json");

    await mount();

    expect(stored()).toBeNull();
  });
});

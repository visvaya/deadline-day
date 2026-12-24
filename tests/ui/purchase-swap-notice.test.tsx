/**
 * @vitest-environment jsdom
 */
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import type { GameState, OfferType } from "../../src/data/types";
import { gameReducer } from "../../src/logic/game-reducer";
import { initialState } from "../../src/logic/game-state";
import { OfferWindowScreen } from "../../src/ui/screens/offer-window-screen";
import { testClub, testManager } from "../logic/fixtures";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const openOffer = (): GameState => {
  let state = gameReducer(initialState(), { type: "START_GAME", manager: testManager });
  state = gameReducer(state, {
    type: "START_CAREER",
    clubId: testClub.clubId,
    manager: testManager,
    seed: 1,
  });
  return gameReducer(state, { type: "OPEN_OFFERS" });
};

/** The text of the offer window's notice, for a card of the given type. */
const notice = (typ: OfferType, replacesPurchase: boolean): string => {
  const state = openOffer();
  const markup = renderToStaticMarkup(
    createElement(OfferWindowScreen, {
      state: { ...state, karta: { ...state.karta!, typ, replacesPurchase } },
      dispatch: () => {},
      onNotify: () => {},
      onDecisionPending: () => {},
    })
  );
  const page = new DOMParser().parseFromString(markup, "text/html");
  return page.querySelector(".dd-offer-card .dd-offer-sender [role='status']")!.textContent;
};

describe("the notice on a card that took a purchase's place", () => {
  test("stands in the card and says why this card came instead", () => {
    for (const typ of ["SPRZEDAZ", "PRZEDLUZENIE", "WOLNY"] as const) {
      expect(notice(typ, true)).toBe("Nie stać cię na zakup, więc zamiast niego ta oferta.");
    }
  });

  test("is an empty live region on any other card", () => {
    expect(notice("SPRZEDAZ", false)).toBe("");
  });

  /* A screen reader announces what changes inside a live region, and two such
     cards in a row carry the same words. */
  test("is new content inside the same live region on the next such card", async () => {
    const state = openOffer();
    const offer = { ...state.karta!, typ: "SPRZEDAZ" as const, replacesPurchase: true };
    const next = { ...offer, zawodnik: { ...offer.zawodnik, id: "another-player" } };
    const container = document.createElement("div");
    const root = createRoot(container);
    const show = (karta: typeof offer) =>
      act(async () => {
        root.render(
          createElement(OfferWindowScreen, {
            state: { ...state, karta },
            dispatch: () => {},
            onNotify: () => {},
            onDecisionPending: () => {},
          })
        );
      });

    await show(offer);
    const region = container.querySelector(".dd-offer-sender [role='status']")!;
    const first = region.firstElementChild;
    await show(next);

    expect(container.querySelector(".dd-offer-sender [role='status']")).toBe(region);
    expect(region.firstElementChild).not.toBe(first);
    await act(async () => root.unmount());
  });
});

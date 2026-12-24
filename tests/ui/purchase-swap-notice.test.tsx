/**
 * @vitest-environment jsdom
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import type { GameState, OfferType } from "../../src/data/types";
import { gameReducer } from "../../src/logic/game-reducer";
import { initialState } from "../../src/logic/game-state";
import { OfferWindowScreen } from "../../src/ui/screens/offer-window-screen";
import { testClub, testManager } from "../logic/fixtures";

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
});

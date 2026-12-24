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

/** What the "?" beside the sender's sentence explains, or null without one. */
const help = (typ: OfferType, replacesPurchase: boolean): string | null => {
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
  const trigger = page.querySelector(
    '.dd-offer-sender [data-dd-action="zamiana-objasnienie"][aria-label="Dlaczego ta oferta"]'
  );
  if (!trigger) return null;
  return page.getElementById(trigger.getAttribute("aria-describedby")!)!.textContent;
};

describe("a card that took a purchase's place", () => {
  test("explains itself behind a question mark in the sender strip", () => {
    for (const typ of ["SPRZEDAZ", "PRZEDLUZENIE", "WOLNY"] as const) {
      expect(help(typ, true)).toBe("Nie stać cię na zakup, więc zamiast niego ta oferta.");
    }
  });

  test("leaves every other card without the mark", () => {
    expect(help("SPRZEDAZ", false)).toBeNull();
  });
});

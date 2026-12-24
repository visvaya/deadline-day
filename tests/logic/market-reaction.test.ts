import { describe, expect, test } from "vitest";

import { FORMACJE } from "../../src/data/positions";
import type { Market, Offer, Player, PositionCode } from "../../src/data/types";
import { startingMembership } from "../../src/logic/league-membership";
import { rollOffer } from "../../src/logic/offers";
import { createRng } from "../../src/logic/rng";
import { makeTestPlayer, quietMarket } from "./fixtures";

/**
 * The market reacts to the squad (spec 5): who it goes after, how often, and
 * what it does when the club has no money. Everything here goes through
 * rollOffer, the card the window actually shows.
 */

const formation = FORMACJE["4-3-3"];

/** Every starter and one reserve per position, all equal: every label starts
 * the same, so each test states only the difference it is about. */
const evenSquad = (): Player[] => [
  ...formation.kolejnoscXi.map((poz, index) =>
    makeTestPlayer(`xi${index}`, { poz, ovr: 70, nazwa: `A. ${index}` })
  ),
  ...formation.pozycje.map(({ kod }) =>
    makeTestPlayer(`res-${kod}`, { poz: kod, ovr: 68, nazwa: `R. ${kod}` })
  ),
];

const without = (squad: readonly Player[], poz: PositionCode): Player[] =>
  squad.filter((player) => player.id !== `res-${poz}`);

type Deal = {
  squad?: readonly Player[];
  market?: Market;
  lastCard?: boolean;
  cash?: number;
  season?: number;
};

const deal = (seed: number, options: Deal = {}): Offer => {
  const squad = options.squad ?? evenSquad();
  return rollOffer(
    createRng(seed),
    squad,
    options.market ?? quietMarket,
    formation,
    {
      period: { season: options.season ?? 3, window: "summer" },
      userClubId: "gornik-zabrze",
      currentClubOvr: 70,
      membership: startingMembership(),
      staffMemory: {},
      inEurope: false,
    },
    options.lastCard ?? false,
    options.cash ?? 1000,
    options.season ?? 3
  );
};

const deals = (count: number, options: Deal = {}): Offer[] =>
  Array.from({ length: count }, (_, seed) => deal(seed + 1, options));

describe("PANIC", () => {
  test("goes after the weakest position, on a glutted market too", () => {
    const panics = deals(400, {
      squad: without(evenSquad(), "N"),
      market: { ...quietMarket, N: "obfity" },
      lastCard: true,
    }).filter((offer) => offer.typ === "PANIC");

    expect(panics.length).toBeGreaterThan(50);
    expect(new Set(panics.map((offer) => offer.zawodnik.poz))).toEqual(new Set(["N"]));
  });
});

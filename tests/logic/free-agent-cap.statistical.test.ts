import { describe, expect, test } from "vitest";

import { FORMACJE } from "../../src/data/positions";
import { startingMembership } from "../../src/logic/league-membership";
import { rollOffer } from "../../src/logic/offers";
import { createRng } from "../../src/logic/rng";
import { makeTestPlayer, quietMarket } from "./fixtures";

/**
 * The owner's cap on free agents for a club with no money (2026-12-23): at most
 * 20% of normal cards and 15% of a window's last card. Spec 5 chapter 6 asks
 * for the three worst cases at once: no cash, nobody to extend (season 1), and
 * so every purchase thrown away one attempt after another.
 */

const formation = FORMACJE["4-3-3"];
const squad = formation.kolejnoscXi.map((poz, index) =>
  makeTestPlayer(`xi${index}`, { poz, ovr: 70, nazwa: `A. ${index}` })
);

const SAMPLE = 20000;

const freeAgentShare = (season: number, lastCard: boolean): number => {
  let freeAgents = 0;
  for (let seed = 1; seed <= SAMPLE; seed += 1) {
    const card = rollOffer(
      createRng(seed),
      squad,
      quietMarket,
      formation,
      {
        period: { season, window: "summer" },
        userClubId: "gornik-zabrze",
        currentClubOvr: 70,
        membership: startingMembership(),
        staffMemory: {},
        inEurope: false,
        shownPlayerIds: [],
      },
      lastCard,
      0,
      season
    );
    if (card.typ === "WOLNY") freeAgents += 1;
  }
  return freeAgents / SAMPLE;
};

describe("free agents for a club with no money", () => {
  // Season 1 sits on the cap itself by construction, so the bound carries three
  // standard errors of the sample: 0.009.
  test.each([
    { season: 1, lastCard: false, cap: 0.2 },
    { season: 1, lastCard: true, cap: 0.15 },
    { season: 3, lastCard: false, cap: 0.2 },
    { season: 3, lastCard: true, cap: 0.15 },
  ])(
    "season $season, last card $lastCard: at most $cap",
    ({ season, lastCard, cap }) => {
      const share = freeAgentShare(season, lastCard);

      expect(share).toBeLessThan(cap + 0.009);
      // They are still dealt: the cap is a ceiling, not a ban.
      expect(share).toBeGreaterThan(cap - 0.04);
    },
    60000
  );
});

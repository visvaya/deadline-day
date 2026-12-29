import { describe, expect, test } from "vitest";

import { FORMACJE } from "../../src/data/positions";
import type { Market, Offer, Player, PositionCode } from "../../src/data/types";
import { startingMembership } from "../../src/logic/league-membership";
import { rollOffer } from "../../src/logic/offers";
import { reportPeriod } from "../../src/logic/report-period";
import { createRng } from "../../src/logic/rng";
import { makeTestPlayer, quietMarket } from "./fixtures";
import { driveGame } from "./offer-walk";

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
  shown?: readonly string[];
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
      shownPlayerIds: options.shown ?? [],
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

describe("position weights", () => {
  // LS is słaba (a poor starter, no reserve), PS średnia (a reserve far below
  // the starter), every other position dobra.
  const squad = without(evenSquad(), "LS").map((player) =>
    player.poz === "LS" || player.id === "res-PS" ? { ...player, ovr: 55 } : player
  );
  const cards = deals(6000, { squad });
  const perPosition = (types: readonly Offer["typ"][]) => {
    const drawn = cards.filter((offer) => types.includes(offer.typ));
    return (poz: PositionCode) => drawn.filter((offer) => offer.zawodnik.poz === poz).length;
  };

  test("buying cards come for the positions in poor shape", () => {
    const count = perPosition(["KUPNO", "WOLNY"]);

    // 1.5 : 1 : 0.5 on a quiet market, so three and two times a good one.
    expect(count("LS") / count("N")).toBeGreaterThan(2.4);
    expect(count("LS") / count("N")).toBeLessThan(3.6);
    expect(count("PS") / count("N")).toBeGreaterThan(1.6);
    expect(count("PS") / count("N")).toBeLessThan(2.4);
  });

  test("sales and extensions come for the positions in good shape", () => {
    const count = perPosition(["SPRZEDAZ", "PRZEDLUZENIE"]);

    expect(count("LS") / count("N")).toBeGreaterThan(0.2);
    expect(count("LS") / count("N")).toBeLessThan(0.48);
    expect(count("PS") / count("N")).toBeGreaterThan(0.5);
    expect(count("PS") / count("N")).toBeLessThan(0.85);
  });
});

describe("one player once per window", () => {
  const own = (offer: Offer): boolean => offer.typ === "SPRZEDAZ" || offer.typ === "PRZEDLUZENIE";
  const ownPlayers = (cards: readonly Offer[]): Set<string> =>
    new Set(cards.filter(own).map((offer) => offer.zawodnik.id));

  test("no player of ours is on two cards of one window, a later window may bring him back", () => {
    let cards = 0;
    let broughtBack = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      const windows = new Map<string, string[]>();
      driveGame(seed, (state) => {
        const card = state.karta!;
        if (own(card)) {
          const { season, window } = reportPeriod(state);
          const key = `${season}-${window}`;
          windows.set(key, [...(windows.get(key) ?? []), card.zawodnik.id]);
        }
        return "pass";
      });
      const seen = [...windows.values()];
      for (const ids of seen) expect(new Set(ids).size, `seed ${seed}`).toBe(ids.length);
      cards += seen.flat().length;
      broughtBack += seen.flat().length - new Set(seen.flat()).size;
    }

    expect(cards).toBeGreaterThan(300);
    expect(broughtBack).toBeGreaterThan(0);
  });

  test("the only player not shown yet is the one the card names", () => {
    const shown = evenSquad()
      .map((player) => player.id)
      .filter((id) => id !== "xi3");

    expect(ownPlayers(deals(200, { shown }))).toEqual(new Set(["xi3"]));
  });

  test("once every candidate was shown a repeat is allowed", () => {
    const shown = evenSquad().map((player) => player.id);

    expect(ownPlayers(deals(200, { shown })).size).toBeGreaterThan(5);
  });
});

describe("fair prices", () => {
  const signing = (offer: Offer): boolean =>
    offer.typ === "KUPNO" || offer.typ === "PANIC" || offer.typ === "WOLNY";

  test("a purchase out of reach even after a haggle is never dealt", () => {
    const signings = deals(600, { cash: 1 }).filter(signing);

    for (const offer of signings) {
      // HAGGLE_FEE_DISCOUNT off, the most a haggle can take.
      expect(Math.round(offer.cena * 80) / 100, offer.zawodnik.id).toBeLessThanOrEqual(1);
    }
    // One that only a haggle pays for is still shown: that is the dilemma.
    expect(signings.some((offer) => offer.cena > 1)).toBe(true);
  });

  test("the price follows the player, never the cash", () => {
    let compared = 0;
    for (let seed = 1; seed <= 600; seed += 1) {
      const rich = deal(seed, { cash: 1000 });
      const poor = deal(seed, { cash: 1 });
      if (!signing(rich) || poor.zawodnik.id !== rich.zawodnik.id) continue;
      expect(poor.cena, `seed ${seed}`).toBe(rich.cena);
      compared += 1;
    }

    expect(compared).toBeGreaterThan(50);
  });
});

describe("no money", () => {
  const share = (cards: readonly Offer[], typ: Offer["typ"]): number =>
    cards.filter((offer) => offer.typ === typ).length / cards.length;

  test.each([
    { lastCard: false, low: 0.07, high: 0.13 },
    { lastCard: true, low: 0.035, high: 0.075 },
  ])(
    "a purchase out of reach gives way to a sale or an extension, now and then a free agent",
    ({ lastCard, low, high }) => {
      // The same seeds with money: where those deal a purchase, this club got something instead.
      const affordable = deals(4000, { lastCard });
      const swapped = deals(4000, { cash: 0, lastCard }).filter((_, index) =>
        ["KUPNO", "PANIC"].includes(affordable[index]!.typ)
      );

      expect(swapped.length).toBeGreaterThan(1000);
      expect(new Set(swapped.map((offer) => offer.typ))).toEqual(
        new Set(["SPRZEDAZ", "PRZEDLUZENIE", "WOLNY"])
      );
      expect(share(swapped, "WOLNY")).toBeGreaterThan(low);
      expect(share(swapped, "WOLNY")).toBeLessThan(high);
    }
  );

  test("a club in debt is offered no free agent", () => {
    expect(share(deals(400, { cash: -0.5 }), "WOLNY")).toBe(0);
  });

  test("with nobody to extend, no purchase takes the extension's place", () => {
    const cards = deals(4000, { season: 1 });

    expect(share(cards, "PRZEDLUZENIE")).toBe(0);
    // 40 of the 83 points left, not the 57 of 100 the old substitution gave.
    expect(share(cards, "KUPNO")).toBeGreaterThan(0.45);
    expect(share(cards, "KUPNO")).toBeLessThan(0.52);
  });
});

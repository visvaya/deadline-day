import { describe, expect, test } from "vitest";

import { FORMACJE } from "../../src/data/positions";
import type { Player, PositionCode } from "../../src/data/types";
import { positionQuality, ratePositions, weakestPosition } from "../../src/logic/position-quality";

/**
 * Cover wanted scales with the formation's slot count for the position
 * (2026-09-03). Before that `wanted` was flat at 1, or 2 in Europe, which
 * read two ways at once: three centre-backs with one reserve scored the
 * same as one goalkeeper with two.
 *
 * The fault only ever mattered for multi-slot positions, so the tests below
 * pin both halves - that single-slot answers did NOT move, and that the
 * multi-slot one did.
 */

const at = (poz: PositionCode, ovr: number, id: string): Player => ({
  id,
  nazwa: `A. ${id}`,
  poz,
  wiek: 24,
  ovr,
  sufit: 80,
  moj: false,
  cenaZakupu: null,
  ageAtSigning: null,
  mnoznikPlacy: 1,
  wKlubieOd: 0,
  kontraktOd: 0,
  wygasa: false,
});

/** A full XI for the formation at a flat rating, so the starter never drags
 * the verdict: every starter sits exactly on the XI mean, which scores the
 * middle band. Only the cover behind the position under test varies. */
const squadFor = (formationId: keyof typeof FORMACJE, extras: readonly Player[]): Player[] => {
  const formation = FORMACJE[formationId];
  const xi = formation.kolejnoscXi.map((kod, index) => at(kod, 70, `xi${index}`));
  return [...xi, ...extras];
};

describe("positionQuality scales cover with the formation's slots", () => {
  test("a single-slot position is unchanged: one reserve is enough outside Europe", () => {
    const squad = squadFor("4-3-3", [at("BR", 68, "res1")]);
    expect(positionQuality(squad, FORMACJE["4-3-3"], "BR", false)).toBe("dobra");
  });

  test("a single-slot position still wants two reserves in Europe", () => {
    const one = squadFor("4-3-3", [at("BR", 68, "res1")]);
    const two = squadFor("4-3-3", [at("BR", 68, "res1"), at("BR", 68, "res2")]);
    expect(positionQuality(one, FORMACJE["4-3-3"], "BR", true)).toBe("średnia");
    expect(positionQuality(two, FORMACJE["4-3-3"], "BR", true)).toBe("dobra");
  });

  test("three slots want two reserves, where one used to score full marks", () => {
    const one = squadFor("5-3-2", [at("ŚO", 68, "res1")]);
    const two = squadFor("5-3-2", [at("ŚO", 68, "res1"), at("ŚO", 68, "res2")]);
    expect(positionQuality(one, FORMACJE["5-3-2"], "ŚO", false)).toBe("średnia");
    expect(positionQuality(two, FORMACJE["5-3-2"], "ŚO", false)).toBe("dobra");
  });

  test("no cover at all is still the worst answer, whatever the slot count", () => {
    const squad = squadFor("5-3-2", []);
    expect(positionQuality(squad, FORMACJE["5-3-2"], "ŚO", false)).toBe("słaba");
  });
});

describe("positionQuality rates the starters by all the slots the formation requires", () => {
  const formation = FORMACJE["5-3-2"];
  const others = squadFor("5-3-2", []).filter((player) => player.poz !== "ŚO");

  test("one good centre-back does not hide two weak ones", () => {
    const squad = [
      ...others,
      at("ŚO", 72, "good"),
      at("ŚO", 62, "weak1"),
      at("ŚO", 62, "weak2"),
      at("ŚO", 62, "res1"),
      at("ŚO", 62, "res2"),
    ];
    expect(positionQuality(squad, formation, "ŚO", false)).toBe("średnia");
  });

  test("a position short of a starter is rated lowest, however good the others are", () => {
    // The others are weak on purpose: counting the missing starter as zero would
    // still put two 94s on three slots above this XI's mean.
    const weakOthers = others.map((player) => ({ ...player, ovr: 50 }));
    const squad = [...weakOthers, at("ŚO", 94, "a"), at("ŚO", 94, "b")];
    expect(positionQuality(squad, formation, "ŚO", false)).toBe("słaba");
  });
});

describe("weakestPosition", () => {
  const formation = FORMACJE["4-3-3"];
  /** Every position covered by one reserve, so every label starts equal. */
  const covered = squadFor(
    "4-3-3",
    formation.pozycje.map((slot) => at(slot.kod, 68, `res-${slot.kod}`))
  );
  const weakest = (squad: readonly Player[]) =>
    weakestPosition(ratePositions(squad, formation, false));
  const older = (squad: readonly Player[], poz: PositionCode, wiek: number) =>
    squad.map((player) => (player.poz === poz ? { ...player, wiek } : player));
  const withoutReserve = (squad: readonly Player[], poz: PositionCode) =>
    squad.filter((player) => player.id !== `res-${poz}`);

  test("the worst label wins, however young the starters on it are", () => {
    const squad = older(withoutReserve(covered, "N"), "BR", 34);
    expect(weakest(squad)).toBe("N");
  });

  test("among equal labels the older starters come first", () => {
    const squad = older(withoutReserve(withoutReserve(covered, "LO"), "N"), "N", 31);
    expect(weakest(squad)).toBe("N");
  });

  test("then a position without a reserve comes before one with cover", () => {
    // Two equally poor starters, both rated "słaba": LO has a reserve far
    // below him, N nobody at all.
    const squad = withoutReserve(withoutReserve(covered, "LO"), "N")
      .map((player) =>
        player.poz === "LO" || player.poz === "N" ? { ...player, ovr: 40 } : player
      )
      .concat(at("LO", 20, "res-LO"));
    const ratings = ratePositions(squad, formation, false);
    expect(ratings.filter((r) => r.quality === "słaba").map((r) => r.position)).toEqual([
      "LO",
      "N",
    ]);
    expect(weakest(squad)).toBe("N");
  });

  test("a full tie falls to the formation's own order", () => {
    expect(weakest(covered)).toBe(formation.pozycje[0]?.kod);
  });
});

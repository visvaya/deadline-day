import { describe, expect, test } from "vitest";
import { FORMACJE } from "../../src/data/positions";
import type { Player } from "../../src/data/types";
import { positionRole } from "../../src/ui/components/position-summary";

const formation = FORMACJE["4-3-3"];
const keeper = (id: string, ovr: number, wiek = 25): Player => ({
  id,
  nazwa: `A. ${id}`,
  poz: "BR",
  wiek,
  ovr,
  sufit: 80,
  moj: false,
  cenaZakupu: 0,
  ageAtSigning: null,
  mnoznikPlacy: 1,
  wKlubieOd: 0,
  kontraktOd: 0,
  wygasa: false,
});

describe("positionRole", () => {
  test("names every place in the queue, starter first", () => {
    const squad = [70, 68, 66, 64, 62, 60].map((ovr) => keeper(`k${ovr}`, ovr));

    expect(squad.map((player) => positionRole(player, squad, formation))).toEqual([
      "podstawowy",
      "pierwszy zmiennik",
      "drugi zmiennik",
      "trzeci zmiennik",
      "czwarty zmiennik",
      "piąty zmiennik",
    ]);
  });

  test("counts a player once when an offer carries a copy of him", () => {
    const starter = keeper("a", 70);

    expect(positionRole({ ...starter }, [starter, keeper("b", 66)], formation)).toBe("podstawowy");
  });

  test("places an offered player among the ones already in the squad", () => {
    const squad = [keeper("a", 70), keeper("b", 66)];

    expect(positionRole(keeper("new", 68), squad, formation)).toBe("pierwszy zmiennik");
    expect(positionRole(keeper("new", 60), squad, formation)).toBe("drugi zmiennik");
  });

  test("settles equal ratings by age, like the eleven does", () => {
    const squad = [keeper("a", 70, 24)];

    expect(positionRole(keeper("new", 70, 30), squad, formation)).toBe("pierwszy zmiennik");
    expect(positionRole(keeper("new", 70, 20), squad, formation)).toBe("podstawowy");
  });
});

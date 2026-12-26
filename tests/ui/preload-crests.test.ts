import { describe, expect, test } from "vitest";

import { CLUB_VISUALS } from "../../src/data/club-visuals";
import { CLUBS } from "../../src/data/clubs";
import { preloadCrests } from "../../src/ui/preload-crests";

const leagueCrests = CLUBS.map((club) => CLUB_VISUALS[club.clubId]?.crest);

describe("preloadCrests", () => {
  test("asks for the league's crests first and for the rest once those are in", async () => {
    const asked: string[] = [];
    const arrivals: (() => void)[] = [];
    const done = preloadCrests({}, (url) => {
      asked.push(url);
      return new Promise<void>((arrive) => arrivals.push(arrive));
    });

    expect(asked).toEqual(leagueCrests);
    for (const arrive of arrivals.splice(0)) arrive();
    await Promise.resolve();
    await Promise.resolve();
    for (const arrive of arrivals) arrive();
    await done;

    expect(asked).toHaveLength(Object.keys(CLUB_VISUALS).length);
    expect(new Set(asked)).toEqual(new Set(Object.values(CLUB_VISUALS).map((v) => v.crest)));
  });

  test("asks for nothing when the player turned data saving on", async () => {
    const asked: string[] = [];
    await preloadCrests({ connection: { saveData: true } }, async (url) => {
      asked.push(url);
    });
    expect(asked).toEqual([]);
  });
});

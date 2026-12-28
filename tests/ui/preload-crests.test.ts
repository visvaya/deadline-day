import { describe, expect, test } from "vitest";

import { CLUB_VISUALS, listCrestSrcSet } from "../../src/data/club-visuals";
import { CLUBS } from "../../src/data/clubs";
import { preloadCrests } from "../../src/ui/preload-crests";

const leagueCrests = CLUBS.map((club) => CLUB_VISUALS[club.clubId]?.crest);

describe("preloadCrests", () => {
  test("asks for the league's crests first and for the rest once those are in", async () => {
    const asked: string[] = [];
    const smallOnes: string[] = [];
    const arrivals: (() => void)[] = [];
    const done = preloadCrests({}, true, (image) => {
      if ("srcset" in image) smallOnes.push(image.srcset);
      else asked.push(image.src);
      return new Promise<void>((arrive) => arrivals.push(arrive));
    });

    expect(asked).toEqual(leagueCrests);
    expect(smallOnes).toEqual(CLUBS.map((club) => listCrestSrcSet(club.clubId)));
    for (const arrive of arrivals.splice(0)) arrive();
    await Promise.resolve();
    await Promise.resolve();
    for (const arrive of arrivals) arrive();
    await done;

    expect(asked).toHaveLength(Object.keys(CLUB_VISUALS).length);
    expect(new Set(asked)).toEqual(new Set(Object.values(CLUB_VISUALS).map((v) => v.crest)));
  });

  test("leaves the small crests out on a screen that draws the full ones", async () => {
    const asked: object[] = [];
    await preloadCrests({}, false, async (image) => {
      asked.push(image);
    });
    expect(asked).toHaveLength(Object.keys(CLUB_VISUALS).length);
    expect(asked.some((image) => "srcset" in image)).toBe(false);
  });

  test("asks for nothing when the player turned data saving on", async () => {
    const asked: object[] = [];
    await preloadCrests({ connection: { saveData: true } }, true, async (image) => {
      asked.push(image);
    });
    expect(asked).toEqual([]);
  });
});

import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, test } from "vitest";

import { CLUBS } from "../../src/data/clubs";
import {
  CLUB_VISUALS,
  clubIdForName,
  clubVisual,
  type ClubCountry,
  type ClubKit,
  type KitPattern,
} from "../../src/data/club-visuals";
import { CLUB_VISUAL_SOURCES } from "../../src/data/club-visual-sources";
import { FIRST_DIVISION } from "../../src/data/first-division";
import { FOREIGN_CLUBS } from "../../src/data/foreign-clubs";

const DOMESTIC_IDS = [...CLUBS, ...FIRST_DIVISION].map((club) => club.clubId);
const FOREIGN_IDS = FOREIGN_CLUBS.map((club) => club.clubId);
const ALL_IDS = [...DOMESTIC_IDS, ...FOREIGN_IDS];
/** Where each foreign buyer plays: the flag beside its name. */
const FOREIGN_COUNTRIES: Readonly<Record<string, ClubCountry>> = {
  brighton: "england",
  "borussia-dortmund": "germany",
  benfica: "portugal",
  porto: "portugal",
  ajax: "netherlands",
  psv: "netherlands",
  feyenoord: "netherlands",
  celtic: "scotland",
  "club-brugge": "belgium",
  "red-bull-salzburg": "austria",
  "rc-lens": "france",
  besiktas: "turkey",
  bologna: "italy",
  udinese: "italy",
  lecce: "italy",
  genoa: "italy",
  augsburg: "germany",
  "mainz-05": "germany",
  "stade-rennais": "france",
  "krc-genk": "belgium",
  "fc-kobenhavn": "denmark",
  "norwich-city": "england",
  cagliari: "italy",
  "vfl-wolfsburg": "germany",
};
const HEX = /^#[0-9a-f]{6}$/;
const PATTERNS: readonly KitPattern[] = [
  "vertical-stripes",
  "hoops",
  "halves",
  "center-stripe",
  "chest-band",
];

describe("CLUB_VISUALS", () => {
  test("has exactly one record per club of all three populations", () => {
    expect(Object.keys(CLUB_VISUALS).sort()).toEqual([...ALL_IDS].sort());
    expect(ALL_IDS).toHaveLength(60);
    for (const id of ALL_IDS) expect(clubVisual(id), id).toBeDefined();
    expect(clubVisual("unknown-club")).toBeUndefined();
  });

  test("keeps a club's colours keyed by id, not by its place in a catalogue", () => {
    expect(CLUB_VISUALS["lech-poznan"]?.homeKit).toEqual({
      bodyColor: "#0000ff",
      pattern: "vertical-stripes",
      secondColor: "#ffffff",
    });
    expect(CLUB_VISUALS["legia-warszawa"]?.homeKit).toEqual({ bodyColor: "#ffffff" });
    expect(CLUB_VISUALS["cracovia"]?.homeKit).toEqual({
      bodyColor: "#ffffff",
      pattern: "vertical-stripes",
      secondColor: "#ff0000",
    });
    expect(CLUB_VISUALS["rakow-czestochowa"]?.homeKit).toEqual({
      bodyColor: "#ff0000",
      pattern: "halves",
      secondColor: "#0000ff",
    });
    expect(CLUB_VISUALS["porto"]?.homeKit).toEqual({
      bodyColor: "#ffffff",
      pattern: "vertical-stripes",
      secondColor: "#0022ee",
    });
  });

  test("every crest path exists on disk", () => {
    for (const id of ALL_IDS) {
      const visual = CLUB_VISUALS[id]!;
      expect(visual.crest, id).toMatch(new RegExp(`^/crests/${id}\\.(svg|png)$`));
      expect(existsSync(join(process.cwd(), "public", visual.crest)), visual.crest).toBe(true);
    }
  });

  test("only foreign clubs carry a country, and every such flag exists on disk", () => {
    for (const id of DOMESTIC_IDS) {
      expect(CLUB_VISUALS[id]!.country, id).toBeUndefined();
    }
    expect(
      Object.fromEntries(FOREIGN_IDS.map((id) => [id, CLUB_VISUALS[id]!.country]))
    ).toStrictEqual(FOREIGN_COUNTRIES);
    for (const country of Object.values(FOREIGN_COUNTRIES)) {
      expect(existsSync(join(process.cwd(), "public", "flags", `${country}.svg`)), country).toBe(
        true
      );
    }
  });

  test("kit colours are hex and patterns come from the closed union", () => {
    for (const id of ALL_IDS) {
      const visual = CLUB_VISUALS[id]!;
      const kits: readonly (ClubKit | undefined)[] = [
        visual.homeKit,
        CLUB_VISUAL_SOURCES[id]?.awayKit,
      ];
      for (const kit of kits) {
        if (!kit) continue;
        expect(kit.bodyColor, id).toMatch(HEX);
        if (kit.pattern !== undefined) expect(PATTERNS, id).toContain(kit.pattern);
        if (kit.secondColor !== undefined) {
          expect(kit.secondColor, id).toMatch(HEX);
          expect(
            kit.pattern,
            `${id}: a second colour without a pattern is never drawn`
          ).toBeDefined();
        }
        if (kit.sleeveColor !== undefined) expect(kit.sleeveColor, id).toMatch(HEX);
      }
    }
  });
});

describe("CLUB_VISUAL_SOURCES", () => {
  test("has one record per club with its source page and access date", () => {
    expect(Object.keys(CLUB_VISUAL_SOURCES).sort()).toEqual([...ALL_IDS].sort());
    for (const id of ALL_IDS) {
      const source = CLUB_VISUAL_SOURCES[id]!;
      expect(source.sourceUrl, id).toMatch(/^https:\/\/(?:en|pl)\.wikipedia\.org\/wiki\//);
      expect(source.accessedOn, id).toBe("2026-12-23");
    }
  });

  test("every patterned home shirt names the kit body image it was read from", () => {
    for (const id of ALL_IDS) {
      const pattern = CLUB_VISUALS[id]!.homeKit?.pattern;
      const patternSource = CLUB_VISUAL_SOURCES[id]!.patternSource;
      if (pattern === undefined) {
        expect(patternSource, id).toBeUndefined();
      } else {
        expect(patternSource, id).toMatch(
          /^https:\/\/en\.wikipedia\.org\/wiki\/File:Kit_body_[a-z0-9]+\.png$/
        );
      }
    }
  });

  test("every away kit with a pattern also names its source", () => {
    for (const id of ALL_IDS) {
      const away = CLUB_VISUAL_SOURCES[id]!.awayKit;
      if (away?.pattern !== undefined) {
        expect(away.patternSource, id).toMatch(
          /^https:\/\/en\.wikipedia\.org\/wiki\/File:Kit_body_[a-z0-9]+\.png$/
        );
      }
    }
  });
});

describe("clubIdForName", () => {
  test("resolves a club id from the names an offer or the header carries", () => {
    expect(clubIdForName("Lech")).toBe("lech-poznan");
    expect(clubIdForName("Lech Poznań")).toBe("lech-poznan");
    expect(clubIdForName("Raków")).toBe("rakow-czestochowa");
    expect(clubIdForName("Polonia Warszawa")).toBe("polonia-warszawa");
    expect(clubIdForName("Borussia Dortmund")).toBe("borussia-dortmund");
    expect(clubIdForName("Nie istnieje")).toBeNull();
  });
});

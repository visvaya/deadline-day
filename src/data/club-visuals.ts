import { CLUBS } from "./clubs";
import { FIRST_DIVISION } from "./first-division";
import { FOREIGN_CLUBS } from "./foreign-clubs";

/**
 * Crests, home kits and countries for every club of the three populations -
 * the Ekstraklasa eighteen, the first-division pool and the foreign buyers.
 * Keyed by `clubId`, so a reorder in `clubs.ts` cannot swap a kit or a crest.
 *
 * Only what the UI draws lives here; the away kits, the article sources, the
 * access date and the kit-body image behind each pattern are in
 * `club-visual-sources.ts`, which no screen imports. The facts come from the
 * clubs' Wikipedia infoboxes and kit body images read on 2026-12-23.
 *
 * A kit field the article does not support is left out rather than guessed.
 * A sleeve colour equal to the body is omitted (the renderer uses the body)
 * and an omitted pattern draws a plain body. The home rows are packed as
 * `body|pattern|second|sleeve`.
 */
export type KitPattern = "vertical-stripes" | "hoops" | "halves" | "center-stripe" | "chest-band";

export type ClubKit = {
  readonly bodyColor: string;
  readonly pattern?: KitPattern;
  readonly secondColor?: string;
  readonly sleeveColor?: string;
};

export type ClubCountry =
  | "england"
  | "germany"
  | "portugal"
  | "netherlands"
  | "scotland"
  | "belgium"
  | "austria"
  | "france"
  | "turkey"
  | "italy"
  | "denmark";

/** The country's name in Polish, for the flag's alternative text. */
export const CLUB_COUNTRY_NAMES: Readonly<Record<ClubCountry, string>> = {
  england: "Anglia",
  germany: "Niemcy",
  portugal: "Portugalia",
  netherlands: "Holandia",
  scotland: "Szkocja",
  belgium: "Belgia",
  austria: "Austria",
  france: "Francja",
  turkey: "Turcja",
  italy: "Włochy",
  denmark: "Dania",
};

export type ClubVisual = {
  readonly crest: string;
  readonly homeKit?: ClubKit;
  /** Foreign buyers only; domestic clubs carry no flag. */
  readonly country?: ClubCountry;
};

type ClubRow = readonly [homeKit: string, country: ClubCountry | null];
const PNG_CRESTS = " ajax korona-kielce miedz-legnica polonia-bytom radomiak-radom ";

const kit = (value: string): ClubKit => {
  const [bodyColor, pattern, secondColor, sleeveColor] = value.split("|");
  return {
    bodyColor: bodyColor ?? "",
    ...(pattern ? { pattern: pattern as KitPattern } : {}),
    ...(secondColor ? { secondColor } : {}),
    ...(sleeveColor ? { sleeveColor } : {}),
  };
};

const VISUALS: Readonly<Record<string, ClubRow>> = {
  "lech-poznan": ["#0000ff|vertical-stripes|#ffffff", null],
  "legia-warszawa": ["#ffffff", null],
  "rakow-czestochowa": ["#ff0000|halves|#0000ff", null],
  "jagiellonia-bialystok": ["#ffd500|hoops|#ff0000", null],
  "pogon-szczecin": ["#000b3d|center-stripe|#800020", null],
  "gornik-zabrze": ["#ffffff", null],
  cracovia: ["#ffffff|vertical-stripes|#ff0000", null],
  "widzew-lodz": ["#ff0000|chest-band|#ffffff", null],
  "slask-wroclaw": ["#004a34", null],
  "piast-gliwice": ["#0000ff", null],
  "radomiak-radom": ["#008020", null],
  "korona-kielce": ["#ffff00|vertical-stripes|#ff0000", null],
  "motor-lublin": ["#f8cb50", null],
  "zaglebie-lubin": ["#ff6600|||#ff4300", null],
  "wisla-plock": ["#0000ff", null],
  "wisla-krakow": ["#ff0000", null],
  "gks-katowice": ["#ffee00|vertical-stripes|#222222", null],
  "wieczysta-krakow": ["#ffee00|vertical-stripes|#000000", null],
  "polonia-warszawa": ["#000000", null],
  "ruch-chorzow": ["#0000ff", null],
  "arka-gdynia": ["#ffff00", null],
  "miedz-legnica": ["#0000ff", null],
  "lks-lodz": ["#ffffff|center-stripe|#ff0000", null],
  "lks-nieciecza": ["#ff6600", null],
  "polonia-bytom": ["#0000ff|vertical-stripes|#ff0000", null],
  "podbeskidzie-bielsko-biala": ["#ffffff", null],
  "odra-opole": ["#0000ff|vertical-stripes|#ff0000", null],
  "pogon-grodzisk-mazowiecki": ["#ffffff|vertical-stripes|#ee0000", null],
  "stal-mielec": ["#ffffff|vertical-stripes|#0000ff", null],
  "puszcza-niepolomice": ["#ffffff|||#000000", null],
  "chrobry-glogow": ["#ff5500|vertical-stripes|#000000", null],
  "warta-poznan": ["#008000|||#004300", null],
  "unia-skierniewice": ["#000030", null],
  "lechia-gdansk": ["#ffffff|hoops|#008000", null],
  "stal-rzeszow": ["#ffffff", null],
  "pogon-siedlce": ["#ffffff", null],
  brighton: ["#0e3bd1|vertical-stripes|#ffffff", "england"],
  "borussia-dortmund": ["#ffe300", "germany"],
  benfica: ["#fe0000", "portugal"],
  porto: ["#ffffff|vertical-stripes|#0022ee", "portugal"],
  ajax: ["#ffffff|center-stripe|#e30613", "netherlands"],
  psv: ["#ffffff|vertical-stripes|#ee0000", "netherlands"],
  feyenoord: ["#ff0000|halves|#ffffff", "netherlands"],
  celtic: ["#ffffff|hoops|#00804a", "scotland"],
  "club-brugge": ["#0080ff|vertical-stripes|#000000", "belgium"],
  "red-bull-salzburg": ["#ffffff", "austria"],
  "rc-lens": ["#ffee00", "france"],
  besiktas: ["#ffffff", "turkey"],
  bologna: ["#0a0a3c|vertical-stripes|#cc0000", "italy"],
  udinese: ["#ffffff|vertical-stripes|#000000", "italy"],
  lecce: ["#ffff00|vertical-stripes|#ff0000", "italy"],
  genoa: ["#ad1919|halves|#00213f", "italy"],
  augsburg: ["#ede6dc", "germany"],
  "mainz-05": ["#ff0000", "germany"],
  "stade-rennais": ["#ff0000", "france"],
  "krc-genk": ["#007aff", "belgium"],
  "fc-kobenhavn": ["#ffffff", "denmark"],
  "norwich-city": ["#ffff00", "england"],
  cagliari: ["#ad0c21|halves|#03214a", "italy"],
  "vfl-wolfsburg": ["#1a3a2f", "germany"],
};

export const CLUB_VISUALS: Readonly<Record<string, ClubVisual>> = Object.fromEntries(
  Object.entries(VISUALS).map(([clubId, [home, country]]) => {
    return [
      clubId,
      {
        crest: `/crests/${clubId}.${PNG_CRESTS.includes(` ${clubId} `) ? "png" : "svg"}`,
        homeKit: kit(home),
        ...(country ? { country } : {}),
      },
    ];
  })
);

const ALL_CLUBS = [...CLUBS, ...FIRST_DIVISION, ...FOREIGN_CLUBS];

/** The visual record of a club, or undefined for an id outside the sixty
 * (an offer's source club is a name, not an id, and can be a stranger). */
export const clubVisual = (clubId: string | null): ClubVisual | undefined =>
  CLUB_VISUALS[clubId ?? ""];

/**
 * Resolves the name an offer or the HUD carries (a full club name or the
 * short name the league table uses) to a club id, or null when the name is
 * not one of the sixty. Used to find a kit or crest without copying the
 * catalogue into the UI.
 */
export const clubIdForName = (name: string): string | null => {
  const trimmed = name.trim();
  const match = ALL_CLUBS.find(
    (club) => club.name === trimmed || ("shortName" in club && club.shortName === trimmed)
  );
  return match ? match.clubId : null;
};

import type { EuropeanCup, EuropeanStage } from "../data/types";

/** Player-facing names for the three cup codes. Polish, like the rest of the
 * UI layer - the codes themselves (LM/LE/LK) stay data, not identifiers. */
export const EUROPEAN_CUP_NAMES: Record<EuropeanCup, string> = {
  LM: "Liga Mistrzów",
  LE: "Liga Europy",
  LK: "Liga Konferencji",
};

/** "Kwalifikacje" takes the genitive: "Liga Mistrzów" -> "Ligi Mistrzów".
 * Only the first word inflects; the rest of each name is already genitive. */
export const europeanCupGenitive = (cup: EuropeanCup): string =>
  EUROPEAN_CUP_NAMES[cup].replace(/^Liga/, "Ligi");

/** Competition logos shipped under `public/competitions/`. The text name
 * always sits beside them, so the logo is decorative (`alt=""`). */
export const EUROPEAN_CUP_LOGOS: Record<EuropeanCup, string> = {
  LM: "/competitions/ucl.svg",
  LE: "/competitions/uel.svg",
  LK: "/competitions/uecl.svg",
};

export const LEAGUE_LOGO = "/competitions/ekstraklasa.svg";

/** Player-facing label for how far a season's own campaign went. */
export const EUROPEAN_STAGE_LABELS: Record<EuropeanStage, string> = {
  qualifying: "odpadł w eliminacjach",
  league: "faza ligowa",
  knockout: "faza pucharowa",
};

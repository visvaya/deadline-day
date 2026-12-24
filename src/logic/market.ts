import type { Formation, Market, PositionCode } from "../data/types";
import { POSITION_WEIGHTS } from "../data/balance";
import { POSITION_QUALITY_WEIGHT_SHIFT } from "../data/market-reaction";
import { RYNEK_OPIS } from "../data/market-states";
import type { PositionQuality, PositionRating } from "./position-quality";
import { pick, type Rng } from "./rng";

/** Mirrors prototype's losujRynek :120-127, now over the formation's own
 * positions. Codes the formation does not use are filled with "spokoj"
 * rather than left undefined, so every read stays total and no caller needs
 * a fallback. They are never drawn from: pickMarketPosition walks the same
 * formation. */
export const rollMarket = (rng: Rng, formation: Formation): Market => {
  const r = {} as Market;
  for (const kod of Object.keys(POSITION_WEIGHTS) as PositionCode[]) r[kod] = "spokoj";
  formation.pozycje.forEach((t) => {
    const x = rng.next();
    r[t.kod] = x < 0.28 ? "obfity" : x < 0.72 ? "spokoj" : "pusty";
  });
  return r;
};

/** How much the club needs a position, by its quality label. */
const QUALITY_NEED: Record<PositionQuality, number> = { słaba: 1, średnia: 0, dobra: -1 };

/** Mirrors prototype's losujPozycjeZRynku :129-136, weighted by the squad's
 * need as well: a needed position draws more buying cards and fewer bids for
 * its players. One rng.next() call. */
export const pickMarketPosition = (
  rng: Rng,
  rynek: Market,
  positions: readonly PositionRating[],
  kierunek: "kupno" | "sprzedaz"
): PositionCode => {
  const buying = kierunek === "kupno";
  const pula: PositionCode[] = [];
  positions.forEach(({ position, quality }) => {
    const w = RYNEK_OPIS[rynek[position]][buying ? "wagaKupno" : "wagaSprzedaz"];
    const need = QUALITY_NEED[quality] * (buying ? 1 : -1);
    const copies = Math.round(w * (1 + need * POSITION_QUALITY_WEIGHT_SHIFT) * 10);
    for (let i = 0; i < copies; i++) pula.push(position);
  });
  return pick(rng, pula);
};

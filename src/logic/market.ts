import type { Formation, Market, PositionCode } from "../data/types";
import { POSITION_WEIGHTS } from "../data/balance";
import { RYNEK_OPIS } from "../data/market-states";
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

/** Mirrors prototype's losujPozycjeZRynku :129-136. One rng.next() call. */
export const pickMarketPosition = (
  rng: Rng,
  rynek: Market,
  formation: Formation,
  kierunek: "kupno" | "sprzedaz"
): PositionCode => {
  const pula: PositionCode[] = [];
  formation.pozycje.forEach((t) => {
    const w = RYNEK_OPIS[rynek[t.kod]][kierunek === "kupno" ? "wagaKupno" : "wagaSprzedaz"];
    for (let i = 0; i < Math.round(w * 10); i++) pula.push(t.kod);
  });
  return pick(rng, pula);
};

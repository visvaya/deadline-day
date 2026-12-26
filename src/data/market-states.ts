import type { MarketState } from "./types";

export const RYNEK_OPIS: Record<
  MarketState,
  { znak: string; mnoznikCeny: number; wagaKupno: number; wagaSprzedaz: number }
> = {
  obfity: { znak: "▼", mnoznikCeny: 0.78, wagaKupno: 3.2, wagaSprzedaz: 0.4 },
  spokoj: { znak: "=", mnoznikCeny: 1.0, wagaKupno: 1.4, wagaSprzedaz: 1.0 },
  pusty: { znak: "▲", mnoznikCeny: 1.4, wagaKupno: 0.4, wagaSprzedaz: 2.6 },
};

/**
 * How the market reacts to the squad and its cash (spec 5). A file of its own
 * because balance.ts is at its size cap.
 */

/** How far a position's quality label moves its weight in the card's position
 * draw, on top of the market's own weights. Buying cards: a weak position
 * ×(1 + shift), a good one ×(1 - shift). Sales and extensions: reversed. */
export const POSITION_QUALITY_WEIGHT_SHIFT = 0.5;

/** The type shares of a normal card and of a window's last card, in draw order
 * (brief 5.3). A type that cannot be dealt is left out and the rest scale up. */
export const OFFER_TYPE_WEIGHTS = {
  regular: [
    ["KUPNO", 0.4],
    ["SPRZEDAZ", 0.28],
    ["PRZEDLUZENIE", 0.17],
    ["WOLNY", 0.15],
  ],
  last: [
    ["KUPNO", 0.3],
    ["SPRZEDAZ", 0.21],
    ["PRZEDLUZENIE", 0.1275],
    ["WOLNY", 0.1125],
    ["PANIC", 0.25],
  ],
} as const;

/** A purchase dropped for lack of money gives way to a sale or an extension,
 * or with this chance to a free agent. */
export const FREE_AGENT_INSTEAD_CHANCE = { regular: 0.1, last: 0.055 } as const;

/** The most free agents may be of the cards dealt, however many purchases are
 * dropped (owner, 2026-12-23). A ceiling, not a target. */
export const FREE_AGENT_CAP = { regular: 0.2, last: 0.15 } as const;

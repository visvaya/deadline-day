/**
 * How the market reacts to the squad and its cash (spec 5). A file of its own
 * because balance.ts is at its size cap.
 */

/** How far a position's quality label moves its weight in the card's position
 * draw, on top of the market's own weights. Buying cards: a weak position
 * ×(1 + shift), a good one ×(1 - shift). Sales and extensions: reversed. */
export const POSITION_QUALITY_WEIGHT_SHIFT = 0.5;

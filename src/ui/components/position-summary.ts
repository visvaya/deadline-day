import { pluralPl } from "../../logic/format";

/**
 * The two things worth knowing about a position before opening anything: how
 * many bodies are on it, and whether it is in good shape.
 *
 * Shared by the offer card's preview block and the reports drawer, so the
 * same position cannot be described one way on the card and another in the
 * drawer that opens from it.
 *
 * Visible OVR only, so neither opens a channel of its own.
 */

export { positionQuality } from "../../logic/position-quality";

/**
 * Counts, and nothing else - arithmetic anyone can check against the tiles.
 *
 * The block used to lead with a judgement ("słabszy punkt kadry") which never
 * said what it was measuring against, so the reader could not tell whether it
 * meant weak in the league, weak for us, or weak for this offer. The
 * judgement now has a line of its own.
 */
export const positionDepth = (starterCount: number, benchCount: number): string =>
  [
    pluralPl(starterCount, ["podstawowy", "podstawowych", "podstawowych"]),
    pluralPl(benchCount, ["zmiennik", "zmienników", "zmienników"]),
  ].join(" · ");

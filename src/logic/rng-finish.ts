import type { GameState } from "../data/types";
import type { Rng } from "./rng";

/**
 * The single place a dispatch's rng position and draw tally are written back.
 *
 * `initialDraws` is the count the dispatch STARTED from, never a tally that
 * has already been added to: `rng` is created fresh per dispatch and counts
 * only its own calls, so adding the two once is the whole arithmetic. Doing
 * it anywhere else - or twice - would silently inflate the counter, and
 * nothing downstream would notice, because nothing reads it back.
 */
export const finishRng = (next: GameState, rng: Rng, initialDraws: number): GameState => ({
  ...next,
  rngState: rng.state(),
  rngDrawCount: initialDraws + rng.draws(),
});

/**
 * `finishRng` for the two call sites that route through `decide`, whose
 * defensive paths hand `base` back untouched. Callers rely on getting the
 * very same object - `finishRng` would return a deep-equal copy and quietly
 * break that contract - so identity has to be preserved rather than wrapped.
 *
 * The assertion is what makes that safe to rely on. "decide returns `base`
 * itself if and only if it drew nothing" is a convention held by the early
 * returns at the top of `decide` and enforced by nothing: they sit above the
 * first `rng.next()` today, but a defensive return added below one would
 * hand back `base` after drawing, and the draw would vanish from the tally
 * without anything noticing. Cheap to check, and the alternative is a silent
 * wrong number in exactly the diff the counter exists to explain.
 */
export const finishDecision = (base: GameState, next: GameState, rng: Rng): GameState => {
  if (next !== base) return finishRng(next, rng, base.rngDrawCount);
  if (rng.draws() !== 0) {
    throw new Error("decide returned the base state after drawing from rng");
  }
  return base;
};

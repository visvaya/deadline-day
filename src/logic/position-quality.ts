import type { Formation, Player, PositionCode } from "../data/types";
import { startingXi, substitutes } from "./squad";

export type PositionQuality = "dobra" | "średnia" | "słaba";

/**
 * Whether the position is in good shape, in one word.
 *
 * Two factors, scored 0-2 each, because a position fails in two different
 * ways and one number would hide which:
 *
 * - the starters, their average over every slot the formation puts on the
 *   position, against the mean of our own XI. Not against the league: the
 *   question is whether the position drags the team down relative to the rest
 *   of it, which is the thing the player can act on. A position short of a
 *   starter scores nothing: averaging only those present would rate one good
 *   player on three slots above three weak ones.
 * - the cover behind them - how many, and how far the drop-off. European
 *   football raises what counts as enough, because squadRatings weights the
 *   bench more heavily when there is a campaign to play (see benchWeight).
 */
export const positionQuality = (
  squad: readonly Player[],
  formation: Formation,
  position: PositionCode,
  inEurope: boolean
): PositionQuality => {
  const xi = startingXi(squad, formation);
  const onPosition = xi.filter((player) => player.poz === position);
  const bench = substitutes(squad, formation).filter((player) => player.poz === position);
  const slots = formation.pozycje.find((slot) => slot.kod === position)?.xi ?? 1;
  const starterAverage =
    onPosition.length < slots ? null : onPosition.reduce((total, p) => total + p.ovr, 0) / slots;

  const average = xi.length ? xi.reduce((total, p) => total + p.ovr, 0) / xi.length : 0;
  const starterPoints =
    starterAverage === null
      ? 0
      : starterAverage - average >= 2
        ? 2
        : starterAverage - average >= -3
          ? 1
          : 0;

  // Cover wanted scales with how many slots the formation puts on this
  // position. Flat until 2026-09-03, which read two ways at once: three
  // centre-backs in 5-3-2 with a single reserve scored full marks, while one
  // goalkeeper with two scored the same - one is thin cover for three slots,
  // the other is a third keeper nobody needs.
  //
  // Sub-linear on purpose. One reserve per slot is not how squads are built:
  // a back three carries four or five centre-backs, not six. Halving keeps
  // today's answer exactly for every single-slot position (1, or 2 in
  // Europe) and only moves the multi-slot ones, which is where the fault was.
  //
  // FormationSlot.kadra is not the source, though it looks like one: def()
  // sets it to xi + 1 for every position, so it carries the same flatness
  // this fixes. Changing that would resize generated squads and belongs to
  // whoever wants per-position squad sizes.
  const wanted = Math.ceil(slots / 2) + (inEurope ? 1 : 0);
  const best = bench.length ? Math.max(...bench.map((p) => p.ovr)) : null;
  // Cover is measured from the best starter, not the average: it asks how far
  // the level falls when a reserve steps in for him.
  const dropOff =
    onPosition.length && best !== null
      ? Math.max(...onPosition.map((p) => p.ovr)) - best
      : Infinity;
  const depthPoints = bench.length === 0 ? 0 : bench.length < wanted || dropOff > 10 ? 1 : 2;

  const total = starterPoints + depthPoints;
  return total >= 3 ? "dobra" : total >= 2 ? "średnia" : "słaba";
};

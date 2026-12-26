import type { Formation, Player } from "../../data/types";
import { pluralPl } from "../../logic/format";
import { bySquadPriority } from "../../logic/squad";

/**
 * What is worth knowing about a position before opening anything: how many
 * bodies are on it, whether it is in good shape, and where a player stands in
 * its queue.
 *
 * Shared by the offer card's preview block and the reports drawer, so the
 * same position cannot be described one way on the card and another in the
 * drawer that opens from it.
 *
 * Depth and quality read visible OVR only; the queue follows bySquadPriority
 * (visible OVR, age and name, the id only as a tie-break). None reads the
 * ceiling, so none opens a channel of its own.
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

/** As many as a position can hold: one planned substitute and SQUAD_BENCH_BUFFER. */
const SUBSTITUTE_ORDER = ["pierwszy", "drugi", "trzeci", "czwarty", "piąty"];

/**
 * The player's place in the queue for his position, whether he is in the squad
 * or only offered. It follows the order that picks the eleven, so equal
 * ratings are settled the same way here and on the pitch.
 */
export const positionRole = (
  player: Player,
  squad: readonly Player[],
  formation: Formation
): string => {
  const queue = [
    ...squad.filter((other) => other.poz === player.poz && other.id !== player.id),
    player,
  ].sort(bySquadPriority);
  const slots = formation.pozycje.find((slot) => slot.kod === player.poz)?.xi ?? 0;
  const place = queue.indexOf(player) - slots;
  return place < 0 ? "podstawowy" : `${SUBSTITUTE_ORDER[place] ?? "kolejny"} zmiennik`;
};

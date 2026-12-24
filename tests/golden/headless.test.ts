import { join } from "node:path";

import { describe, expect, test } from "vitest";

import { formatTrace } from "../../src/logic/trace-format";
import { playGoldenV1Replay } from "./headless";
import { scenarios } from "./scenarios";

/**
 * Proves the pure reducer reproduces the traces recorded in tests/golden/traces,
 * bit-identically. Trace comparison goes through toMatchFileSnapshot, so a
 * deliberate balance change can be re-baselined with `vitest -u` - the diff it
 * produces must be explained in the commit that follows
 * (docs/decisions/golden-master.md).
 * Replay files (seed/akcje) are separate, permanent inputs and are never
 * touched by `-u`.
 *
 * The thirteen `.replay.json` files stay v1 (Task 6F): the format of the
 * removed difficulty draw, and playGoldenV1Replay is the adapter that plays
 * their recorded decisions through the club the scenario now names instead.
 * See scenarios.ts for the scenario -> clubId table.
 */

/**
 * Scenarios whose coverage predicate a balance or engine change invalidated
 * for THIS SEED, with the evidence that the path itself is still reachable.
 *
 * These seeds stopped landing in a world that satisfies their predicate
 * because something upstream shifted the seed-to-world mapping - not because
 * the code path died. Restoring coverage needs new seeds, and searching for
 * them now would be wasted work: chapter 8.3 re-records all thirteen replays
 * as v2 at step 8b anyway (just before calibration, step 9), once new seeds are chosen deliberately for
 * coverage. So the loss is pinned rather than papered over, in the same idiom
 * as EXPECTED_TRACE_DIGEST: the assertion below passes for EXACTLY this list,
 * and breaks both ways - a scenario losing coverage that isn't listed fails,
 * and one recovering that IS listed fails too, so the list cannot rot into a
 * silent exemption.
 *
 * The share is over 400 seeds swept per scenario under its own policy and
 * (as of Task 6F) its own clubId, measuring the predicate itself rather than
 * a proxy for it.
 *
 * This list is a loose end owned by step 8b and must be empty when the v2
 * replays are recorded.
 */
const COVERAGE_LOST_TO_ACTIVATION: ReadonlyMap<string, string> = new Map([
  // Rare even before activation: a future re-record has to search for this one
  // deliberately, not stumble on it.
  ["sami-gotowi", "FLOP headline: reachable in 0.8% of swept seeds"],
  ["same-mlode", "PRZELOM headline: reachable in 44.5% of swept seeds"],
]);

describe("golden traces via the pure reducer", () => {
  for (const scenario of scenarios) {
    test(
      scenario.slug,
      async () => {
        const { replay, result, recordedCount } = playGoldenV1Replay(scenario);
        // The adapter ignores only the leading START:<difficulty> token; the
        // rest of the recorded decisions must reproduce exactly, unchanged by
        // which club actually played them. Only the recorded prefix is
        // pinned here - see playGoldenV1Replay's comment on recordedCount:
        // the shifted RNG cascade (category 3) and the fixture reorder
        // (category 4) can move relegation timing, so a tenure may now need
        // decisions beyond what was ever recorded (a scenario's own policy
        // fills those in) or may end before the recording is exhausted.
        expect(result.akcje.slice(0, recordedCount)).toEqual(
          replay.akcje.slice(1, 1 + recordedCount)
        );
        // A replay can still run to the end and yet stop proving what it was
        // recorded to prove: the scenario's own predicate is what makes it a
        // regression input rather than an arbitrary sequence of clicks. Left
        // unchecked here, a balance change could drain a scenario of its
        // coverage while the snapshot happily re-baselined around the loss.
        // Deliberately BEFORE the snapshot, so `vitest -u` cannot accept a
        // trace that no longer covers its case.
        const lostToActivation = COVERAGE_LOST_TO_ACTIVATION.get(scenario.slug);
        expect(
          scenario.coverage(result.events),
          lostToActivation === undefined
            ? `${scenario.slug} no longer satisfies its declared golden coverage`
            : `${scenario.slug} satisfies its coverage again (${lostToActivation}) - drop it from COVERAGE_LOST_TO_ACTIVATION`
        ).toBe(lostToActivation === undefined);
        await expect(formatTrace(result.events)).toMatchFileSnapshot(
          join("traces", `${scenario.slug}.trace.txt`)
        );
      },
      10_000
    );
  }
});

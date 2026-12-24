# Golden master: replay formats, engine revision and the frozen career baseline

Read this before you touch `tests/golden/`, `src/logic/engine-version.ts` (`ENGINE_REVISION`), `pnpm golden:*`, the replay format in the archive or `CareerBaseline`.

## Corpus

`tests/golden/` holds games chosen for coverage criteria, not for their number. Each one is a pair of `.replay.json` (durable input) and `.trace.txt` (a reproducible trace of the game state). `pnpm test` replays all of them through the pure `gameReducer` (headless, no DOM) and compares them bit for bit.

Golden files are never regenerated just to make a test pass. Regeneration (`pnpm golden:retrace`, `pnpm golden:record`) requires reading the diff and explaining every category of difference in the commit.

## Two replay formats (since 2026-09-14)

- **`ReplayV2`** (`src/ui/game-archive.ts`) is the current shape that the runtime and the archive produce: `{seed, clubId, manager, actions, engineVersion}`. `engineVersion` is always the actual `ENGINE_REVISION` at the moment of recording (`src/logic/engine-version.ts`), never a literal constant.
- **The `.replay.json` files in `tests/golden/` deliberately stay in the transitional v1 format**: `{seed, poziom, akcje, engineVersion: "reducer-v1"}`. The migration to the club model changed the runtime, not the corpus. `tests/golden/headless.ts` recognises `"reducer-v1"` literally and replays such a file through an adapter (`playGoldenV1Replay`) that skips the first step (`START:<poziom>`) and plays through the club assigned to the scenario in `tests/golden/scenarios.ts`, because v1 does not record the club.
- **The adapter does not replay the recording faithfully.** The removed club draw shifted the RNG cascade, and the fixture order no longer depended on the `CLUBS` literal, so a tenure may today last longer or shorter than the recorded one. When the recorded decisions run out, the adapter draws further ones from the scenario policy (`scenario.policy`); when the tenure ends earlier, the rest of the recording stays unused. Only the **used prefix** of the recorded decisions (`recordedCount`) is compared with the replay; decisions drawn from the policy are pinned only by `.trace.txt`, which covers the whole game.
- **Re-recorded v1 files (2026-12-24).** The squad-reactive market ended the coverage of `latwy-pas` and `sredni-wykupiony` on their old seeds. Both were recorded again in the same v1 format, on the first seed from the scenario's own that meets its coverage.
- **v2 recording.** `pnpm golden:record` can already write v2, but nobody runs it before step 8b of spec 4 (recording v2 just before the calibration from step 9, decision of 2026-09-23). Until then the traces remain the only full record of a game, and the v1 `.replay.json` is not a full record of the game that the trace describes.

## `ENGINE_REVISION`

The current value lives in `src/logic/engine-version.ts` and is pinned by `tests/golden/engine-revision.test.ts`; do not copy it into notes, because it goes stale with every retrace. It is bumped with every change that shifts the RNG cascade or the engine behaviour in the traces, and the commit with the retrace explains why the difference is intended and not a regression. The value goes into saves: an autosave with a different revision is rejected today (`docs/decisions/autosave.md`).

## `CareerBaseline`

Frozen once, at `START_CAREER`, and never recalculated. `buildCareerBaseline(clubId)` (`src/logic/career-baseline.ts`) carries `advantageScore`, `tenureHandicap`, `legacyHandicap` and the first European cup; the verdict and the epilogue read those fields from the frozen state, not from a new call. The save guard checks that the stored baseline matches `buildCareerBaseline` for the current `ENGINE_REVISION`; otherwise the read is rejected (`discarded`).

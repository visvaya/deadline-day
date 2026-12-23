import type { GameState, ReportPeriod, ReportWindow } from "../data/types";

/** Current season number, for PRZEDLUZENIE eligibility and stamping
 * wKlubieOd/kontraktOd. Only meaningful while faza is "okno". */
export const currentSeason = (state: Pick<GameState, "kroki" | "krok">): number => {
  const k = state.kroki[state.krok];
  return k && k.typ === "okno" ? k.sezon : 0;
};

/**
 * The report period for the current game state - the single mapping from the
 * Polish schedule (`tura: "lato" | "zima"`) onto the report vocabulary.
 *
 * Exported because the squad review reads it too. A second copy in the UI
 * would drift the first time the schedule changes, and the drift would be
 * silent: reports would simply come from the wrong window.
 *
 * Outside an `okno` step there is no window, and season 0 is the marker for
 * that. Every caller so far is inside one; tests/logic/squad-reports.test.ts
 * turns that into an assertion rather than an assumption.
 */
export const reportPeriod = (state: Pick<GameState, "kroki" | "krok">): ReportPeriod => {
  const k = state.kroki[state.krok];
  if (!k || k.typ !== "okno") return { season: 0, window: "summer" };
  const window: ReportWindow = k.tura === "lato" ? "summer" : "winter";
  return { season: k.sezon, window };
};

import { writeFileSync } from "node:fs";

import { MATCH_BASE_GOALS, MATCH_HOME_ADVANTAGE } from "../src/data/balance";
import { renderTable, type TableFormat } from "./balance-report";
import { parseFlags } from "./cli-args";
import { calibratedLambdaFit } from "./match-engine-audit-core";
import {
  ALL_SEASONS,
  CALIBRATION_WINDOW,
  PANDEMIC_SEASON,
  matchOutcomeReferenceFrom,
  readPinnedResults,
  summarizeMatchOutcomeReference,
  type MatchOutcomeSeasonReference,
} from "./match-engine-audit-reference";
import { mean, sampleStandardDeviation } from "./stats";

/**
 * Says what each candidate window of real seasons would imply, WITHOUT moving
 * the one the engine is calibrated against.
 *
 * The eight-season window was never a measurement result: until 2026-08-26 it
 * was simply whatever the old parser managed to read. The data now covers ten
 * seasons, so the range of the data and the range of the calibration are two
 * separate questions. This tool answers the second one in numbers.
 *
 * On 2026-08-28 the product owner answered it: the window is nine seasons,
 * everything but the pandemic one. The tool keeps reporting all three,
 * including the retired eight-season range, so that reverting the decision
 * costs a command rather than an archaeology session.
 *
 * A report nobody can regenerate is a screenshot, which is why this is a
 * command and not a note.
 */

type Cli = { md: string | null };

const KNOWN_FLAGS = ["--md"];

/** Frozen decision 5: |z| > 2 is described as an outlier, |z| <= 2 is not. */
const OUTLIER_Z = 2;

const fixed = (value: number, digits: number): string => value.toFixed(digits);
const percent = (fraction: number): string => `${fixed(fraction * 100, 2)}%`;

type Window = { label: string; seasons: readonly string[] };

const RETIRED_WINDOW: readonly string[] = ALL_SEASONS.filter(
  (season) => season !== PANDEMIC_SEASON && season !== "2015/16"
);

const windowsToCompare = (): Window[] => [
  {
    label: `nine seasons (calibration window, without ${PANDEMIC_SEASON})`,
    seasons: CALIBRATION_WINDOW,
  },
  { label: "ten seasons (all data)", seasons: ALL_SEASONS },
  { label: "eight seasons (window until 2026-08-28)", seasons: RETIRED_WINDOW },
];

const windowTable = (
  windows: readonly { window: Window; reference: readonly MatchOutcomeSeasonReference[] }[],
  format: TableFormat
): string =>
  renderTable(
    [
      "window",
      "seasons",
      "matches",
      "goals/match",
      "home goals",
      "away goals",
      "home wins",
      "draws",
      "away wins",
      "home advantage (pts/match)",
    ],
    windows.map(({ window, reference }) => {
      const summary = summarizeMatchOutcomeReference(reference);
      return [
        window.label,
        String(summary.seasons),
        String(summary.matches),
        fixed(summary.pooled.goalsPerMatch, 4),
        fixed(summary.pooled.homeGoalsPerMatch, 4),
        fixed(summary.pooled.awayGoalsPerMatch, 4),
        percent(summary.pooled.homeWinRate),
        percent(summary.pooled.drawRate),
        percent(summary.pooled.awayWinRate),
        fixed(summary.pooled.homePointAdvantage, 4),
      ];
    }),
    format
  );

/** Full precision on purpose: these are values somebody would paste. */
const constantsBlock = (
  windows: readonly { window: Window; reference: readonly MatchOutcomeSeasonReference[] }[]
): string =>
  windows
    .flatMap(({ window, reference }) => {
      const fit = calibratedLambdaFit(reference);
      return [
        `${window.label}:`,
        `  MATCH_BASE_GOALS     = ${fit.impliedConstants.baseGoals}`,
        `  MATCH_HOME_ADVANTAGE = ${fit.impliedConstants.homeAdvantage}`,
        "",
      ];
    })
    .join("\n");

const seasonTable = (
  reference: readonly MatchOutcomeSeasonReference[],
  format: TableFormat
): string =>
  renderTable(
    [
      "season",
      "matches",
      "goals/match",
      "home wins",
      "draws",
      "away wins",
      "home advantage (pts/match)",
      "0:0",
      "1:0",
      "0:1",
      "1:1",
    ],
    reference.map((season) => [
      season.season,
      String(season.matches),
      fixed(season.goals / season.matches, 3),
      percent(season.homeWins / season.matches),
      percent(season.draws / season.matches),
      percent(season.awayWins / season.matches),
      fixed((3 * (season.homeWins - season.awayWins)) / season.matches, 3),
      String(season.scorelines.zeroZero),
      String(season.scorelines.oneZero),
      String(season.scorelines.zeroOne),
      String(season.scorelines.oneOne),
    ]),
    format
  );

const homeAdvantage = (season: MatchOutcomeSeasonReference): number =>
  (3 * (season.homeWins - season.awayWins)) / season.matches;

const pandemicDiagnostics = (reference: readonly MatchOutcomeSeasonReference[]): string => {
  const pandemic = reference.find((season) => season.season === PANDEMIC_SEASON);
  if (!pandemic) throw new Error(`No ${PANDEMIC_SEASON} season in the pinned results`);
  const others = reference.filter((season) => season.season !== PANDEMIC_SEASON).map(homeAdvantage);
  const average = mean(others);
  const spread = sampleStandardDeviation(others);
  const z = (homeAdvantage(pandemic) - average) / spread;
  const verdict = Math.abs(z) > OUTLIER_Z ? "is an outlier" : "is not an outlier";
  return [
    `- home advantage in ${PANDEMIC_SEASON}: **${fixed(homeAdvantage(pandemic), 4)}** pts/match`,
    `- mean of the other nine seasons: **${fixed(average, 4)}** pts/match`,
    `- standard deviation between those seasons: **${fixed(spread, 4)}**`,
    `- **z = ${fixed(z, 2)}**; at the threshold |z| > ${OUTLIER_Z} the season **${verdict}**`,
  ].join("\n");
};

const calibrationDrift = (): string => {
  const fit = calibratedLambdaFit(
    matchOutcomeReferenceFrom(readPinnedResults(), CALIBRATION_WINDOW)
  );
  const rows: [string, number, number][] = [
    ["MATCH_BASE_GOALS", MATCH_BASE_GOALS, fit.impliedConstants.baseGoals],
    ["MATCH_HOME_ADVANTAGE", MATCH_HOME_ADVANTAGE, fit.impliedConstants.homeAdvantage],
  ];
  return rows
    .map(([name, current, implied]) => {
      const relative = Math.abs(implied - current) / current;
      return `- \`${name}\`: in \`balance.ts\` ${current}, implied ${implied}; relative difference ${relative.toExponential(2)}`;
    })
    .join("\n");
};

const renderReport = (format: TableFormat): string => {
  const rows = readPinnedResults();
  const windows = windowsToCompare().map((window) => ({
    window,
    reference: matchOutcomeReferenceFrom(rows, window.seasons),
  }));
  const everySeason = matchOutcomeReferenceFrom(rows, ALL_SEASONS);

  return [
    `# Calibration windows and season diagnostics – ${new Date().toISOString().slice(0, 10)}`,
    "",
    "Reproduction: `pnpm audit:outcome-windows --md <file>`. All numbers are computed from `scripts/data/ekstraklasa-results.csv` (2944 matches, ten seasons), not copied.",
    "",
    "## 1. Three windows",
    "",
    windowTable(windows, format),
    "",
    "Constants implied by each window, with the same arithmetic as `calibratedLambdaFit`:",
    "",
    "```",
    constantsBlock(windows).trimEnd(),
    "```",
    "",
    "**The calibration window has stood on nine seasons since 2026-08-28.** This report says what the other two would give; the command itself changes nothing, and every change of window belongs to the product owner and entails recomputing both lambdas.",
    "",
    "## 2. Ten seasons one by one",
    "",
    seasonTable(everySeason, format),
    "",
    `## 3. Is ${PANDEMIC_SEASON} an outlier?`,
    "",
    pandemicDiagnostics(everySeason),
    "",
    "Reporting rule, binding for a future study of result dependence: **the main result is always computed on all ten seasons**, and the nine seasons without the pandemic one are a **sensitivity analysis described in advance**, never the main result. Both are reported together, whichever turns out more favourable. This number is a premise for discussing the pandemic regime, not an automatic exclusion, and it is not a basis for fitting any model of result dependence.",
    "",
    "## 4. Do the constants keep up with the window?",
    "",
    calibrationDrift(),
    "",
    "The calibration window was **widened to nine seasons on 2026-08-28**, and the constants in `balance.ts` were rewritten to the values it implies. From then on this section is a fixed-point test: fitting to the same window must return the same constants. A difference of the order of 1e-15 is a double-precision residue from the round trip fit → paste the constant → fit again, that is the last two bits of the number. Anything larger means that the constant and the window have drifted apart.",
    "",
    "The aggregates of the **retired** eight-season window (2408 matches, 6425 goals, 3622 home goals, 2803 away goals) had earlier been pinned by a test and came out identical after the parser fix, so it is known that the defect never touched the data to which the constants were then fitted. Widening the window was therefore a decision, not a fix.",
  ].join("\n");
};

const main = (): void => {
  const flags = parseFlags(process.argv.slice(2), KNOWN_FLAGS);
  const cli: Cli = { md: flags.get("--md") ?? null };
  process.stdout.write(`${renderReport("ascii")}\n`);
  if (cli.md) {
    writeFileSync(cli.md, `${renderReport("markdown")}\n`, "utf8");
    process.stdout.write(`\nReport written: ${cli.md}\n`);
  }
};

main();

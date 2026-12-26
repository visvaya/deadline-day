import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

import {
  BOARD_REINVESTMENT_RATE,
  INITIAL_BUDGET_SHARE,
  LEGACY_KASA,
  LEGACY_WARTOSC_KADRY,
  MIN_INITIAL_BUDGET,
  USEFUL_UPGRADE_OVR_DELTA,
  VERDICT_KASA,
} from "../src/data/balance";
import { clubIdForShortName } from "../src/data/clubs";
import { ENGINE_REVISION } from "../src/logic/engine-version";
import { openingBudgetComponentsForClub } from "../src/logic/opening-budget";
import { representativeUsefulPurchaseCost } from "../src/logic/opening-budget-model";
import { ACTIVE_CLUBS } from "./balance-cli";
import { parseFlags } from "./cli-args";
import {
  BACKED_CLUBS,
  CASH_DRIFT_TOLERANCE,
  EUROPEAN_STARTER_CLUBS,
  EXPECTED_FLOOR_CLUBS,
  LEGACY_TOLERANCE,
  MONEY_SCALE_TOLERANCE,
  REPORT_SCHEMA_VERSION,
  attributeRng,
  cashAtHandoverPerCareer,
  cashDrift,
  legacyMultiplierCandidate,
  legacyUnit,
  moneyScaleGate,
  parseCareerDump,
  parseSeasonDump,
  playability,
  pooledMedian,
  type CareerRow,
  type Gate,
  type SeasonRow,
} from "./opening-budget-activation-report-core";
import { readSnapshotCareer, validateSnapshot } from "./opening-budget-rng-snapshot";
import { median } from "./stats";

/**
 * The acceptance report for the opening-budget activation: reads the dumps a
 * measurement run produced, checks them against the criteria of the plan of
 * 2026-09-12, and writes down what it found.
 *
 * Simulates nothing. Every figure in the note comes from a file that is kept,
 * so a claim can always be chased back to the run that produced it. The one
 * exception is the cost of a representative useful upgrade, which is a closed
 * form of the club's rating rather than an observation - it is read from the
 * same module the game reads, never transcribed.
 *
 * Exit code 2 is a criterion that was measured and not met. Exit code 1 is an
 * input that could not be read, or a `--require-feasible` run whose inputs
 * were incomplete. Code 0 means the measurement was taken.
 */

/** The thirteen policies the activation's active cohort is measured on -
 * the same set, in the same order, as the pinned baseline. */
const ACTIVE_POLICIES = [
  "youngOnly",
  "primeOnly",
  "veteranOnly",
  "youngOnlyBuy",
  "primeOnlyBuy",
  "veteranOnlyBuy",
  "youngBuySellAlways",
  "alwaysTake",
  "alwaysHaggle",
  "stallThenTake",
  "depthFirst",
  "analystEdgeBuy",
  "mixed",
] as const;

const CONTROL_POLICIES = ["alwaysPass"] as const;
const RUNS_PER_CELL = 1000;

const KNOWN_FLAGS = [
  "--control-raw",
  "--control-seasons",
  "--active-raw",
  "--active-seasons",
  "--preactivation-rng",
  "--baseline",
  "--json",
  "--md",
  "--require-feasible",
  "--help",
];
const VALUELESS_FLAGS = ["--require-feasible", "--help"];

const HELP = `pnpm audit:opening-budget-activation --control-raw <csv> --control-seasons <csv> --baseline <json> [...]

Checks the activated first-window budget and reinvestment rate against the six
gates of the plan of 2026-09-12. Simulates nothing: reads saved dumps.

  --control-raw <csv>       career rows of the --finance-control run (required)
  --control-seasons <csv>   season rows of the same run (required)
  --active-raw <csv>        career rows of the active run (full mode)
  --active-seasons <csv>    season rows of the active run (full mode)
  --preactivation-rng <json>  pinned snapshot from before activation (full mode)
  --baseline <json>         pinned legacy products (required)
  --json <file>, --md <file>
  --require-feasible        requires all inputs and six settled gates

Partial mode (without --active-* and --preactivation-rng) computes only the
metrics available from the control run; the missing gates are \`notMeasured\`,
never \`passed\`.

Exit codes: 0 measurement done, 1 input error or incomplete measurement under
--require-feasible, 2 a gate not met under --require-feasible.`;

const num = (value: number, digits = 2): string => value.toFixed(digits);

const sha256Of = (path: string): string =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

type Artefact = { path: string; sha256: string; rows: number };

const artefact = (path: string, rows: number): Artefact => ({
  path: path.replace(/\\/g, "/"),
  sha256: sha256Of(path),
  rows,
});

/** The historical cash product, read from the pinned baseline rather than
 * from a rounded `16.55` typed into this file. */
const historicalCashProduct = (baselinePath: string): number => {
  const parsed = JSON.parse(readFileSync(baselinePath, "utf8")) as {
    invariants?: { cash?: { product?: number }; squadValue?: { product?: number } };
  };
  const product = parsed.invariants?.cash?.product;
  if (typeof product !== "number" || !Number.isFinite(product) || product <= 0) {
    throw new Error(`${baselinePath}: invariants.cash.product is not a usable number`);
  }
  return product;
};

const historicalSquadValueProduct = (baselinePath: string): number => {
  const parsed = JSON.parse(readFileSync(baselinePath, "utf8")) as {
    invariants?: { squadValue?: { product?: number } };
  };
  const product = parsed.invariants?.squadValue?.product;
  if (typeof product !== "number" || !Number.isFinite(product) || product <= 0) {
    throw new Error(`${baselinePath}: invariants.squadValue.product is not a usable number`);
  }
  return product;
};

/** The budget each club was actually handed, read off the dump the engine
 * wrote rather than recomputed from the formula under test. */
const budgetsFromDump = (rows: readonly SeasonRow[]): Map<string, number> => {
  const budgets = new Map<string, number>();
  for (const row of rows) {
    const known = budgets.get(row.clubShortName);
    if (known === undefined) budgets.set(row.clubShortName, row.initialBudget);
    else if (known !== row.initialBudget) {
      throw new Error(
        `${row.clubShortName}: the dump carries two opening budgets (${known} and ${row.initialBudget})`
      );
    }
  }
  return budgets;
};

const seasonsByCareer = (rows: readonly SeasonRow[]): Map<string, SeasonRow[]> => {
  const map = new Map<string, SeasonRow[]>();
  for (const row of rows) {
    const key = `${row.clubShortName}\0${row.policyName}\0${row.seed}`;
    const list = map.get(key);
    if (list) list.push(row);
    else map.set(key, [row]);
  }
  return map;
};

type Summary = ReturnType<typeof buildSummary>;

const buildSummary = (input: {
  controlRawPath: string;
  controlSeasonsPath: string;
  activeRawPath?: string | undefined;
  activeSeasonsPath?: string | undefined;
  preactivationRngPath?: string | undefined;
  baselinePath: string;
  /**
   * The matrix the dumps are required to cover. Defaulted to the production
   * run rather than taken from a flag: the CLI's interface is closed, and a
   * `--runs` flag would let a smaller measurement pass the same gates. Tests
   * override it so a fixture need not be eighteen thousand careers long.
   */
  matrix?: {
    readonly clubs: readonly string[];
    readonly controlPolicies: readonly string[];
    readonly activePolicies: readonly string[];
    readonly runsPerCell: number;
  };
}) => {
  const matrix = input.matrix ?? {
    clubs: ACTIVE_CLUBS,
    controlPolicies: CONTROL_POLICIES,
    activePolicies: ACTIVE_POLICIES,
    runsPerCell: RUNS_PER_CELL,
  };
  const controlExpectation = {
    incomeMode: "finance-control",
    clubs: matrix.clubs,
    policies: [...matrix.controlPolicies],
    runsPerCell: matrix.runsPerCell,
  };
  const controlCareers = parseCareerDump(
    readFileSync(input.controlRawPath, "utf8"),
    controlExpectation
  );
  const controlSeasons = parseSeasonDump(
    readFileSync(input.controlSeasonsPath, "utf8"),
    controlExpectation
  );

  const activeExpectation = {
    incomeMode: "normal",
    clubs: matrix.clubs,
    policies: [...matrix.activePolicies],
    runsPerCell: matrix.runsPerCell,
  };
  const activeCareers: CareerRow[] | null =
    input.activeRawPath === undefined
      ? null
      : parseCareerDump(readFileSync(input.activeRawPath, "utf8"), activeExpectation);
  const activeSeasons: SeasonRow[] | null =
    input.activeSeasonsPath === undefined
      ? null
      : parseSeasonDump(readFileSync(input.activeSeasonsPath, "utf8"), activeExpectation);

  const historicalCash = historicalCashProduct(input.baselinePath);
  const historicalSquadValue = historicalSquadValueProduct(input.baselinePath);

  // -- money scale -------------------------------------------------------
  const scale = moneyScaleGate(controlSeasons);

  // -- cash drift --------------------------------------------------------
  const drift = cashDrift(controlSeasons, BOARD_REINVESTMENT_RATE);

  // -- budgets, floor and playability -------------------------------------
  const budgets = budgetsFromDump(controlSeasons);
  const budgetRows = [...budgets.entries()]
    .map(([clubShortName, budget]) => ({
      clubShortName,
      budget,
      cost: representativeUsefulPurchaseCost(
        clubIdForShortName(clubShortName),
        USEFUL_UPGRADE_OVR_DELTA
      ),
    }))
    .sort((a, b) => b.budget - a.budget);
  const playabilityRows = playability(budgetRows);
  const clubsOnFloor = budgetRows.filter(
    (row) => Math.abs(row.budget - MIN_INITIAL_BUDGET) <= 1e-9
  );

  // -- cash units ---------------------------------------------------------
  const handover = cashAtHandoverPerCareer(controlSeasons);
  const pooledMedianCashAtHandover = pooledMedian(handover.map((entry) => entry.cash));
  const pooledMedianFinalCash = pooledMedian(controlCareers.map((row) => row.kasa));
  const verdictKasaCandidate = legacyMultiplierCandidate(
    historicalCash,
    pooledMedianCashAtHandover
  );
  const legacyKasaCandidate = legacyMultiplierCandidate(historicalCash, pooledMedianFinalCash);
  const verdictUnit = legacyUnit(
    "cash at the verdict",
    historicalCash,
    pooledMedianCashAtHandover,
    VERDICT_KASA
  );
  const legacyUnitCash = legacyUnit(
    "cash after the epilogue",
    historicalCash,
    pooledMedianFinalCash,
    LEGACY_KASA
  );

  // -- squad value, reported and never gated ------------------------------
  const squadValue =
    activeCareers === null
      ? null
      : (() => {
          const newMedian = pooledMedian(activeCareers.map((row) => row.wartoscKadryMoj));
          return {
            pooledMedian: newMedian,
            multiplier: LEGACY_WARTOSC_KADRY,
            rebuiltProduct: LEGACY_WARTOSC_KADRY * newMedian,
            historicalProduct: historicalSquadValue,
            relativeShift:
              (LEGACY_WARTOSC_KADRY * newMedian - historicalSquadValue) / historicalSquadValue,
          };
        })();

  // -- RNG attribution ----------------------------------------------------
  const rng =
    input.preactivationRngPath === undefined
      ? null
      : (() => {
          const snapshot = validateSnapshot(
            JSON.parse(readFileSync(input.preactivationRngPath, "utf8"))
          );
          return {
            snapshot: {
              path: input.preactivationRngPath.replace(/\\/g, "/"),
              baseSha: snapshot.baseSha,
              toolSha: snapshot.toolSha,
              engineVersion: snapshot.run.engineVersion,
              careerCount: snapshot.careerCount,
            },
            attribution: attributeRng(
              (club, seed) => readSnapshotCareer(snapshot, club, seed),
              snapshot.careerCount,
              controlCareers,
              seasonsByCareer(controlSeasons)
            ),
          };
        })();

  const gates: Gate[] = [
    {
      name: "money scale",
      status: scale.withinTolerance ? "passed" : "failed",
      detail: `median of the club median balances ${num(scale.balanceMedianOfClubMedians, 4)} million, tolerance ±${num(MONEY_SCALE_TOLERANCE)}`,
    },
    {
      name: "cash drift",
      status: drift.every((row) => row.withinTolerance) ? "passed" : "failed",
      detail: `${drift.filter((row) => row.withinTolerance).length}/${drift.length} clubs within ${num(CASH_DRIFT_TOLERANCE)} million of sum(forecast × ${num(BOARD_REINVESTMENT_RATE)})`,
    },
    {
      name: "playability",
      status: playabilityRows.every((row) => row.affordable) ? "passed" : "failed",
      detail: `${playabilityRows.filter((row) => row.affordable).length}/${playabilityRows.length} clubs can afford a representative upgrade with the first year of wage`,
    },
    {
      name: "floor",
      status: clubsOnFloor.length === EXPECTED_FLOOR_CLUBS ? "passed" : "failed",
      detail: `MIN_INITIAL_BUDGET binds at ${clubsOnFloor.length} clubs, expected ${EXPECTED_FLOOR_CLUBS} (${clubsOnFloor.map((row) => row.clubShortName).join(", ")})`,
    },
    {
      name: "cash units",
      status: verdictUnit.withinTolerance && legacyUnitCash.withinTolerance ? "passed" : "failed",
      detail: `VERDICT_KASA error ${num(verdictUnit.relativeError * 100, 2)}%, LEGACY_KASA error ${num(legacyUnitCash.relativeError * 100, 2)}%, tolerance ±${num(LEGACY_TOLERANCE * 100)}%`,
    },
    {
      name: "RNG attribution",
      status: rng === null ? "notMeasured" : rng.attribution.allAttributed ? "passed" : "failed",
      detail:
        rng === null
          ? "no --preactivation-rng: measurement not made"
          : `${rng.attribution.identicalDraws} identical, ${rng.attribution.explainedByVerdictClass} attributed to the verdict class, ${rng.attribution.unexplainedDrawCount} unattributed`,
    },
  ];

  return {
    schemaVersion: REPORT_SCHEMA_VERSION,
    engineRevision: ENGINE_REVISION,
    measuredAt: new Date().toISOString().slice(0, 10),
    mode: activeCareers === null || rng === null ? "partial" : "full",
    constants: {
      INITIAL_BUDGET_SHARE,
      USEFUL_UPGRADE_OVR_DELTA,
      BOARD_REINVESTMENT_RATE,
      MIN_INITIAL_BUDGET,
      VERDICT_KASA,
      LEGACY_KASA,
      LEGACY_WARTOSC_KADRY,
    },
    artefacts: {
      controlRaw: artefact(input.controlRawPath, controlCareers.length),
      controlSeasons: artefact(input.controlSeasonsPath, controlSeasons.length),
      activeRaw:
        input.activeRawPath === undefined
          ? null
          : artefact(input.activeRawPath, activeCareers?.length ?? 0),
      activeSeasons:
        input.activeSeasonsPath === undefined
          ? null
          : artefact(input.activeSeasonsPath, activeSeasons?.length ?? 0),
      baseline: input.baselinePath.replace(/\\/g, "/"),
    },
    moneyScale: scale,
    cashDrift: drift,
    budgets: budgetRows,
    playability: playabilityRows,
    clubsOnFloor: clubsOnFloor.map((row) => row.clubShortName),
    backedClubs: BACKED_CLUBS.map((clubShortName) => {
      const row = budgetRows.find((entry) => entry.clubShortName === clubShortName);
      const components =
        row === undefined
          ? null
          : openingBudgetComponentsForClub(clubIdForShortName(clubShortName));
      return {
        clubShortName,
        budget: row?.budget ?? null,
        /** Whether the club has a documented backer floor at all. Motor
         * deliberately does not, and that absence is the point. */
        hasBackerFloor: components === null ? null : components.backerSupportFloor !== null,
        /** Whether that floor is what DECIDES the budget. "Present but not
         * binding" is the case the report has to name rather than round away:
         * Widzew's expensive squad costs more to upgrade than its floor. */
        backerFloorBinds:
          components === null ? null : components.binding.includes("backerSupportFloor"),
        absoluteFloorBinds:
          components === null ? null : components.binding.includes("absoluteFloor"),
      };
    }),
    europeanStarters: EUROPEAN_STARTER_CLUBS.map((clubShortName) => {
      const rows = controlSeasons.filter((row) => row.clubShortName === clubShortName);
      // Null rather than a median of nothing: a club the dump does not carry
      // is an absent measurement, and zero would read as a measured zero.
      const balances = rows.map((row) => row.actualBalanceWithoutTransfersAndCups);
      return {
        clubShortName,
        budget: budgets.get(clubShortName) ?? null,
        medianSeasonBalance: balances.length === 0 ? null : median(balances),
        medianBudgetChange:
          balances.length === 0
            ? null
            : median(balances.map((balance) => balance * BOARD_REINVESTMENT_RATE)),
      };
    }),
    cashUnits: {
      historicalProduct: historicalCash,
      pooledMedianCashAtHandover,
      pooledMedianFinalCash,
      verdictKasaCandidate,
      legacyKasaCandidate,
      verdictUnit,
      legacyUnit: legacyUnitCash,
    },
    squadValue,
    rng,
    gates,
  };
};

const gateMark = (gate: Gate): string =>
  gate.status === "passed" ? "yes" : gate.status === "failed" ? "NO" : "not measured";

const renderMarkdown = (summary: Summary): string => {
  const lines: string[] = [];
  lines.push("# Activation of the first-window budget and reinvestment – control measurement");
  lines.push("");
  lines.push(
    `Generated by \`pnpm audit:opening-budget-activation\`, engine \`${summary.engineRevision}\`, mode **${summary.mode === "full" ? "full" : "partial"}**.`
  );
  lines.push(
    "Nothing here is simulated again: every number comes from a saved file or from a module that the game itself reads."
  );
  lines.push("");

  lines.push("## Gates");
  lines.push("");
  lines.push("| gate | result | details |");
  lines.push("| --- | --- | --- |");
  for (const gate of summary.gates) {
    lines.push(`| ${gate.name} | ${gateMark(gate)} | ${gate.detail} |`);
  }
  lines.push("");

  lines.push("## Deployed values");
  lines.push("");
  lines.push("| constant | value |");
  lines.push("| --- | ---: |");
  for (const [name, value] of Object.entries(summary.constants)) {
    lines.push(`| \`${name}\` | ${value} |`);
  }
  lines.push("");

  lines.push("## First-window budgets");
  lines.push("");
  lines.push("| club | budget | upgrade cost | affordable |");
  lines.push("| --- | ---: | ---: | --- |");
  // The affordability column is the GATE's own answer, not a second
  // comparison written out here. Both sides are taken to the two decimals the
  // game settles money at, so a club whose budget the reducer rounded down by
  // half a grosz is not printed as unable to buy anything.
  const affordable = new Map(summary.playability.map((row) => [row.clubShortName, row.affordable]));
  for (const row of summary.budgets) {
    lines.push(
      `| ${row.clubShortName} | ${num(row.budget, 3)} | ${num(row.cost, 3)} | ${affordable.get(row.clubShortName) ? "yes" : "NO"} |`
    );
  }
  lines.push("");
  lines.push(
    `The \`MIN_INITIAL_BUDGET\` floor binds at ${summary.clubsOnFloor.length} clubs: ${summary.clubsOnFloor.join(", ") || "–"}.`
  );
  lines.push("");

  lines.push("## Clubs with a backer tier");
  lines.push("");
  lines.push("| club | budget | has a backer floor | backing binds | absolute floor binds |");
  lines.push("| --- | ---: | --- | --- | --- |");
  const yesNo = (value: boolean | null): string => (value === null ? "–" : value ? "yes" : "no");
  for (const row of summary.backedClubs) {
    lines.push(
      `| ${row.clubShortName} | ${row.budget === null ? "–" : num(row.budget, 3)} | ${yesNo(row.hasBackerFloor)} | ${yesNo(row.backerFloorBinds)} | ${yesNo(row.absoluteFloorBinds)} |`
    );
  }
  lines.push("");

  lines.push("## Starting European entrants");
  lines.push("");
  lines.push("| club | budget | median season balance | median budget change |");
  lines.push("| --- | ---: | ---: | ---: |");
  for (const row of summary.europeanStarters) {
    lines.push(
      `| ${row.clubShortName} | ${row.budget === null ? "–" : num(row.budget, 3)} | ${row.medianSeasonBalance === null ? "–" : num(row.medianSeasonBalance, 3)} | ${row.medianBudgetChange === null ? "–" : num(row.medianBudgetChange, 3)} |`
    );
  }
  lines.push("");

  lines.push("## Cash units");
  lines.push("");
  lines.push(
    `Historical product read from the baseline: **${summary.cashUnits.historicalProduct}**.`
  );
  lines.push("");
  lines.push(
    "| quantity | new median | multiplier candidate | entered constant | product | error |"
  );
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: |");
  lines.push(
    `| cash (\`kasa\`) at the verdict | ${summary.cashUnits.pooledMedianCashAtHandover} | ${summary.cashUnits.verdictKasaCandidate} | ${summary.constants.VERDICT_KASA} | ${summary.cashUnits.verdictUnit.rebuiltProduct} | ${num(summary.cashUnits.verdictUnit.relativeError * 100, 2)}% |`
  );
  lines.push(
    `| cash after the epilogue | ${summary.cashUnits.pooledMedianFinalCash} | ${summary.cashUnits.legacyKasaCandidate} | ${summary.constants.LEGACY_KASA} | ${summary.cashUnits.legacyUnit.rebuiltProduct} | ${num(summary.cashUnits.legacyUnit.relativeError * 100, 2)}% |`
  );
  lines.push("");

  if (summary.squadValue === null) {
    lines.push(
      "Shift of `wartoscKadryMoj` (value of the squad players signed by the user) not measured: the active run was not given."
    );
  } else {
    lines.push(
      `Shift of \`wartoscKadryMoj\` (value of the squad players signed by the user; reported, not a gate): new median ${summary.squadValue.pooledMedian}, product ${summary.squadValue.rebuiltProduct} against the historical ${summary.squadValue.historicalProduct}, that is ${num(summary.squadValue.relativeShift * 100, 2)}%. \`LEGACY_WARTOSC_KADRY\` stays bit-identical.`
    );
  }
  lines.push("");

  lines.push("## Cash drift");
  lines.push("");
  lines.push("| club | careers | median residual | within limit |");
  lines.push("| --- | ---: | ---: | --- |");
  for (const row of summary.cashDrift) {
    lines.push(
      `| ${row.clubShortName} | ${row.careers} | ${num(row.medianResidual, 3)} | ${row.withinTolerance ? "yes" : "NO"} |`
    );
  }
  lines.push("");

  lines.push("## RNG attribution");
  lines.push("");
  if (summary.rng === null) {
    lines.push("Not measured: `--preactivation-rng` was not given.");
  } else {
    const a = summary.rng.attribution;
    lines.push(
      `Snapshot \`${summary.rng.snapshot.path}\`, engine \`${summary.rng.snapshot.engineVersion}\`, dump commit \`${summary.rng.snapshot.baseSha}\`, tool commit \`${summary.rng.snapshot.toolSha}\`.`
    );
    lines.push("");
    lines.push("| quantity | count |");
    lines.push("| --- | ---: |");
    lines.push(`| pairs | ${a.pairs} |`);
    lines.push(`| no counterpart in the snapshot | ${a.missingBefore} |`);
    lines.push(`| identical pre-verdict fields | ${a.identicalPrelude} |`);
    lines.push(`| changed trophy component after the epilogue | ${a.changedTrofea} |`);
    lines.push(`| of those without a change of verdict class | ${a.unexplainedTrofeaCount} |`);
    lines.push(`| changed full verdict title | ${a.changedVerdictTitle} |`);
    lines.push(`| changed verdict draw class | ${a.changedVerdictClass} |`);
    lines.push(`| identical draw counter | ${a.identicalDraws} |`);
    lines.push(`| difference attributed to the verdict class | ${a.explainedByVerdictClass} |`);
    lines.push(`| unattributed difference | ${a.unexplainedDrawCount} |`);
    lines.push(`| season count mismatch | ${a.seasonCountMismatchCount} |`);
    lines.push(`| balance or cup income mismatch | ${a.seasonBalanceMismatchCount} |`);
    lines.push(`| season draw counter mismatch | ${a.seasonDrawMismatchCount} |`);
    lines.push(`| changed pre-verdict fields | ${a.changedPreludeCount} |`);
    if (a.unexplainedTrofea.length > 0) {
      lines.push("");
      lines.push(
        `Trophies changed without a change of verdict class: ${a.unexplainedTrofea.join(", ")}.`
      );
    }
    if (a.changedPrelude.length > 0) {
      lines.push("");
      lines.push(
        `Changed pre-verdict fields (${a.changedPreludeCount}, up to twenty listed): ${a.changedPrelude.join(", ")}.`
      );
    }
    if (a.unexplainedDraws.length > 0) {
      lines.push("");
      lines.push(
        `Unattributed differences (up to twenty): ${a.unexplainedDraws.map((row) => `${row.key} ${row.before}→${row.after}`).join(", ")}.`
      );
    }
  }
  lines.push("");

  lines.push("## Artefacts");
  lines.push("");
  lines.push("| file | rows | sha256 |");
  lines.push("| --- | ---: | --- |");
  for (const [name, value] of Object.entries(summary.artefacts)) {
    if (value === null || typeof value === "string") continue;
    lines.push(`| \`${value.path}\` (${name}) | ${value.rows} | \`${value.sha256}\` |`);
  }
  lines.push("");
  lines.push(`Baseline: \`${summary.artefacts.baseline}\`.`);
  lines.push("");

  return lines.join("\n");
};

const main = (argv: readonly string[]): number => {
  const flags = parseFlags([...argv], KNOWN_FLAGS, VALUELESS_FLAGS);
  if (flags.has("--help")) {
    console.log(HELP);
    return 0;
  }
  for (const flag of ["--control-raw", "--control-seasons", "--baseline"]) {
    if (!flags.has(flag)) throw new Error(`${flag} is required`);
  }
  const requireFeasible = flags.has("--require-feasible");
  const activeRawPath = flags.get("--active-raw");
  const activeSeasonsPath = flags.get("--active-seasons");
  const preactivationRngPath = flags.get("--preactivation-rng");

  if (
    requireFeasible &&
    (activeRawPath === undefined ||
      activeSeasonsPath === undefined ||
      preactivationRngPath === undefined)
  ) {
    console.error(
      "--require-feasible needs --active-raw, --active-seasons and --preactivation-rng: an incomplete measurement cannot pass the gate"
    );
    return 1;
  }
  if ((activeRawPath === undefined) !== (activeSeasonsPath === undefined)) {
    throw new Error("--active-raw and --active-seasons go together or not at all");
  }

  const summary = buildSummary({
    controlRawPath: flags.get("--control-raw")!,
    controlSeasonsPath: flags.get("--control-seasons")!,
    activeRawPath,
    activeSeasonsPath,
    preactivationRngPath,
    baselinePath: flags.get("--baseline")!,
  });

  const jsonPath = flags.get("--json");
  if (jsonPath !== undefined) writeFileSync(jsonPath, `${JSON.stringify(summary, null, 2)}\n`);
  const mdPath = flags.get("--md");
  if (mdPath !== undefined) writeFileSync(mdPath, renderMarkdown(summary), "utf8");

  for (const gate of summary.gates) {
    console.log(`${gate.name}: ${gateMark(gate)} – ${gate.detail}`);
  }

  if (requireFeasible) {
    if (summary.gates.some((gate) => gate.status === "notMeasured")) return 1;
    if (summary.gates.some((gate) => gate.status === "failed")) return 2;
  }
  return 0;
};

export { buildSummary, renderMarkdown, main };

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error: unknown) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

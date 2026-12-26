import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

import {
  KOSZTY_STALE,
  LEGACY_KASA,
  LEGACY_WARTOSC_KADRY,
  MONEY_SCALE_PLN_PER_GAME_MILLION,
  SEZONY_GRY,
  WAGE_AT_PIVOT,
  WAGE_AT_PIVOT_PLN,
  WAGE_SLOPE,
  WOLNY_WAGE_PREMIUM,
  MIN_BUDGET_SHARE,
  MIN_INITIAL_BUDGET,
  LEAGUE_PRIZE_RATE,
  VERDICT_KASA,
  leaguePositionPrize,
} from "../src/data/balance";
import { CLUBS } from "../src/data/clubs";
import { EUROPEAN_BERTHS_2026 } from "../src/data/european-berths-2026";
import { RYNEK_OPIS } from "../src/data/market-states";
import type { PositionCode } from "../src/data/types";
import { ENGINE_REVISION } from "../src/logic/engine-version";
import { initialClubBudget } from "../src/logic/finance";
import { marketValue } from "../src/logic/player";
import { baseWage } from "../src/logic/wages";
import { ACTIVE_CLUBS } from "./balance-cli";
import { parseFlags } from "./cli-args";
import { parseCsvLine } from "./csv";
import {
  ANCHOR_CLUBS,
  READY_BAND,
  REPORT_SCHEMA_VERSION,
  bandReach,
  cashDrift,
  careerLengths,
  freeAgentRatios,
  ladderShares,
  legacyUnit,
  moneyScaleStep,
  pairRngCounts,
  parseSeasonDump,
  playability,
  verdictKasaShift,
  type SeasonRow,
} from "./finance-activation-report-core";
import { KUPNO_MEDIAN_PRICE_DEVIATION } from "./money-scale-core";
import { NO_DRAW_VERDICT, RNG_SNAPSHOT_SCHEMA_VERSION } from "./rng-control-snapshot";
import { validateLegacyBaseline } from "./money-scale-inputs";
import { median } from "./stats";
import { at, recordAt } from "../src/logic/invariant";

/**
 * The acceptance report for the economy activation: reads the dumps a
 * measurement run produced, checks them against the criteria of the spec's
 * chapters 5.2 and 12.2, and writes down what it found.
 *
 * Simulates nothing. Every number in the note comes from a file that is kept,
 * so a claim in the report can always be chased back to the run that produced
 * it. Exit code 2 is a criterion that was measured and not met; exit code 1 is
 * an input that could not be read.
 */

const KNOWN_FLAGS = [
  "--control-raw",
  "--control-seasons",
  "--active-raw",
  "--active-seasons",
  "--signings",
  "--preactivation-rng",
  "--baseline",
  "--json",
  "--md",
  "--require-feasible",
  "--help",
];
const VALUELESS_FLAGS = ["--require-feasible", "--help"];

const HELP = `pnpm audit:finance-activation --control-seasons <csv> [...]

Checks the activated economy against the criteria of spec 4 (§5.2 and §12.2).
Simulates nothing: reads saved dumps and writes a note.

  --control-seasons <csv>   season rows of the --finance-control run (required)
  --control-raw <csv>       career rows of the same run
  --active-seasons <csv>    season rows of the active run
  --active-raw <csv>        career rows of the active run
  --signings <csv>          signings export of the active run
  --preactivation-rng <json>  pinned RNG counter snapshot from before activation
  --baseline <json>         pinned legacy products
  --json <file>, --md <file>
  --require-feasible        exit code 2 when any gate does not pass`;

const sha256Of = (path: string): string =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

type Artefact = { path: string; sha256: string; rows: number };

const artefact = (path: string, rows: number): Artefact => ({
  path: path.replace(/\\/g, "/"),
  sha256: sha256Of(path),
  rows,
});

/** The career dump's columns this report needs, read by header. */
type CareerRow = {
  clubShortName: string;
  policyName: string;
  seed: number;
  incomeMode: string;
  kasa: number;
  wartoscKadryMoj: number;
  rngDrawCount: number;
  werdykt: string;
  seasonsPlayed: number;
  tenureRelegations: number;
  leaguePoints: number;
};

const parseCareerDump = (csv: string, expectedIncomeMode: string): CareerRow[] => {
  const lines = csv.split(/\r?\n/).filter((line) => line.trim() !== "");
  const header = parseCsvLine(at(lines, 0, "CSV header"));
  const need = [
    "polityka",
    "seed",
    "kasa",
    "wartoscKadryMoj",
    "clubShortName",
    "incomeMode",
    "rngDrawCount",
    "werdykt",
    "sezonyRozegrane",
    "spadkiKadencja",
    "pktA",
  ];
  for (const column of need) {
    if (!header.includes(column)) throw new Error(`career dump is missing the "${column}" column`);
  }
  const rows: CareerRow[] = [];
  const seen = new Set<string>();
  for (let i = 1; i < lines.length; i += 1) {
    const fields = parseCsvLine(at(lines, i, "CSV line"));
    const cell = (column: string): string => fields[header.indexOf(column)] ?? "";
    if (cell("incomeMode") !== expectedIncomeMode) {
      throw new Error(
        `career row ${i}: incomeMode "${cell("incomeMode")}" is not the expected one`
      );
    }
    const row: CareerRow = {
      clubShortName: cell("clubShortName"),
      policyName: cell("polityka"),
      seed: Number(cell("seed")),
      incomeMode: cell("incomeMode"),
      kasa: Number(cell("kasa")),
      wartoscKadryMoj: Number(cell("wartoscKadryMoj")),
      rngDrawCount: Number(cell("rngDrawCount")),
      werdykt: cell("werdykt"),
      seasonsPlayed: Number(cell("sezonyRozegrane")),
      tenureRelegations: Number(cell("spadkiKadencja")),
      leaguePoints: Number(cell("pktA")),
    };
    const key = `${row.clubShortName}\0${row.policyName}\0${row.seed}`;
    if (seen.has(key)) throw new Error(`career row ${i}: duplicate career`);
    seen.add(key);
    rows.push(row);
  }
  return rows;
};

type SigningRow = {
  clubShortName: string;
  policyName: string;
  offerType: string;
  position: PositionCode;
  age: number;
  ovr: number;
  fee: number;
  annualWage: number;
  baseAnnualWage: number;
};

const parseSignings = (csv: string): SigningRow[] => {
  const lines = csv.split(/\r?\n/).filter((line) => line.trim() !== "");
  const header = parseCsvLine(at(lines, 0, "CSV header"));
  const rows: SigningRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const fields = parseCsvLine(at(lines, i, "CSV line"));
    const cell = (column: string): string => fields[header.indexOf(column)] ?? "";
    rows.push({
      clubShortName: cell("clubShortName"),
      policyName: cell("policyName"),
      offerType: cell("offerType"),
      position: cell("position") as PositionCode,
      age: Number(cell("age")),
      ovr: Number(cell("ovr")),
      fee: Number(cell("fee")),
      annualWage: Number(cell("annualWage")),
      baseAnnualWage: Number(cell("baseAnnualWage")),
    });
  }
  return rows;
};

/**
 * The fee the SAME player would have carried on a KUPNO card, at the median
 * price deviation and in the reference market state.
 *
 * Both factors are named rather than implied: the market value is not the
 * median fee of a KUPNO card, and treating the two as one would understate
 * the reference by a fifth.
 */
const REFERENCE_MARKET_MULTIPLIER = RYNEK_OPIS.spokoj.mnoznikCeny;

/** The position the reach measurement is pinned to. AGE_PROFILE_DEFAULT's own
 * peak band, so age 26 sits two years into the prime rather than somewhere
 * that depends on which position happened to be picked. */
const REACH_POSITION: PositionCode = "LO";

/** Stands for the three verdict branches that each draw exactly one value.
 * The snapshot can tell them apart from the lowest branch and not from each
 * other, so it establishes only a lower bound on verdict-tier changes. */
const ANY_DRAWING_VERDICT = "BRANCH WITH A DRAW";

/** The five clubs whose first season replays a real 2026/27 european berth.
 * Derived from the pinned snapshot, never listed again here. */
const BERTH_CLUBS = new Set(
  EUROPEAN_BERTHS_2026.map((berth) => CLUBS.find((club) => club.clubId === berth.clubId)!.shortName)
);

const counterfactualFee = (row: SigningRow): number =>
  marketValue(row.ovr, row.age, row.position) *
  KUPNO_MEDIAN_PRICE_DEVIATION *
  REFERENCE_MARKET_MULTIPLIER;

type Gate = { name: string; passed: boolean; detail: string };

const num = (value: number, digits = 3): string => value.toFixed(digits);

const main = (argv: readonly string[]): number => {
  const flags = parseFlags([...argv], KNOWN_FLAGS, VALUELESS_FLAGS);
  if (flags.has("--help")) {
    console.log(HELP);
    return 0;
  }
  if (!flags.has("--control-seasons")) throw new Error("--control-seasons is required");

  const gates: Gate[] = [];
  const artefacts: Record<string, Artefact> = {};

  const controlSeasonsPath = flags.get("--control-seasons")!;
  const controlSeasons = parseSeasonDump(readFileSync(controlSeasonsPath, "utf8"), {
    incomeMode: "finance-control",
  });
  artefacts["controlSeasons"] = artefact(controlSeasonsPath, controlSeasons.length);

  const scale = moneyScaleStep(controlSeasons);
  gates.push({
    name: "money scale",
    passed: scale.withinTolerance,
    detail: `median of the club median balances ${num(scale.balanceMedian)} million (tolerance 0.25); implied D ${Math.round(scale.dCandidate)}`,
  });

  const drift = cashDrift(controlSeasons);
  const anchorDrift = drift.filter((row) =>
    (ANCHOR_CLUBS as readonly string[]).includes(row.clubShortName)
  );
  gates.push({
    name: "cash drift",
    passed: anchorDrift.length > 0 && anchorDrift.every((row) => row.withinTolerance),
    detail: anchorDrift.map((row) => `${row.clubShortName} ${num(row.medianResidual)}`).join("; "),
  });

  const ladder = ladderShares(controlSeasons, leaguePositionPrize);
  const lengths = careerLengths(controlSeasons, SEZONY_GRY);

  // Budgets are a property of the constants, not of a dump: computed here so
  // the playability question is asked of all eighteen clubs whether or not
  // every one of them appears in the run.
  const budgets = CLUBS.map((club) => ({
    clubShortName: club.shortName,
    budget: initialClubBudget(club.clubId),
  }));

  let controlCareers: CareerRow[] | null = null;
  if (flags.has("--control-raw")) {
    const path = flags.get("--control-raw")!;
    controlCareers = parseCareerDump(readFileSync(path, "utf8"), "finance-control");
    artefacts["controlRaw"] = artefact(path, controlCareers.length);
  }

  let rngPairing: ReturnType<typeof pairRngCounts> | null = null;
  let verdictShift: ReturnType<typeof verdictKasaShift> | null = null;
  if (flags.has("--preactivation-rng")) {
    const path = flags.get("--preactivation-rng")!;
    const snapshot = JSON.parse(readFileSync(path, "utf8")) as {
      schemaVersion: number;
      careers: Record<string, Record<string, number[]>>;
    };
    if (snapshot.schemaVersion !== RNG_SNAPSHOT_SCHEMA_VERSION) {
      throw new Error(
        `preactivation snapshot schema ${snapshot.schemaVersion} is not ${RNG_SNAPSHOT_SCHEMA_VERSION}: an older snapshot cannot attribute a difference, only observe one`
      );
    }
    if (!controlCareers) {
      throw new Error("--preactivation-rng needs --control-raw to pair against");
    }
    rngPairing = pairRngCounts(
      (club, seed) => {
        const tuple = snapshot.careers[club]?.[String(seed)];
        if (tuple === undefined) return undefined;
        const value = (index: number): number => at(tuple, index, `${club}/${seed} rng tuple`);
        return {
          draws: value(0),
          verdictDraws: value(1),
          seasonsPlayed: value(2),
          tenureRelegations: value(3),
          leaguePoints: value(5),
        };
      },
      controlCareers.map((row) => ({
        club: row.clubShortName,
        seed: row.seed,
        draws: row.rngDrawCount,
        verdictDraws: row.werdykt === NO_DRAW_VERDICT ? 0 : 1,
        seasonsPlayed: row.seasonsPlayed,
        tenureRelegations: row.tenureRelegations,
        leaguePoints: row.leaguePoints,
      })),
      BERTH_CLUBS
    );
    // The verdict shift, measured on the two CLASSES the snapshot can recover.
    // Three of the four actual titles draw once, so a career that moved among
    // them is invisible. Only moves in and out of the lowest branch show up,
    // making this a lower bound rather than a full tier count.
    verdictShift = verdictKasaShift(
      Object.entries(snapshot.careers).flatMap(([club, seeds]) =>
        Object.entries(seeds).map(([seed, tuple]) => ({
          key: `${club}\0${seed}`,
          // The snapshot records whether the verdict drew, not its title, so
          // the two titles it can distinguish are the lowest branch and
          // "one of the other three". A career that stayed inside the upper
          // three drew the same number of values either way and cannot be
          // separated further.
          verdict:
            at(tuple, 1, `${club}/${seed} rng tuple`) === 0 ? NO_DRAW_VERDICT : ANY_DRAWING_VERDICT,
          kasa: at(tuple, 4, `${club}/${seed} rng tuple`),
          hasBerth: BERTH_CLUBS.has(club),
        }))
      ),
      controlCareers.map((row) => ({
        key: `${row.clubShortName}\0${row.seed}`,
        verdict: row.werdykt === NO_DRAW_VERDICT ? NO_DRAW_VERDICT : ANY_DRAWING_VERDICT,
        kasa: row.kasa,
        hasBerth: BERTH_CLUBS.has(row.clubShortName),
      })),
      VERDICT_KASA,
      [NO_DRAW_VERDICT, ANY_DRAWING_VERDICT]
    );
    artefacts["preactivationRng"] = artefact(path, rngPairing.pairs);
    gates.push({
      name: "rng attribution",
      passed: rngPairing.allAttributed,
      detail:
        `${rngPairing.identical}/${rngPairing.pairs} identical; ` +
        `${rngPairing.explainedByBerth} from the season 1 cup, ${rngPairing.explainedByVerdict} from the verdict branch; ` +
        `${rngPairing.unexplained.length} unexplained, ${rngPairing.missing} missing, ` +
        `${rngPairing.tenureMovedWithoutBerth} tenure changes without a cup`,
    });
  }

  let activeCareers: CareerRow[] | null = null;
  if (flags.has("--active-raw")) {
    const path = flags.get("--active-raw")!;
    activeCareers = parseCareerDump(readFileSync(path, "utf8"), "normal");
    artefacts["activeRaw"] = artefact(path, activeCareers.length);
  }
  let activeSeasons: SeasonRow[] | null = null;
  if (flags.has("--active-seasons")) {
    const path = flags.get("--active-seasons")!;
    activeSeasons = parseSeasonDump(readFileSync(path, "utf8"), { incomeMode: "normal" });
    artefacts["activeSeasons"] = artefact(path, activeSeasons.length);
  }

  let freeAgents: ReturnType<typeof freeAgentRatios> | null = null;
  let medianFirstYearCost: number | null = null;
  if (flags.has("--signings")) {
    const path = flags.get("--signings")!;
    const signings = parseSignings(readFileSync(path, "utf8"));
    artefacts["signings"] = artefact(path, signings.length);

    const purchases = signings.filter((row) => row.offerType === "KUPNO");
    if (purchases.length === 0) throw new Error("the signing export contains no KUPNO cards");
    medianFirstYearCost = median(purchases.map((row) => row.fee + row.annualWage));

    const measuredPolicies = ["alwaysTake", "alwaysHaggle", "mixed"];
    freeAgents = freeAgentRatios(
      signings
        .filter((row) => row.offerType === "WOLNY" && measuredPolicies.includes(row.policyName))
        .map((row) => ({
          policyName: row.policyName,
          baseAnnualWage: row.baseAnnualWage,
          referenceFee: counterfactualFee(row),
        }))
    );
    gates.push({
      name: "free agent overpay",
      passed:
        freeAgents.length === measuredPolicies.length && freeAgents.every((row) => row.withinBand),
      detail: freeAgents.map((row) => `${row.policyName} ${num(row.achievedRatio)}`).join("; "),
    });
  }

  // A measurement with no threshold, computed analytically from the parameter
  // family and the budgets rather than from a dump: how far up the ready-made
  // band a club can reach.
  const readyFee = (ovr: number): number =>
    marketValue(ovr, READY_BAND.midAge, REACH_POSITION) *
    KUPNO_MEDIAN_PRICE_DEVIATION *
    REFERENCE_MARKET_MULTIPLIER;
  const reach = bandReach(budgets, readyFee, (ovr) => baseWage(ovr));

  const playable = playability(budgets, medianFirstYearCost ?? Number.POSITIVE_INFINITY);
  if (medianFirstYearCost !== null) {
    const affordable = playable.filter((row) => row.affordable).length;
    gates.push({
      name: "playability",
      passed: affordable === playable.length,
      detail: `${affordable}/${playable.length} clubs can afford the median KUPNO card with its annual wage (${num(medianFirstYearCost)} million)`,
    });
  }

  let legacy: ReturnType<typeof legacyUnit>[] | null = null;
  if (flags.has("--baseline")) {
    const path = flags.get("--baseline")!;
    const baseline = validateLegacyBaseline(JSON.parse(readFileSync(path, "utf8"))) as {
      invariants: Record<string, { product: number; historicalMultiplier: number }>;
    };
    artefacts["baseline"] = artefact(path, 1);
    if (!controlCareers || !activeCareers) {
      throw new Error("--baseline needs both --control-raw and --active-raw");
    }
    // The invariant is the PRODUCT the old economy scored, not the old
    // multiplier. Read from the pinned baseline rather than rebuilt from a
    // rounded median: `2 x 1.99` is not the product this component actually
    // contributed.
    legacy = [
      legacyUnit(
        "kasa",
        recordAt(baseline.invariants, "cash", "baseline invariant").product,
        median(controlCareers.map((row) => row.kasa)),
        LEGACY_KASA
      ),
      legacyUnit(
        "wartoscKadryMoj",
        recordAt(baseline.invariants, "squadValue", "baseline invariant").product,
        median(activeCareers.map((row) => row.wartoscKadryMoj)),
        LEGACY_WARTOSC_KADRY
      ),
    ];
    gates.push({
      name: "legacy unit",
      passed: legacy.every((row) => row.withinTolerance),
      detail: legacy
        .map(
          (row) =>
            `${row.quantity} ${num(row.rebuiltProduct)} (${num(row.relativeError * 100, 1)}%)`
        )
        .join("; "),
    });
  }

  const constants = {
    ENGINE_REVISION,
    MONEY_SCALE_PLN_PER_GAME_MILLION,
    WAGE_SLOPE,
    WAGE_AT_PIVOT,
    WAGE_AT_PIVOT_PLN,
    LEAGUE_PRIZE_RATE,
    KOSZTY_STALE,
    WOLNY_WAGE_PREMIUM,
    MIN_BUDGET_SHARE,
    MIN_INITIAL_BUDGET,
    LEGACY_KASA,
    LEGACY_WARTOSC_KADRY,
  };

  const summary = {
    schemaVersion: REPORT_SCHEMA_VERSION,
    generatedFrom: artefacts,
    constants,
    clubs: ACTIVE_CLUBS,
    metrics: {
      moneyScale: scale,
      cashDrift: drift,
      ladderShares: ladder,
      careerLengths: lengths,
      budgets,
      playability: playable,
      reach,
      freeAgents,
      legacy,
      rng: rngPairing,
      verdictShift,
    },
    gates,
    allGatesPassed: gates.every((gate) => gate.passed),
  };

  const jsonPath = flags.get("--json");
  if (jsonPath) writeFileSync(jsonPath, `${JSON.stringify(summary, null, 2)}\n`, "utf8");

  const report = renderReport(summary);
  console.log(report);
  const mdPath = flags.get("--md");
  if (mdPath) writeFileSync(mdPath, `${report}\n`, "utf8");

  // A measured failure is still a completed measurement. Only the explicit
  // gate turns it into a non-zero status.
  return flags.has("--require-feasible") && !summary.allGatesPassed ? 2 : 0;
};

const renderReport = (summary: {
  constants: Record<string, number | string>;
  generatedFrom: Record<string, Artefact>;
  metrics: {
    moneyScale: ReturnType<typeof moneyScaleStep>;
    cashDrift: ReturnType<typeof cashDrift>;
    ladderShares: ReturnType<typeof ladderShares>;
    careerLengths: ReturnType<typeof careerLengths>;
    budgets: { clubShortName: string; budget: number }[];
    playability: ReturnType<typeof playability>;
    reach: ReturnType<typeof bandReach>;
    freeAgents: ReturnType<typeof freeAgentRatios> | null;
    legacy: ReturnType<typeof legacyUnit>[] | null;
    rng: ReturnType<typeof pairRngCounts> | null;
    verdictShift: ReturnType<typeof verdictKasaShift> | null;
  };
  gates: Gate[];
  allGatesPassed: boolean;
}): string => {
  const lines: string[] = [];
  lines.push("# Economy activation – control measurement (2026-09-10)");
  lines.push("");
  lines.push("Generated by `pnpm audit:finance-activation`. Nothing here is simulated again –");
  lines.push("every number comes from a saved dump listed below.");
  lines.push("");

  lines.push("## Verdicts");
  lines.push("");
  lines.push("| gate | result | details |");
  lines.push("| --- | --- | --- |");
  for (const gate of summary.gates) {
    lines.push(`| ${gate.name} | ${gate.passed ? "OK" : "BLOCKS"} | ${gate.detail} |`);
  }
  lines.push("");
  lines.push(
    summary.allGatesPassed
      ? "**All measured gates pass.**"
      : "**At least one gate does not pass – see the table above.**"
  );
  lines.push("");

  lines.push("## Constants this ran on");
  lines.push("");
  lines.push("| constant | value |");
  lines.push("| --- | ---: |");
  for (const [key, value] of Object.entries(summary.constants)) {
    lines.push(`| \`${key}\` | ${typeof value === "number" ? value : value} |`);
  }
  lines.push("");
  lines.push("`KOSZTY_STALE` = fixed costs.");
  lines.push("");

  lines.push("## Artefacts");
  lines.push("");
  lines.push("| file | rows | sha256 |");
  lines.push("| --- | ---: | --- |");
  for (const item of Object.values(summary.generatedFrom)) {
    lines.push(`| \`${item.path}\` | ${item.rows} | \`${item.sha256}\` |`);
  }
  lines.push("");

  const scale = summary.metrics.moneyScale;
  lines.push("## Money scale");
  lines.push("");
  lines.push(
    `Median of the club median annual balances without transfers and cups: **${num(scale.balanceMedian, 2)} million €**.`
  );
  lines.push(
    `The same median converted to PLN: ${Math.round(scale.scalableMedianPln)}; implied \`D\` = ${Math.round(scale.dCandidate)}.`
  );
  lines.push("");

  lines.push("## Cash drift after five seasons");
  lines.push("");
  lines.push("| club | careers | median residual | within tolerance 0.50 |");
  lines.push("| --- | ---: | ---: | --- |");
  for (const row of summary.metrics.cashDrift) {
    lines.push(
      `| ${row.clubShortName} | ${row.careers} | ${num(row.medianResidual, 2)} | ${row.withinTolerance ? "yes" : "**no**"} |`
    );
  }
  lines.push("");

  lines.push("## Share of the prize ladder in season revenue");
  lines.push("");
  lines.push("| club | recurring revenue | share as champion | share as 18th | median balance |");
  lines.push("| --- | ---: | ---: | ---: | ---: |");
  for (const row of summary.metrics.ladderShares) {
    lines.push(
      `| ${row.clubShortName} | ${num(row.recurringRevenue, 2)} | ${num(row.shareAsChampion * 100, 1)}% | ${num(row.shareAsLast * 100, 1)}% | ${num(row.medianSeasonBalance, 2)} |`
    );
  }
  lines.push("");

  const lengths = summary.metrics.careerLengths;
  lines.push("## Career length");
  lines.push("");
  lines.push(
    `Careers: ${lengths.careers}. Median seasons played: ${lengths.medianSeasons}, lower quartile ${lengths.p25Seasons}.`
  );
  lines.push(`Share of careers cut short by relegation: ${num(lengths.shareCutShort * 100, 1)}%.`);
  lines.push("");

  lines.push("## Starting budgets and playability");
  lines.push("");
  lines.push("| club | budget | median KUPNO (purchase) card with wage | affordable |");
  lines.push("| --- | ---: | ---: | --- |");
  for (const row of summary.metrics.playability) {
    lines.push(
      `| ${row.clubShortName} | ${num(row.budget, 2)} | ${Number.isFinite(row.medianFirstYearCost) ? num(row.medianFirstYearCost, 2) : "–"} | ${row.affordable ? "yes" : "**no**"} |`
    );
  }
  lines.push("");

  lines.push("## Reach of the `KUPNO` band – an observation without a threshold");
  lines.push("");
  lines.push(
    `The playability gate asks about the **median** card and would pass even if the whole upper half`
  );
  lines.push(
    `of the \`gotowy\` (ready-made) archetype (OVR ${READY_BAND.minOvr}–${READY_BAND.maxOvr}, age 24–28) were out of reach of all eighteen clubs.`
  );
  lines.push(
    `The table below asks something else: not “can everyone afford anything”, but “can anyone afford someone good”.`
  );
  lines.push(
    `Computed analytically, at the median price modifier of \`KUPNO\`, a calm market, age ${READY_BAND.midAge}`
  );
  lines.push(
    "and a pinned position profile. **No threshold** – where the top of the band should lie is a decision of the product owner."
  );
  lines.push("");
  lines.push("| club | budget | highest OVR (fee only) | highest OVR (with annual wage) |");
  lines.push("| --- | ---: | ---: | ---: |");
  for (const row of summary.metrics.reach) {
    lines.push(
      `| ${row.clubShortName} | ${num(row.budget, 2)} | ${row.highestByFee ?? "–"} | ${row.highestByFirstYear ?? "–"} |`
    );
  }
  const noReach = summary.metrics.reach.filter((row) => row.highestByFee === null).length;
  lines.push("");
  lines.push(
    `Clubs that reach **no** OVR in the band: **${noReach}** of ${summary.metrics.reach.length}.`
  );
  lines.push("");

  if (summary.metrics.verdictShift) {
    const shift = summary.metrics.verdictShift;
    lines.push("## `VERDICT_KASA` – a measurement, not a decision");
    lines.push("");
    lines.push(
      "`computeVerdict` calculates `ocena = pkt + trofea × VERDICT_TROFEUM + kasa × VERDICT_KASA − spadki × VERDICT_SPADEK`"
    );
    lines.push(
      "(`ocena` = score; `pkt`, `trofea`, `kasa`, `spadki` = points, trophies, cash, relegations) and compares it with `PROGI_WERDYKTU` (verdict thresholds). `VERDICT_KASA = 5` is **the same number as the historical `LEGACY_KASA`**"
    );
    lines.push(
      "and for the same reason: both converted cash into points at the old scale. Neither the plan nor the spec"
    );
    lines.push(
      "listed it among the constants that the activation reprices – so **it was left untouched**, and this is the measurement"
    );
    lines.push("that turns this into a decision to be made, not an oversight.");
    lines.push("");
    lines.push("| quantity | before | after |");
    lines.push("| --- | ---: | ---: |");
    lines.push(
      `| median final cash | ${num(shift.medianCashBefore, 2)} | ${num(shift.medianCashAfter, 2)} |`
    );
    lines.push(
      `| contribution of \`kasa × VERDICT_KASA\` to \`ocena\` | ${num(shift.contributionBefore, 1)} | ${num(shift.contributionAfter, 1)} |`
    );
    for (const row of shift.distribution) {
      lines.push(`| careers: ${row.title} | ${row.before} | ${row.after} |`);
    }
    lines.push("");
    lines.push("`ROZWIĄZANIE KONTRAKTU` = contract termination, the lowest verdict branch.");
    lines.push("");
    lines.push(
      `Careers that **certainly** changed the verdict rung: **${shift.changedClass}** of ${shift.careers} – these are moves between the lowest branch and one of the three higher ones.`
    );
    lines.push(
      `Among clubs **without** a European berth, where only the money changed: at least **${shift.changedClassWithoutBerth}** of ${shift.careersWithoutBerth}.`
    );
    lines.push(
      "This second number is the proper reading of the effect of `VERDICT_KASA` – the verdict of a club with a cup (a European campaign) also moves"
    );
    lines.push(
      "because the season 1 campaign changes squad strength, and through it the table and the points that the verdict rests on."
    );
    lines.push("");
    lines.push(
      "The resolution of this measurement is limited, and this has to be said plainly: the pre-activation snapshot"
    );
    lines.push(
      "records **whether** the verdict drew, not its title, so it tells the lowest branch from the other three,"
    );
    lines.push(
      "but not those three from each other. The number above is therefore a **floor** of the number of rung changes, not its"
    );
    lines.push(
      "exact value – a career that moved from the second branch to the third is invisible here."
    );
    lines.push("");
    lines.push(
      "**The decision belongs to the product owner.** If `VERDICT_KASA` is a **unit**, the conversion belongs to"
    );
    lines.push(
      "the activation commit, like both legacy multipliers. If it is a **calibration knob**, it waits for"
    );
    lines.push(
      "the joint calibration after spec 5, together with `handicapKadencja` (tenure handicap) and `PROGI_WERDYKTU`. This plan does not convert it."
    );
    lines.push("");
  }

  if (summary.metrics.freeAgents) {
    lines.push("## Wage burden of the WOLNY (free agent) card");
    lines.push("");
    lines.push(
      "| policy | signings | median unit share | overpayment / fee | within the 0.40–0.60 band |"
    );
    lines.push("| --- | ---: | ---: | ---: | --- |");
    for (const row of summary.metrics.freeAgents) {
      lines.push(
        `| ${row.policyName} | ${row.signings} | ${num(row.medianUnitShare, 4)} | ${num(row.achievedRatio, 4)} | ${row.withinBand ? "yes" : "**no**"} |`
      );
    }
    lines.push("");
  }

  if (summary.metrics.legacy) {
    lines.push("## Legacy unit");
    lines.push("");
    lines.push(
      "| quantity | historical product | new median | multiplier | rebuilt product | error |"
    );
    lines.push("| --- | ---: | ---: | ---: | ---: | ---: |");
    for (const row of summary.metrics.legacy) {
      lines.push(
        `| \`${row.quantity}\` | ${num(row.historicalProduct, 4)} | ${num(row.newMedian, 4)} | ${num(row.multiplier, 4)} | ${num(row.rebuiltProduct, 4)} | ${num(row.relativeError * 100, 2)}% |`
      );
    }
    lines.push("");
    lines.push("`kasa` = cash; `wartoscKadryMoj` = value of the squad players signed by the user.");
    lines.push("");
  }

  if (summary.metrics.rng) {
    const rng = summary.metrics.rng;
    lines.push("## RNG counter pairing");
    lines.push("");
    lines.push(
      "The activation changes what money is worth, not how many values a career draws – with two"
    );
    lines.push(
      "exceptions, both forced by the plan itself. The first season reproduces the real European"
    );
    lines.push(
      "places of 2026/27, so five clubs play a campaign that did not exist before, and a campaign"
    );
    lines.push(
      "draws. The second: `computeVerdict` scores the tenure **also from cash**, and the lowest of its"
    );
    lines.push(
      "four branches is the only one that returns without a draw – a career that cash moved across that"
    );
    lines.push("boundary uses one draw more or fewer and shifts the whole epilogue after it.");
    lines.push("");
    lines.push("| quantity | value |");
    lines.push("| --- | ---: |");
    lines.push(`| paired by (club, seed) | ${rng.pairs} |`);
    lines.push(`| identical | ${rng.identical} |`);
    lines.push(`| explained by the season 1 cup | ${rng.explainedByBerth} |`);
    lines.push(`| explained by the verdict branch | ${rng.explainedByVerdict} |`);
    lines.push(`| **unexplained** | **${rng.unexplained.length}** |`);
    lines.push(`| missing from the snapshot | ${rng.missing} |`);
    lines.push(
      `| **tenure changes at a club without a cup** | **${rng.tenureMovedWithoutBerth}** |`
    );
    lines.push("");
    lines.push(
      `Careers of the five clubs with a cup: ${rng.berth.careers}. A campaign uses a **variable** number of draws, so the difference is`
    );
    lines.push(
      `a wide distribution, not a fixed shift: p05 ${rng.berth.deltaP05}, median ${rng.berth.deltaMedian}, p95 ${rng.berth.deltaP95}.`
    );
    lines.push(
      `Of these, **${rng.berth.unchangedTally}** careers have an unchanged counter – and this is not a separate category needing its own`
    );
    lines.push(
      `cause, only the middle of this distribution. They are settled by \`pktA\` (points), which depends on squad strength and match randomness,`
    );
    lines.push(
      `but never on money: **${rng.berth.unchangedTallyAndPoints}** of them kept identical points, which means their stream in fact did not`
    );
    lines.push(
      `diverge, and the rest diverged and came back to the same total by chance. The other way round, **${rng.berth.movedTallySamePoints}** careers have`
    );
    lines.push("a different total with identical points.");
    lines.push("");
    lines.push(
      "The last two rows of the table are the gate. The zero in the second one says more than matching counters alone:"
    );
    lines.push(
      "the tenure of a club without a cup – the number of seasons played and the number of relegations – is untouched,"
    );
    lines.push("so the new economy has not silently shifted the game itself.");
    if (rng.unexplained.length > 0) {
      lines.push("");
      lines.push("| club | seed | before | after |");
      lines.push("| --- | ---: | ---: | ---: |");
      for (const row of rng.unexplained) {
        lines.push(`| ${row.club} | ${row.seed} | ${row.before} | ${row.after} |`);
      }
    }
    lines.push("");
  }

  // No trailing blank: the caller adds the closing newline, so ending on an
  // empty line here makes `git diff --check` flag the committed report.
  return lines.join("\n").trimEnd();
};

/** Nothing runs on import: the tests build small dumps by hand and must not
 * read a real one to do it. */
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

export { main as runFinanceActivationReport, counterfactualFee, parseCareerDump, parseSignings };

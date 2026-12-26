import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

import { HAGGLE_SALE_BONUS, KOSZTY_STALE } from "../src/data/balance";
import { CLUBS, ratingForClubId } from "../src/data/clubs";
import { financeProfileFor, LEAGUE_MERIT_POOL_PLN } from "../src/data/club-finance-profiles";
import { FIRST_DIVISION } from "../src/data/first-division";
import { RYNEK_OPIS } from "../src/data/market-states";
import { parseFlags } from "./cli-args";
import {
  clubBudgets,
  createShapeCache,
  deriveMoneyScale,
  domesticBuyingCapacity,
  KUPNO_MEDIAN_PRICE_DEVIATION,
  leagueForecast,
  observationsFor,
  MAX_BUDGET_SHARE,
  MIN_BUDGET_SHARE,
  OWNER_BUDGET_PERCENTILE,
  optionAVariantAt,
  type OptionAPoint,
  playabilityCheck,
  priceCohort,
  probeSpreadAcrossScales,
  searchSlope,
  SQUAD_MODEL_IDS,
  summariseCohort,
  summariseFit,
  type SpreadProbe,
  sumNormalisedLevel,
  WAGE_CRITERIA,
  WAGE_PIVOT,
  WIDE_SLOPE_PROBE,
  type BudgetRow,
  type BudgetClub,
  type BuyingCapacityRow,
  type CohortSummary,
  type FitSummary,
  type MoneyScaleCandidate,
  type PlayabilityRow,
  type SlopeSearch,
  type SquadModelId,
} from "./money-scale-core";
import {
  compareWithPinnedCurve,
  counterfactualKupnoFee,
  assertDumpReadable,
  FINANCE_BASELINE_SHA256,
  fitFreeAgentPremium,
  fittedValueCurve,
  FIRST_TEAM_WAGE_SHARE,
  loadSigningsByType,
  loadCareers,
  validateLegacyBaseline,
  PLAYER_WAGE_SHARE_OF_FIRST_TEAM,
  summariseSigningCohort,
  wagePopulation,
  type CohortBreakdown,
  type DumpDigest,
  type FreeAgentPremiumFit,
  type PinnedCurveComparison,
  type WagePopulation,
} from "./money-scale-inputs";
import { MAX_DOMESTIC_FEE } from "./value-curve-core";
import type { PositionCode } from "../src/data/types";
import { at } from "../src/logic/invariant";

/**
 * The money-scale measurement of step 3b.
 *
 * It reports CANDIDATES and readiness gates. Nothing here activates a
 * constant, and a run that finishes cleanly having found the spec's wage
 * criteria unreachable is a successful measurement, not a failure - which is
 * why the default exit code says "the measurement ran", and only
 * --require-feasible turns an unmet criterion into a non-zero status.
 */

export const MONEY_SCALE_TOOL_VERSION = "1.0.0";

/** The thirteen active policies of the pinned baseline, so the free-agent
 * cohort can name the ones that signed nobody instead of leaving their
 * absence invisible. */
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

/**
 * The squad model the derived candidates are computed from.
 *
 * The generator model, since the spec settled it there on 2026-09-09: what a
 * club actually pays is the truth about its burden, and the squad the game
 * draws prices its bench 3 to 12 ovr below the eleven. The screen projection
 * stays measured beside it, now as the size of the simplification the spec
 * used to carry - the two differ by about a fifth, so mixing a constant
 * fitted on one with shapes from the other is wrong by that much.
 */
export const REFERENCE_SQUAD_MODEL: SquadModelId = "generator-expectation";

/** Difference between the two squad models, above which the report calls the
 * disagreement material and asks for a decision before activation. */
const MATERIAL_MODEL_DIFFERENCE = 0.05;

/**
 * Uncertainty bands on the two European corrections the manifest marks
 * `estimated`. Both come from the manifest's own notes, and both move only
 * the RECURRING base, never the wage-fit target, which reads total revenue.
 */
const EUROPEAN_CORRECTION_BANDS = [
  { clubId: "slask-wroclaw", shortName: "Śląsk", lowPln: 6_800_000, highPln: 7_700_000 },
  { clubId: "wisla-krakow", shortName: "Wisła K.", lowPln: 5_300_000, highPln: 6_600_000 },
] as const;

export type ModelFit = {
  readonly model: SquadModelId;
  readonly search: SlopeSearch;
  readonly reference: FitSummary;
  readonly sumNormalised: FitSummary;
  /** Whether the fine scan's verdict survives outside its own range. */
  readonly wideProbe: SpreadProbe;
};

/**
 * One candidate slope under option A, where the level is fixed by matching the
 * aggregate rather than by minimising the reference loss.
 *
 * Exists because the aggregate ALONE identifies nothing: for any slope there
 * is a level that hits the sum exactly, so option A needs a companion
 * condition. These are the consequences that condition has to be chosen
 * against - what a single player earns, which is the one piece of evidence
 * the aggregate does not contain.
 */
export type OptionAVariant = OptionAPoint;

/** Recompute owner support from each variant's base budgets, before its floor. */
export const budgetPolicyVariant = (
  clubs: readonly BudgetClub[],
  divisor: number,
  label: string,
  minShare: number,
  floor: number,
  firstYearCost: number
): BudgetPolicyVariant => {
  const baseline = clubBudgets(clubs, divisor);
  const variant = clubBudgets(
    clubs.map((club) => ({
      ...club,
      reportedBudgetShare: Math.max(club.reportedBudgetShare ?? MIN_BUDGET_SHARE, minShare),
    })),
    divisor
  );
  const rows = variant.map((row, i) => ({
    budget: Math.max(row.budget, floor),
    previous: at(baseline, i, "baseline budget row").budget,
    row,
  }));
  const maxImpliedShare = Math.max(
    ...rows.filter((r) => !r.row.ownerException).map((r) => r.budget / r.row.recurringGameMillions)
  );
  return {
    label,
    minShare,
    floor,
    playableClubs: rows.filter((r) => r.budget >= firstYearCost).length,
    clubsLifted: rows.filter((r) => r.budget > r.previous + 1e-9).length,
    maxImpliedShare,
    maxShareExceeded: maxImpliedShare > MAX_BUDGET_SHARE + 1e-9,
    extraBudgetGranted: rows.reduce((sum, r) => sum + r.budget - r.previous, 0),
  };
};

/**
 * A way of making the smallest clubs able to buy, and what it costs elsewhere.
 *
 * The share and the floor fail differently and that is the whole point of
 * showing them together: raising the share lifts every club in proportion and
 * leaves the poorest still poorest, while an absolute floor lifts only those
 * below it - and pushes their implied share past MAX_BUDGET_SHARE, which the
 * spec set as a ceiling.
 */
export type BudgetPolicyVariant = {
  readonly label: string;
  readonly minShare: number;
  /** Absolute floor in game millions; zero means none. */
  readonly floor: number;
  readonly playableClubs: number;
  readonly clubsLifted: number;
  /** Highest share any club ends up on, after the floor. */
  readonly maxImpliedShare: number;
  readonly maxShareExceeded: boolean;
  readonly extraBudgetGranted: number;
};

export type FixedCostVariant = {
  readonly fixedCosts: number;
  readonly pricePerGameMillionPln: number;
  readonly wageAtPivot: number;
  readonly leaguePrizeRate: number;
  readonly playableClubs: number;
};

export type EuropeanSensitivity = {
  readonly clubId: string;
  readonly shortName: string;
  readonly lowPln: number;
  readonly highPln: number;
  readonly recurringAtLowPln: number;
  readonly recurringAtHighPln: number;
  readonly pricePerGameMillionAtLowPln: number;
  readonly pricePerGameMillionAtHighPln: number;
};

export type MoneyScaleResult = {
  readonly toolVersion: string;
  readonly status: "measured" | "blocked";
  readonly blockers: readonly string[];
  readonly openDecisions: readonly string[];
  readonly population: WagePopulation;
  readonly fits: readonly ModelFit[];
  readonly referenceModel: SquadModelId;
  readonly modelDifference: number;
  readonly modelDifferenceMaterial: boolean;
  readonly forecast: readonly { readonly shortName: string; readonly place: number }[];
  readonly scale: MoneyScaleCandidate;
  readonly budgets: readonly BudgetRow[];
  readonly playability: readonly PlayabilityRow[];
  readonly capacities: readonly BuyingCapacityRow[];
  readonly cohort: CohortSummary;
  readonly purchaseCohort: CohortBreakdown;
  readonly optionAVariants: readonly OptionAVariant[];
  readonly budgetPolicies: readonly BudgetPolicyVariant[];
  readonly fixedCostVariants: readonly FixedCostVariant[];
  readonly europeanSensitivity: readonly EuropeanSensitivity[];
  readonly curve: PinnedCurveComparison;
  readonly freeAgents: {
    readonly breakdown: CohortBreakdown;
    readonly fit: FreeAgentPremiumFit;
    readonly digest: DumpDigest;
  } | null;
  readonly legacy: unknown;
};

export type MoneyScaleOptions = {
  readonly signingsPath: string;
  readonly legacyBaselinePath: string;
};

/**
 * Runs the whole measurement once.
 *
 * The value fit, both wage fits and the squad shapes are each computed a
 * single time and handed to every consumer. Recomputing them per section
 * would multiply a half-second grid and a two-hundred-thousand-point scan by
 * however many tables happen to want them.
 */
export const runMoneyScaleFit = async (options: MoneyScaleOptions): Promise<MoneyScaleResult> => {
  // Inputs first, before a minute of fitting: a missing dump or an unreadable
  // baseline is a typo, and it should read as one rather than as a slow run.
  assertDumpReadable(options.signingsPath);
  const legacy = validateLegacyBaseline(
    JSON.parse(readFileSync(options.legacyBaselinePath, "utf8"))
  );

  const population = wagePopulation();
  const cache = createShapeCache();
  const fits: ModelFit[] = SQUAD_MODEL_IDS.map((model) => {
    const observationsAt = observationsFor(population.main, model, cache);
    const search = searchSlope(observationsAt);
    const observations = observationsAt(search.refined.slope);
    return {
      model,
      search,
      reference: summariseFit(observations, search.refined.level),
      sumNormalised: summariseFit(observations, sumNormalisedLevel(observations)),
      wideProbe: probeSpreadAcrossScales(observationsAt),
    };
  });

  const reference = fits.find((fit) => fit.model === REFERENCE_SQUAD_MODEL);
  if (!reference) throw new Error(`no fit for the reference model ${REFERENCE_SQUAD_MODEL}`);
  const other = fits.find((fit) => fit.model !== REFERENCE_SQUAD_MODEL);
  const modelDifference = other
    ? Math.abs(other.reference.level - reference.reference.level) / reference.reference.level
    : 0;

  const members = CLUBS.map((club) => ({
    clubId: club.clubId,
    shortName: club.shortName,
    rating: ratingForClubId(club.clubId),
  }));
  const forecast = leagueForecast(members);
  const payrollOf = (clubId: string, rating: { attack: number; defence: number }): number =>
    reference.reference.level *
    cache.shape(clubId, rating, REFERENCE_SQUAD_MODEL, reference.search.refined.slope);

  const scaleClubs = members.map((member, index) => ({
    clubId: member.clubId,
    shortName: member.shortName,
    recurringRevenuePln: financeProfileFor(member.clubId).recurringRevenuePln,
    fittedPayrollPln: payrollOf(member.clubId, member.rating),
    forecastPlace: at(forecast, index, "club forecast").expectedPlace,
  }));
  const scale = deriveMoneyScale(
    scaleClubs,
    LEAGUE_MERIT_POOL_PLN,
    KOSZTY_STALE,
    reference.reference.level
  );

  const budgets = clubBudgets(
    CLUBS.map((club) => ({
      clubId: club.clubId,
      shortName: club.shortName,
      recurringRevenuePln: financeProfileFor(club.clubId).recurringRevenuePln,
      backerBudgetPercentile: financeProfileFor(club.clubId).backerBudgetPercentile,
    })),
    scale.pricePerGameMillionPln
  );
  const capacities = domesticBuyingCapacity(
    [...CLUBS, ...FIRST_DIVISION].map((club) => ({
      clubId: club.clubId,
      shortName: club.shortName,
      recurringRevenuePln: financeProfileFor(club.clubId).recurringRevenuePln,
    })),
    scale.pricePerGameMillionPln,
    MAX_DOMESTIC_FEE,
    HAGGLE_SALE_BONUS
  );

  const curveFit = fittedValueCurve();
  const wageParams = {
    wageAtPivot: scale.wageAtPivot,
    wageSlope: reference.search.refined.slope,
  };

  // Both offer types in one pass. The playability question of chapter 3.5 is
  // about a median KUPNO card, so it must be answered on the KUPNO cohort;
  // asking it of the WOLNY cohort would price a veteran free agent (median
  // ovr 74, age 32) as though it were the card a club normally buys.
  const { byType, digest } = await loadSigningsByType(
    options.signingsPath,
    ["KUPNO", "WOLNY"],
    FINANCE_BASELINE_SHA256.signings
  );
  const purchases = byType.get("KUPNO") ?? [];
  const freeAgentRows = byType.get("WOLNY") ?? [];

  // The reference fee depends on the value curve and the market, never on the
  // wage slope, so it is computed once and reused by every option-A row. Nine
  // rows would otherwise repeat 320k curve evaluations apiece.
  const referenceFees = new Map<(typeof freeAgentRows)[number], number>(
    freeAgentRows.map((row) => [
      row,
      counterfactualKupnoFee(
        row.ovr,
        row.age,
        row.position,
        curveFit.params,
        RYNEK_OPIS.spokoj.mnoznikCeny
      ),
    ])
  );
  const referenceFeeOf = (row: (typeof freeAgentRows)[number]): number => {
    const fee = referenceFees.get(row);
    if (fee === undefined) throw new Error("no reference fee for a free-agent row");
    return fee;
  };

  const freeAgents: MoneyScaleResult["freeAgents"] = {
    breakdown: summariseSigningCohort(freeAgentRows, [...ACTIVE_POLICIES]),
    fit: fitFreeAgentPremium(freeAgentRows, wageParams, referenceFeeOf),
    digest,
  };
  const purchaseBreakdown = summariseSigningCohort(purchases, [...ACTIVE_POLICIES]);
  const cohortPlayers = purchases.map((row) => ({
    ovr: row.ovr,
    age: row.age,
    pos: row.position,
  }));
  // priceCohort applies the median deviation itself, so the price function
  // here returns the bare market value.
  const priceOf = (player: { ovr: number; age: number; pos: PositionCode }): number =>
    counterfactualKupnoFee(
      player.ovr,
      player.age,
      player.pos,
      curveFit.params,
      RYNEK_OPIS.spokoj.mnoznikCeny,
      1
    );
  const cohort = summariseCohort(
    priceCohort(cohortPlayers, wageParams, priceOf, RYNEK_OPIS.spokoj.mnoznikCeny)
  );

  const playability = playabilityCheck(budgets, cohort.medianFirstYearCost);

  const referenceAt = observationsFor(population.main, REFERENCE_SQUAD_MODEL, cache);
  const WAGE_PROBE_OVRS = [60, 70, 80, 90] as const;
  const optionAVariants: OptionAVariant[] = [4, 6, 8, 10, 12, 14.58, 16, 18, 20].map((slope) =>
    optionAVariantAt(
      slope,
      referenceAt(slope),
      members.map((member, index) => ({
        clubId: member.clubId,
        shortName: member.shortName,
        recurringRevenuePln: financeProfileFor(member.clubId).recurringRevenuePln,
        shape: cache.shape(member.clubId, member.rating, REFERENCE_SQUAD_MODEL, slope),
        forecastPlace: at(forecast, index, "club forecast").expectedPlace,
      })),
      LEAGUE_MERIT_POOL_PLN,
      KOSZTY_STALE,
      WAGE_PROBE_OVRS,
      // Priced again per row: the fee is anchored in real euro and does not
      // move, but the wage rides on this row's own curve, so the cost a club
      // has to clear is not the one measured at the reference slope.
      (params) =>
        summariseCohort(priceCohort(cohortPlayers, params, priceOf, RYNEK_OPIS.spokoj.mnoznikCeny))
          .medianFirstYearCost,
      // The same coupling, and the one that survived the first review: the
      // premium is two seasons of wage against a fee that does not move, so it
      // belongs to the curve it was fitted on.
      (params) => fitFreeAgentPremium(freeAgentRows, params, referenceFeeOf).premium
    )
  );

  const budgetPolicy = (label: string, minShare: number, floor: number): BudgetPolicyVariant =>
    budgetPolicyVariant(
      CLUBS.map((club) => ({
        clubId: club.clubId,
        shortName: club.shortName,
        recurringRevenuePln: financeProfileFor(club.clubId).recurringRevenuePln,
        backerBudgetPercentile: financeProfileFor(club.clubId).backerBudgetPercentile,
      })),
      scale.pricePerGameMillionPln,
      label,
      minShare,
      floor,
      cohort.medianFirstYearCost
    );
  const budgetPolicies: BudgetPolicyVariant[] = [
    budgetPolicy("today: share 0.18, no floor", MIN_BUDGET_SHARE, 0),
    budgetPolicy("share raised to the maximum of the spec", MAX_BUDGET_SHARE, 0),
    budgetPolicy("floor = median first-year cost", MIN_BUDGET_SHARE, cohort.medianFirstYearCost),
    budgetPolicy("floor = median fee", MIN_BUDGET_SHARE, cohort.medianFee),
  ];

  const fixedCostVariants: FixedCostVariant[] = [KOSZTY_STALE, 0.9, 0.75, 0.6].map((fixedCosts) => {
    const variant = deriveMoneyScale(
      scaleClubs,
      LEAGUE_MERIT_POOL_PLN,
      fixedCosts,
      reference.reference.level
    );
    const variantBudgets = clubBudgets(
      CLUBS.map((club) => ({
        clubId: club.clubId,
        shortName: club.shortName,
        recurringRevenuePln: financeProfileFor(club.clubId).recurringRevenuePln,
        backerBudgetPercentile: financeProfileFor(club.clubId).backerBudgetPercentile,
      })),
      variant.pricePerGameMillionPln
    );
    // A different money scale reprices the cohort: the wage moves with
    // wageAtPivot, the fee does not, because transfer prices are anchored in
    // real millions of euro and cross into the game's unit one to one. So the
    // whole cohort is priced again rather than the median being rescaled -
    // the median of a sum is not the sum of rescaled medians.
    const variantCohort = summariseCohort(
      priceCohort(
        cohortPlayers,
        { wageAtPivot: variant.wageAtPivot, wageSlope: reference.search.refined.slope },
        priceOf,
        RYNEK_OPIS.spokoj.mnoznikCeny
      )
    );
    return {
      fixedCosts,
      pricePerGameMillionPln: variant.pricePerGameMillionPln,
      wageAtPivot: variant.wageAtPivot,
      leaguePrizeRate: variant.leaguePrizeRate,
      playableClubs: playabilityCheck(variantBudgets, variantCohort.medianFirstYearCost).filter(
        (row) => row.playable
      ).length,
    };
  });

  const europeanSensitivity: EuropeanSensitivity[] = EUROPEAN_CORRECTION_BANDS.map((band) => {
    const profile = financeProfileFor(band.clubId);
    const withCorrection = (correction: number): number =>
      profile.recurringRevenuePln + profile.europeanRevenuePln - correction;
    const scaleWith = (correction: number): number =>
      deriveMoneyScale(
        scaleClubs.map((club) =>
          club.clubId === band.clubId
            ? { ...club, recurringRevenuePln: withCorrection(correction) }
            : club
        ),
        LEAGUE_MERIT_POOL_PLN,
        KOSZTY_STALE,
        reference.reference.level
      ).pricePerGameMillionPln;
    return {
      clubId: band.clubId,
      shortName: band.shortName,
      lowPln: band.lowPln,
      highPln: band.highPln,
      recurringAtLowPln: withCorrection(band.lowPln),
      recurringAtHighPln: withCorrection(band.highPln),
      pricePerGameMillionAtLowPln: scaleWith(band.lowPln),
      pricePerGameMillionAtHighPln: scaleWith(band.highPln),
    };
  });

  const blockers: string[] = [];
  for (const fit of fits) {
    if (fit.search.scan.every((point) => point.joint.length === 0)) {
      blockers.push(
        `${fit.model}: no slope in [${at(fit.search.scan, 0, "first scan point").slope}, ` +
          `${at(fit.search.scan, fit.search.scan.length - 1, "last scan point").slope}] meets both wage criteria ` +
          `at any level`
      );
    }
  }
  const unplayable = playability.filter((row) => !row.playable);
  if (unplayable.length > 0) {
    blockers.push(
      `${unplayable.length} of ${playability.length} clubs cannot afford one median ` +
        `KUPNO card and its first-year wage`
    );
  }
  if (freeAgents && !freeAgents.fit.withinSpecBand) {
    blockers.push(
      `free-agent overpay ${freeAgents.fit.achievedRatio.toFixed(3)} of the reference fee is ` +
        `outside the spec's 0.40-0.60 band`
    );
  }
  const curveComparison = compareWithPinnedCurve(curveFit);
  if (!curveComparison.matches) {
    blockers.push("the step-3a curve no longer matches its report");
  }

  const openDecisions = [
    "**Settled 2026-09-09** by a decision of the product owner: " +
      "the wage criteria of §4 are replaced by option A with slope 12.00. The tool still reports " +
      "feasibility alone and does not pick a row – the option A table above is the evidence " +
      "on which that decision was based.",
    "**Settled 2026-09-09** (the same document): budget playability is fixed by " +
      "an absolute floor of 0.75 million game EUR, as an explicit exception to `MAX_BUDGET_SHARE`. " +
      "The fixed-cost variant is rejected – it is the only one that derives `D` anew and shifts " +
      "the whole scale.",
    "**Open:** step 4 must re-measure the money scale on full " +
      "`finance-control` careers. The identity solved here centres the median of the one-year " +
      "surplus and is a starting approximation, not the criterion of §12.2.",
    "**Open:** the criteria of §4 have to be rewritten in the spec together with the activation. Today the spec " +
      "still states median ≤ 15% and maximum ≤ 30%, marked as unreachable.",
  ];

  return {
    toolVersion: MONEY_SCALE_TOOL_VERSION,
    status: blockers.length === 0 ? "measured" : "blocked",
    blockers,
    openDecisions,
    population,
    fits,
    referenceModel: REFERENCE_SQUAD_MODEL,
    modelDifference,
    modelDifferenceMaterial: modelDifference > MATERIAL_MODEL_DIFFERENCE,
    forecast: forecast.map((entry) => ({
      shortName: entry.shortName,
      place: entry.expectedPlace,
    })),
    scale,
    budgets,
    playability,
    capacities,
    cohort,
    purchaseCohort: purchaseBreakdown,
    optionAVariants,
    budgetPolicies,
    fixedCostVariants,
    europeanSensitivity,
    curve: curveComparison,
    freeAgents,
    legacy,
  };
};

/** Windows hands back backslashes, and a report regenerated there would differ
 * from the pinned one in nothing but separators. The path is provenance, so it
 * is normalised for display rather than left platform-dependent. */
const displayPath = (path: string): string => path.split("\\").join("/");

const num = (value: number, digits = 2): string => value.toFixed(digits).replace("-", "−");

const mln = (pln: number): string => num(pln / 1e6);

export const renderReport = (result: MoneyScaleResult): string => {
  const lines: string[] = [];
  const push = (...rows: string[]): void => {
    lines.push(...rows);
  };

  push(
    "# Money and wage scale – measurement",
    "",
    `**Status: ${result.status === "measured" ? "MEASURED" : "BLOCKED"}.**`,
    "",
    "This is a **measurement**, not consent to activation. All the numbers below are",
    "**candidates**, not constants ready to be entered. None of them changes",
    "`src/`; activation requires a decision of the product owner and a measurement of full careers",
    "in step 4.",
    "",
    `Tool version: **${result.toolVersion}**. Reference model: \`${result.referenceModel}\`.`,
    ""
  );

  if (result.blockers.length > 0) {
    push("## What blocks activation", "");
    for (const blocker of result.blockers) push(`- ${blocker}`);
    push("");
  }

  push(
    "## Method",
    "",
    "Fit target: `totalRevenuePln × wageToRevenueRatio × " +
      `${FIRST_TEAM_WAGE_SHARE} × ${PLAYER_WAGE_SHARE_OF_FIRST_TEAM}\`. The first share is **reported**`,
    "(the wage split in the GT report), the second is **estimated** (the share of the players alone in the",
    "first-team wages). The two must not both be called reported.",
    "",
    `\`WAGE_PIVOT\` is pinned at **${WAGE_PIVOT}** and is not fitted.`,
    "The reference loss is the **sum of squared logarithms of the residuals**, each club with equal weight.",
    "It **is not** a minimization of the median APE or of the maximum APE – the acceptance criteria of the spec",
    "are checked separately, at a **free level**, and not at the point of this loss.",
    "",
    "The wage error `predicted − reportedTarget` **is not the club's financial balance**",
    "and must not be called a deficit.",
    "",
    "## Population",
    "",
    `Main (reported, playable, comparable): **${result.population.main.length}** clubs.`,
    "",
    "| club | total revenue (PLN million) | wage ratio | wage target (PLN million) |",
    "| --- | ---: | ---: | ---: |",
    ...result.population.main.map(
      (member) =>
        `| ${member.shortName} | ${mln(member.totalRevenuePln)} | ${num(member.wageToRevenueRatio)} | ${mln(member.targetPayrollPln)} |`
    ),
    "",
    "Sensitivity (reported and playable, left out of the reference fit):",
    "",
    "| club | reason |",
    "| --- | --- |",
    ...result.population.sensitivity.map(
      (entry) => `| ${entry.member.shortName} | ${entry.reason} |`
    ),
    "",
    "Excluded:",
    "",
    "| club | reason |",
    "| --- | --- |",
    ...result.population.excluded.map((entry) => `| ${entry.shortName} | ${entry.reason} |`),
    "",
    "**The GT-EKS asterisk next to Motor, Lechia and GKS refers to the 2023/2024 column**, not",
    "2024/2025 – checked against the legend of the wage chart (p. 19) and the club pages.",
    "Their current ratios are therefore comparable; Motor and GKS go into sensitivity",
    "as a precaution, as clubs in their first season after promotion, and not because the data is bad.",
    "Lechia drops out earlier – it cannot be played.",
    ""
  );

  push("## Wage fit and feasibility", "");
  for (const fit of result.fits) {
    const first = at(fit.search.scan, 0, "first scan point");
    const last = at(fit.search.scan, fit.search.scan.length - 1, "last scan point");
    push(
      `### Model \`${fit.model}\``,
      "",
      `Slope: **${num(fit.search.refined.slope, 4)}**, level: **${mln(fit.reference.level)} million PLN**.`,
      `Grid minimum: ${num(fit.search.gridBest.slope, 2)}; ` +
        `${fit.search.atRangeBoundary ? "**at the edge of the range – bounded by the range, not global**" : "inside the range"}.`,
      `Local minima on the grid: **${fit.search.localMinimaCount}** ` +
        `(${fit.search.localMinimaCount === 1 ? "consistent with unimodality" : "unimodality does NOT hold"}), ` +
        `ties: ${fit.search.gridTies}.`,
      `Refinement: ${fit.search.refineIterations} iterations, ` +
        `${fit.search.refineConverged ? "converged to 1e-6" : "**did not converge within the iteration limit**"}.`,
      "",
      `Median APE: **${num(fit.reference.medianApePercent)}%** (criterion ≤ ${WAGE_CRITERIA.medianTolerance * 100}%), ` +
        `maximum: **${num(fit.reference.maxApePercent)}%** (criterion ≤ ${WAGE_CRITERIA.maxTolerance * 100}%).`,
      `Target sum: ${mln(fit.reference.targetSum)} million PLN, predicted sum: ${mln(fit.reference.predictedSum)} million PLN, ` +
        `**relative error of the fit population sum**: ${num(fit.reference.sumRelativeErrorPercent)}%.`,
      "",
      "Feasibility checked at a **free level**, separately for each slope",
      `in the range [${first.slope}, ${last.slope}] with a step of 0.01:`,
      "",
      `- slopes meeting **both** criteria at once: **${fit.search.scan.filter((point) => point.joint.length > 0).length}** of ${fit.search.scan.length}`,
      `- witness of the maximum criterion at the optimum: **${fit.search.refined.maxWitness.high.id}** versus ` +
        `**${fit.search.refined.maxWitness.low.id}**, spread ${num(fit.search.refined.maxWitness.spread, 3)} ` +
        `against an allowed ${num(fit.search.refined.maxWitness.allowedSpread, 3)}`,
      `- smallest spread in the whole range: ` +
        `**${num(Math.min(...fit.search.scan.map((point) => point.maxWitness.spread)), 3)}**`,
      "",
      "The pair of clubs named above is a **certificate for this slope**: no level",
      "lies within the band of both at once while their spread exceeds `(1+t)/(1−t)`. The witness",
      "does change with the slope, however, so **this is not a proof independent of `s`** –",
      "the probe below checks additional slopes and does not prove infeasibility for the continuum.",
      "",
      `Log-uniform probe over \`[${WIDE_SLOPE_PROBE.min}; ${WIDE_SLOPE_PROBE.max}]\`, ` +
        `${WIDE_SLOPE_PROBE.points} points, beyond the scan range:`,
      "",
      `- smallest spread in the whole probe: **${num(fit.wideProbe.minSpread, 3)}** at slope ${num(fit.wideProbe.minSpreadSlope, 2)}`,
      `- spread for a flat curve (\`s → ∞\`): **${num(fit.wideProbe.limitSpread, 3)}** = \`max(target)/min(target)\``,
      `- allowed: ${num(fit.wideProbe.allowedSpread, 3)}`,
      `- feasible anywhere: **${fit.wideProbe.anyFeasible ? "yes" : "no"}**`,
      "",
      "The limit at `s → ∞` describes the flat curve only:",
      "with a flat curve the shape of every club tends to the size of the squad, the same for",
      "all, so the quotients depend on the targets alone. The spread of the targets themselves exceeds",
      "the allowed one for the current data; the probe additionally checks selected finite slopes.",
      "",
      "The numerical verdict covers the points examined, also outside `[2, 20]`, and the flat limit.",
      "It does not mathematically rule out a solution between the samples or beyond the probe.",
      "",
      "| club | target (PLN million) | predicted (PLN million) | signed error | absolute error |",
      "| --- | ---: | ---: | ---: | ---: |",
      ...[...fit.reference.residuals]
        .sort((a, b) => b.absoluteErrorPercent - a.absoluteErrorPercent)
        .map(
          (residual) =>
            `| ${residual.id} | ${mln(residual.target)} | ${mln(residual.predicted)} | ` +
            `${num(residual.signedErrorPercent)}% | ${num(residual.absoluteErrorPercent)}% |`
        ),
      "",
      "Diagnostic A (normalization to the sum): level " +
        `${mln(fit.sumNormalised.level)} million PLN, median APE ${num(fit.sumNormalised.medianApePercent)}%, ` +
        `maximum ${num(fit.sumNormalised.maxApePercent)}%, sum error ${num(fit.sumNormalised.sumRelativeErrorPercent)}%.`,
      "**Matching the sum alone does not identify the slope** – for every slope there is a level",
      "that hits the sum exactly.",
      ""
    );
  }

  const referenceFit = result.fits.find((fit) => fit.model === result.referenceModel);
  if (!referenceFit) throw new Error(`no fit for the reference model ${result.referenceModel}`);
  const candidateSlope = referenceFit.search.refined.slope;
  /** Today's curve, from src/logic/wages.ts, quoted so the report can show the
   * direction of the change rather than assert it. */
  const legacyWage = (ovr: number): number => 0.066 * Math.exp((ovr - 58) / 8.5);
  const candidateWage = (ovr: number): number =>
    result.scale.wageAtPivot * Math.exp((ovr - WAGE_PIVOT) / candidateSlope);

  push(
    "### Option A across slopes: what selects the slope",
    "",
    "The level is set here by **condition A** – it hits the sum of the fit population exactly,",
    "at every slope. So the sum cannot be the only criterion: all the rows",
    "below meet it perfectly and differ only in the **individual wage**. This is the table",
    "to use when choosing the accompanying condition.",
    "",
    "`D` is **derived anew** in every row, because the scale follows the fitted wage bill.",
    "For the same reason **the cost of the median card and playability are also counted per row**:",
    "the fee is anchored in real euro and does not move, but the wage rides on the curve of",
    "the given row, so the threshold a club has to cover is not the one measured at the",
    "reference slope. The budget policy table below stands on the reference row.",
    "",
    "| slope | D (PLN million) | OVR 60 | OVR 70 | OVR 80 | OVR 90 | OVR 90 / richest revenue | OVR 90 / poorest revenue | median APE | max APE | 1st-year cost | playable | floor for 18/18 | `WOLNY_WAGE_PREMIUM` |",
    "| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...result.optionAVariants.map((variant) => {
      const wage = (ovr: number): string =>
        num(variant.wageByOvr.find((entry) => entry.ovr === ovr)?.wage ?? 0, 3);
      return (
        `| ${num(variant.slope, 2)} | ${mln(variant.pricePerGameMillionPln)} | ` +
        `${wage(60)} | ${wage(70)} | ${wage(80)} | ${wage(90)} | ` +
        `${num(variant.topWageShareRichest * 100, 1)}% | ${num(variant.topWageSharePoorest * 100, 1)}% | ` +
        `${num(variant.medianApePercent)}% | ${num(variant.maxApePercent)}% | ` +
        `${num(variant.medianFirstYearCost, 3)} | ${variant.playableAtMinShare} / ${variant.clubCount} | ` +
        `${num(variant.floorForFullPlayability, 3)} | ${num(variant.freeAgentPremium, 4)} |`
      );
    }),
    "",
    "**The last four columns tie the slope decision to the rest of the constants.** The decisions",
    "on the slope and on the budgets were made 2026-09-09, but the coupling remains and applies",
    "to every revision of them: the choice of slope moves",
    "`D`, and through `D` the budgets and the first-year cost – so a floor read from the reference",
    "row would be a floor for a slope that nobody chose. The floor",
    "that guarantees the playability of all clubs is exactly the cost of the median card **at the",
    "same slope**.",
    "",
    "Wage amounts in **million game EUR**, per year. The two share columns say how much one OVR 90 player",
    "eats of the whole annual revenue of the richest and of the poorest club – this is a quantity that",
    "can be judged **without a model**, and the only independent information the aggregate does not contain.",
    "",
    "The APE columns are here a **consequence, not a target**: they show what a given slope costs on",
    "the club side, since the criteria of §4 are unreachable anyway (section above).",
    "",
    "**The tool does not pick a row.**",
    "",
    "### Divergence from the earlier recipe for the wage curve",
    "",
    "This document says outright: “The exponent 8.5 must be **lowered** (a steeper curve), and the base",
    "**raised**”. The fit did **the opposite in both parameters** and that is a result, not",
    "a fault – but a reader of the spec expects a steeper curve, so the divergence has to be stated here.",
    "",
    `Slope: **8.5 → ${num(candidateSlope, 2)}** (higher means **flatter**).`,
    "",
    "| OVR | today | candidate |",
    "| ---: | ---: | ---: |",
    ...[60, 70, 80, 90].map(
      (ovr) => `| ${ovr} | ${num(legacyWage(ovr), 3)} | ${num(candidateWage(ovr), 3)} |`
    ),
    "",
    `The wage range OVR 60→90 falls from **${num(legacyWage(90) / legacyWage(60), 1)}×** to ` +
      `**${num(candidateWage(90) / candidateWage(60), 1)}×**.`,
    "",
    "Two causes, both verifiable, neither invalidates the fit:",
    "",
    "1. **The “3× too flat” diagnosis mixed units.** Legia's target of 16.74 million € in that table",
    "   is `71.96 million PLN / 4.30`, that is **real** euro; the column “in the game today” was in **old",
    "   game euro**. A common unit error does not, however, explain the growing multiple (Legia 2.9×,",
    "   Puszcza 1.8×, Stal 1.1×), so the direction of that diagnosis is not itself refuted by this.",
    "2. **The diagnosis is older than today's squad generator.** It was made with `sila` (the old club strength rating),",
    "   and `formationTargetOvr` today squeezes the designed squads into a narrow OVR band. It is the same",
    "   compression that stands behind the infeasibility of the criteria: a steeper curve would pull apart",
    "   clubs with similar ratings and different revenues even more, not less.",
    "",
    "**The earlier recipe was withdrawn 2026-09-09** – with an explicit annotation in that",
    "document, not silently. The table of multiples stays there as a record of the observation from that",
    "moment; the result from this report applies.",
    "",
    "### Both models side by side",
    "",
    `Difference in levels: **${num(result.modelDifference * 100)}%**` +
      `${result.modelDifferenceMaterial ? " – **material: the models must not be mixed**" : " – below the materiality threshold"}.`,
    "",
    "Spec §6 has since 2026-09-09 named the **generator model** as the contract of forecast and wages.",
    "The screen projection remains a diagnostic of the historical simplification.",
    ""
  );

  push(
    "## Money scale and prize ladder",
    "",
    "Candidate derived from the identity: `surplus = recurring − fittedPayroll +",
    "pool × (19 − forecastPlace) / 171`, `D = median(surplus) / KOSZTY_STALE`.",
    "",
    `Manifest pool: **${mln(LEAGUE_MERIT_POOL_PLN)} million PLN**. \`KOSZTY_STALE\` (fixed costs) = **${num(KOSZTY_STALE)}** – an input, not a knob.`,
    "",
    `| quantity | candidate |`,
    `| --- | ---: |`,
    `| D (PLN per 1 million game EUR) | ${mln(result.scale.pricePerGameMillionPln)} million |`,
    `| \`LEAGUE_PRIZE_RATE\` | ${num(result.scale.leaguePrizeRate, 4)} |`,
    `| \`WAGE_AT_PIVOT\` | ${num(result.scale.wageAtPivot, 4)} |`,
    `| \`wageSlope\` | ${num(result.fits.find((fit) => fit.model === result.referenceModel)!.search.refined.slope, 4)} |`,
    `| median surplus | ${mln(result.scale.medianSurplusPln)} million PLN |`,
    "",
    "D **is not an exchange rate**: transfer prices are anchored in real millions of EUR",
    "and cross into the game's unit 1:1.",
    "",
    "**This is a starting approximation, not proof that §12.2 is met.** There the criterion reads:",
    "the median of the club medians of the balances of full `finance-control` careers within 0.25 million",
    "of zero. Development, relegations and changes of the league line-up do not vanish from solving this identity.",
    "",
    "| club | revenue | wages | prize ladder | balance after fixed costs |",
    "| --- | ---: | ---: | ---: | ---: |",
    ...[...result.scale.surpluses]
      .sort((a, b) => b.surplusPln - a.surplusPln)
      .map((entry) => {
        const d = result.scale.pricePerGameMillionPln;
        return (
          `| ${entry.shortName} | ${num(entry.recurringRevenuePln / d)} | ${num(entry.fittedPayrollPln / d)} | ` +
          `${num(entry.leaguePrizePln / d)} | ${num(entry.surplusPln / d - KOSZTY_STALE)} |`
        );
      }),
    "",
    "Amounts in this table are in **million game EUR**. The signed residuals of structurally",
    "deficit and surplus clubs **are to stay visible**, not be erased by a correction.",
    "",
    "Forecast places (from `expectedPlace`, engine semantics – ties give the same place,",
    "so the set need not be a permutation of 1–18):",
    "",
    result.forecast.map((entry) => `${entry.shortName}: ${entry.place}`).join(" · "),
    ""
  );

  push(
    "## Budgets and playability",
    "",
    `Base share **${num(MIN_BUDGET_SHARE)}**, maximum **${num(MAX_BUDGET_SHARE)}** – both are **assumptions of the spec**.`,
    "The manifest has no `sourceBudgetShare` field; a local adapter handles the missing shares,",
    "not a new field in the manifest.",
    "",
    `Owner exception: percentile **${num(OWNER_BUDGET_PERCENTILE)}** of the base budgets of the playable`,
    "eighteen, computed **before** substitution, so that the exception does not loop through its own result.",
    "",
    "| club | revenue | base budget | budget | exception |",
    "| --- | ---: | ---: | ---: | --- |",
    ...result.budgets.map(
      (row) =>
        `| ${row.shortName} | ${num(row.recurringGameMillions)} | ${num(row.baseBudget)} | ` +
        `${num(row.budget)} | ${row.ownerException ? "yes" : "–"} |`
    ),
    "",
    `Cohort priced with the 3a curve and the new wage: **${result.cohort.count}** observations` +
      `${result.freeAgents ? `, from \`${displayPath(result.freeAgents.digest.path)}\` (sha256 of the unpacked bytes ${result.freeAgents.digest.sha256})` : ""}.`,
    `Median fee: **${num(result.cohort.medianFee, 3)}**, median annual wage: **${num(result.cohort.medianAnnualWage, 3)}**,`,
    `**median first-year cost: ${num(result.cohort.medianFirstYearCost, 3)}** – computed as the median of the sums`,
    `\`fee + annualWage\` per player, not as the sum of two medians (that one is ${num(result.cohort.sumOfMedians, 3)}).`,
    "",
    "The cohort comes from **signed `KUPNO` (purchase) cards**, not from the full set of offers. A card",
    "rejected by the policy or by the roster limit leaves no row, so the distribution",
    "is conditioned on two filters. The results are **conditional** in that sense.",
    "",
    `OVR quartiles of the \`KUPNO\` cohort: ${result.purchaseCohort.ovrQuartiles.join(" / ")}, ` +
      `age quartiles: ${result.purchaseCohort.ageQuartiles.join(" / ")}. ` +
      `Policies without a single purchase: ${result.purchaseCohort.policiesWithoutSignings.length}` +
      `${result.purchaseCohort.policiesWithoutSignings.length > 0 ? ` (${result.purchaseCohort.policiesWithoutSignings.join(", ")})` : ""}.`,
    "",
    "The historical `KUPNO` medians 0.32 / 0.134 from the baseline note are a **historical column**",
    "of the old economy, not a target or a point of reference for the numbers above.",
    "",
    "**Unaffordability has two sources, not one.** The comparison with the old economy shows that",
    "the price of a card and the budget of a club moved in opposite directions:",
    "",
    "| quantity | old economy | candidate | change |",
    "| --- | ---: | ---: | ---: |",
    `| median \`KUPNO\` fee | 0.320 | ${num(result.cohort.medianFee, 3)} | ` +
      `**×${num(result.cohort.medianFee / 0.32, 2)}** |`,
    `| median annual wage | 0.134 | ${num(result.cohort.medianAnnualWage, 3)} | ` +
      `×${num(result.cohort.medianAnnualWage / 0.134, 2)} |`,
    `| first-year cost | 0.454 | ${num(result.cohort.medianFirstYearCost, 3)} | ` +
      `**×${num(result.cohort.medianFirstYearCost / 0.454, 2)}** |`,
    "",
    "The fee rises through the **value curve of step 3a**, and the budgets fall through the **money",
    "scale of this step**. Both changes act in the same direction, and all three repair variants",
    "below (share, absolute floor, fixed costs) sit solely on the budget side.",
    "**The other half of the problem is in the price**, and a repair on one side tuned to",
    "today's median fee is tuned to a number that step 3a produced.",
    "",
    "The comparison is **indicative**: it is based on the same cohort of signings, but the new prices",
    "are counterfactual, with a median modifier and a neutral market. The old first-year cost",
    "is a sum of separate medians, not a median of sums. This is not a paired cost measurement.",
    "",
    "| club | budget | playable | required share | shortfall |",
    "| --- | ---: | --- | ---: | ---: |",
    ...result.playability.map(
      (row) =>
        `| ${row.shortName} | ${num(row.budget)} | ${row.playable ? "yes" : "**no**"} | ` +
        `${num(row.requiredShare, 3)} | ${num(row.shortfall)} |`
    ),
    "",
    "Budget policy variants. The share and the floor fail **differently**, and that is the reason",
    "for them to stand side by side: the share lifts everyone proportionally and leaves the poorest",
    "poorest, while an absolute floor lifts only those below it – at the price of a share",
    "exceeding `MAX_BUDGET_SHARE`, which the spec set as a ceiling.",
    "",
    "**None of these variants touches revenue or `D`.** They change only the starting budget",
    "rule, so they do not invalidate the scale or the prize ladder.",
    "",
    "| variant | min. share | floor | playable | lifted | max. share | above ceiling | added budget |",
    "| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |",
    ...result.budgetPolicies.map(
      (policy) =>
        `| ${policy.label} | ${num(policy.minShare, 2)} | ${num(policy.floor, 3)} | ` +
        `${policy.playableClubs} / ${result.budgets.length} | ${policy.clubsLifted} | ` +
        `${num(policy.maxImpliedShare * 100, 1)}% | ${policy.maxShareExceeded ? "**yes**" : "no"} | ` +
        `${num(policy.extraBudgetGranted, 2)} |`
    ),
    "",
    "“Added budget” is the sum over the whole eighteen, in million game EUR. “Max. share” is counted",
    "from the club's revenue **after** applying the floor and **leaving out the owner exception**,",
    `which stands above the ceiling by definition (Wieczysta, percentile ${OWNER_BUDGET_PERCENTILE}). The column`,
    `“above ceiling” therefore says whether the **variant alone** breaks \`MAX_BUDGET_SHARE = ${MAX_BUDGET_SHARE}\`,`,
    "not whether it is broken by the exception that the spec has already allowed.",
    "",
    "Fixed-cost variants (each **derives D anew**, not merely lowering the expense):",
    "",
    "| KOSZTY_STALE | D (PLN million) | WAGE_AT_PIVOT | LEAGUE_PRIZE_RATE | playable clubs |",
    "| ---: | ---: | ---: | ---: | ---: |",
    ...result.fixedCostVariants.map(
      (variant) =>
        `| ${num(variant.fixedCosts)} | ${mln(variant.pricePerGameMillionPln)} | ${num(variant.wageAtPivot, 4)} | ` +
        `${num(variant.leaguePrizeRate, 4)} | ${variant.playableClubs} / ${result.playability.length} |`
    ),
    "",
    "**The tool does not pick a variant and does not change the spec.**",
    "",
    `Domestic buying capacity: \`min(${num(MAX_DOMESTIC_FEE)}, recurring / D × 0.20)\`, offer before haggling`,
    `= capacity / ${num(1 + HAGGLE_SALE_BONUS)}. Clubs for which the ${num(MAX_DOMESTIC_FEE)} limit actually binds: ` +
      `**${result.capacities.filter((row) => row.capBinding).length}** of ${result.capacities.length}.`,
    "An inactive limit is a **diagnostic**, not an error that calls for raising revenue.",
    "",
    "| club | capacity | offer before haggling | limit binds |",
    "| --- | ---: | ---: | --- |",
    ...[...result.capacities]
      .sort((a, b) => b.capacity - a.capacity)
      .map(
        (row) =>
          `| ${row.shortName} | ${num(row.capacity, 3)} | ${num(row.offerBeforeHaggle, 3)} | ${row.capBinding ? "yes" : "–"} |`
      ),
    ""
  );

  push(
    "## Value curve (step 3a)",
    "",
    `Parameters obtained again from \`bestFit(feasibleJointSets(SEARCH_RANGE))\`, not copied.`,
    `Agreement with the pinned report: **${result.curve.matches ? "yes" : "NO"}**` +
      `${result.curve.matches ? "" : ` (${result.curve.differences.join("; ")})`}.`,
    `Version of the 3a tool: ${result.curve.toolVersion}.`,
    ""
  );

  if (result.freeAgents) {
    const { breakdown, fit, digest } = result.freeAgents;
    push(
      "## Signing premium (`WOLNY`, free agent)",
      "",
      `Dump: \`${displayPath(digest.path)}\`, sha256 of the unpacked bytes **${digest.sha256}**,`,
      `rows in the dump: ${digest.rowCount}, \`WOLNY\` observations: **${breakdown.count}**.`,
      "",
      "**These are signings, not offers.** The selection is visible and significant:",
      "",
      `- policies that did not sign a single free agent: **${breakdown.policiesWithoutSignings.length}** ` +
        `(${breakdown.policiesWithoutSignings.join(", ") || "–"})`,
      `- distribution by season: ${[...breakdown.bySeason.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([season, count]) => `${season}: ${count}`)
        .join(", ")} – decreasing, because shorter careers end earlier`,
      `- OVR quartiles: ${breakdown.ovrQuartiles.join(" / ")}, age quartiles: ${breakdown.ageQuartiles.join(" / ")}`,
      "",
      "Cards rejected by the roster limit leave no row, so the distribution is",
      "conditioned on **two** filters: the policy and the squad capacity. The count 320597 and the medians",
      "74/32 from the baseline note are the same measurement, not proof of no selection.",
      "",
      "| policy | signings |",
      "| --- | ---: |",
      ...[...breakdown.byPolicy.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([policy, count]) => `| ${policy} | ${count} |`),
      "",
      "Reference: **the median fee for a player of the same OVR, age and position**,",
      `computed with the 3a curve times the median \`KUPNO\` price modifier (**${num(KUPNO_MEDIAN_PRICE_DEVIATION)}**, the median`,
      "of `U(0.9; 1.5)`) and a neutral market state. `marketValue` **is not** the median fee –",
      "it becomes one only after multiplying by this modifier.",
      "",
      `| quantity | value |`,
      `| --- | ---: |`,
      `| median reference fee | ${num(fit.medianCounterfactualFee, 3)} |`,
      `| median base wage | ${num(fit.medianBaseWage, 3)} |`,
      `| median \`unitShare\` = 2×wage/fee | ${num(fit.medianUnitShare, 4)} |`,
      `| candidate at the **reference** fit | ${num(fit.premium, 4)} |`,
      `| the same fit with equal club weight | ${num(fit.premiumEqualClubWeight, 4)} |`,
      `| overpayment over two seasons / fee | ${num(fit.achievedRatio, 3)} |`,
      `| within the 0.40–0.60 band of the spec | ${fit.withinSpecBand ? "yes" : "**no**"} |`,
      "",
      `Diagnostic without a threshold: over five seasons the overpayment is ${num(fit.fiveSeasonOverpayShare, 3)}`,
      "of the fee. The fit horizon is **two seasons**, not the end of the tenure.",
      "",
      "**A premium < 2 does not follow from this criterion.** A double wage does not mean an overpayment equal",
      "to the fee, so no limit is imposed here and the result is not clipped.",
      "",
      "**The number above is fitted at the reference slope and must not be taken",
      "to activation together with a different slope.** `unitShare` is two seasons of wage against",
      "a fee anchored in real euro – the fee does not move, the wage rides on",
      "the curve, so the premium belongs to the curve it was fitted on. The value for",
      "each slope considered stands in the last column of the option A table;",
      "**the constant for activation is taken from there, not from here.**",
      ""
    );
  }

  const legacy = result.legacy as {
    aggregation: { definition: string };
    artefacts: {
      control: {
        path: string;
        sha256: string;
        rowCount: number;
        incomeModes: string[];
      };
      active: {
        path: string;
        sha256: string;
        rowCount: number;
        incomeModes: string[];
      };
    };
    invariants: {
      cash: { measurement: { pooledMedian: number; count: number }; product: number };
      squadValue: { measurement: { pooledMedian: number; count: number }; product: number };
    };
  };
  push(
    "## Legacy unit",
    "",
    `Aggregation: \`${legacy.aggregation.definition}\` – step 4 must use **the same** definition.`,
    "",
    "| dump | file | sha256 of the unpacked bytes | rows | income mode |",
    "| --- | --- | --- | ---: | --- |",
    `| control | \`${legacy.artefacts.control.path}\` | \`${legacy.artefacts.control.sha256}\` | ` +
      `${legacy.artefacts.control.rowCount} | ${legacy.artefacts.control.incomeModes.join(", ")} |`,
    `| active | \`${legacy.artefacts.active.path}\` | \`${legacy.artefacts.active.sha256}\` | ` +
      `${legacy.artefacts.active.rowCount} | ${legacy.artefacts.active.incomeModes.join(", ")} |`,
    "",
    "| component | run | raw median | × historical constant | product |",
    "| --- | --- | ---: | ---: | ---: |",
    `| \`kasa\` (cash) | finance-control | ${legacy.invariants.cash.measurement.pooledMedian} | 5 | ${legacy.invariants.cash.product} |`,
    `| \`wartoscKadryMoj\` (value of the squad players signed by the user) | active | ${legacy.invariants.squadValue.measurement.pooledMedian} | 2 | ${legacy.invariants.squadValue.product} |`,
    "",
    "The squad value product is **twice the raw median**, not `2 × 1.99`. 1.99 is",
    "a presentational rounding; rebuilding the product from it would give 3.98 and would change",
    "the unit that step 4 is to preserve.",
    "",
    "Procedure of step 4: pair a run **of the same type and the same seeds**, compute",
    "the new median and take `new constant = historical product / new median`. With a median",
    "that is zero, negative or unstable **do not divide mechanically** – report that there is no",
    "meaningful conversion. The tolerance thresholds are read from the spec (§5.2: ±5% for the league median,",
    "plus an absolute tolerance in points for clubs close to zero).",
    ""
  );

  push(
    "## Sensitivity",
    "",
    "European corrections marked `estimated`. They change only the **recurring base**;",
    "the wage-fit target reads **total** revenue and stays untouched.",
    "",
    "| club | low correction | high correction | base at low | base at high | D at low | D at high |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...result.europeanSensitivity.map(
      (entry) =>
        `| ${entry.shortName} | ${mln(entry.lowPln)} | ${mln(entry.highPln)} | ` +
        `${mln(entry.recurringAtLowPln)} | ${mln(entry.recurringAtHighPln)} | ` +
        `${mln(entry.pricePerGameMillionAtLowPln)} | ${mln(entry.pricePerGameMillionAtHighPln)} |`
    ),
    "",
    "Historical places from different tiers were not merged into one artificial table.",
    "",
    "## Decisions required before step 4",
    ""
  );
  for (const decision of result.openDecisions) push(`- ${decision}`);

  // No trailing blank: the caller adds the closing newline, and both consumers
  // would otherwise end on an empty line - which `git diff --check` reports on
  // the pinned file, and which console.log turns into a stray blank row.
  return lines.join("\n").trimEnd();
};

const KNOWN_FLAGS = [
  "--md",
  "--signings",
  "--control",
  "--active",
  "--legacy-baseline",
  "--require-feasible",
  "--help",
];
const VALUELESS_FLAGS = ["--require-feasible", "--help"];

const HELP = `pnpm fit:money-scale --signings <file> [--md <file>] [--require-feasible]

Measures the wage curve, the money scale, the prize ladder, the budgets and the free-agent
premium. Reports CANDIDATES and readiness gates; changes no constant in src/.

  --signings <file>       --dump-signings dump (CSV or .gz). Required.
  --control <file>        --dump-raw --finance-control dump (hash verification)
  --active <file>         --dump-raw dump of the active policies (hash verification)
  --legacy-baseline <p>   default scripts/data/legacy-unit-baseline.json
  --md <file>             write the report
  --require-feasible      exit code 2 when the criteria are not met

Exit codes: 0 = measurement done (a "blocked" result too),
2 = --require-feasible and criteria not met, 1 = data or input/output error.`;

const DEFAULT_LEGACY_BASELINE = "scripts/data/legacy-unit-baseline.json";

export const main = async (argv: readonly string[]): Promise<number> => {
  const flags = parseFlags([...argv], KNOWN_FLAGS, VALUELESS_FLAGS);
  if (flags.has("--help")) {
    console.log(HELP);
    return 0;
  }
  for (const flag of ["--md", "--signings", "--control", "--active", "--legacy-baseline"]) {
    const value = flags.get(flag);
    if (value !== undefined && (value.trim() === "" || value.startsWith("--"))) {
      throw new Error(`${flag} requires a non-empty path, not another flag`);
    }
  }
  const signingsPath = flags.get("--signings");
  if (!signingsPath) {
    throw new Error("--signings is required: there is no default cohort and no substitute");
  }

  for (const [flag, hash] of [
    ["--control", FINANCE_BASELINE_SHA256.control],
    ["--active", FINANCE_BASELINE_SHA256.active],
  ] as const) {
    const path = flags.get(flag);
    // oxlint-disable-next-line no-await-in-loop -- one dump in memory at a time; the loop only checks hashes
    if (path) await loadCareers(path, hash);
  }

  const result = await runMoneyScaleFit({
    signingsPath,
    legacyBaselinePath: flags.get("--legacy-baseline") ?? DEFAULT_LEGACY_BASELINE,
  });
  const report = renderReport(result);
  console.log(report);
  const md = flags.get("--md");
  if (md) writeFileSync(md, `${report}\n`, "utf8");

  // A blocked measurement is still a completed measurement. Only the explicit
  // gate turns it into a non-zero status.
  return flags.has("--require-feasible") && result.status !== "measured" ? 2 : 0;
};

/** Nothing runs on import: the render test builds a small result by hand, and
 * importing this module must not read a 163 MB dump to do it. */
const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    });
}

import { MATCH_BASE_GOALS, MATCH_HOME_ADVANTAGE, RELEGATED_COUNT } from "../src/data/balance";
import { renderTable } from "./balance-report";
import {
  calibratedLambdaFit,
  type CalibratedLambdaFit,
  type CohortAudit,
  type MatchEngineAudit,
  type OutcomeExperimentAudit,
  type OutcomeExperimentProfile,
} from "./match-engine-audit-core";
import {
  EKSTRAKLASA_REFERENCE,
  MATCH_OUTCOME_REFERENCE,
  estimate,
  summarizeEkstraklasaReference,
  summarizeMatchOutcomeReference,
  type MetricEstimate,
} from "./match-engine-audit-reference";
import { wilsonInterval } from "./stats";

const number = (value: number, digits = 2): string => value.toFixed(digits);
const percentage = (value: number, digits = 2): string => `${(value * 100).toFixed(digits)}%`;
const visibleSeDigits = (
  value: MetricEstimate,
  kind: "number" | "percentage",
  minimum: number
): number => {
  if (value.se === 0) return minimum;
  const scaled = kind === "percentage" ? value.se * 100 : value.se;
  let digits = minimum;
  while (digits < 6 && Number(scaled.toFixed(digits)) === 0) digits += 1;
  return digits;
};
const estimateCell = (
  value: MetricEstimate,
  kind: "number" | "percentage" = "number",
  digits = 2
): string => {
  const visibleDigits = visibleSeDigits(value, kind, digits);
  return kind === "percentage"
    ? `${percentage(value.mean, visibleDigits)} ± ${percentage(value.se, visibleDigits)} (n=${value.n})`
    : `${number(value.mean, visibleDigits)} ± ${number(value.se, visibleDigits)} (n=${value.n})`;
};

const pointRows = (
  label: string,
  cohort: CohortAudit
): [
  string,
  MetricEstimate,
  MetricEstimate,
  MetricEstimate,
  MetricEstimate,
  MetricEstimate,
  MetricEstimate,
  MetricEstimate,
] => [
  label,
  cohort.championPoints,
  cohort.p75Points,
  cohort.medianPoints,
  cohort.p25Points,
  cohort.lastPoints,
  cohort.pointSpread,
  cohort.tablePointSd,
];

const combinedStandardError = (first: MetricEstimate, second: MetricEstimate): number =>
  Math.hypot(first.se, second.se);

const primaryDistance = (
  profile: OutcomeExperimentProfile,
  realGoals: MetricEstimate,
  realDraws: MetricEstimate,
  realHomeAdvantage: MetricEstimate
): number => {
  const pairs: readonly (readonly [MetricEstimate, MetricEstimate])[] = [
    [profile.goalsPerMatch, realGoals],
    [profile.drawRate, realDraws],
    [profile.homePointAdvantage, realHomeAdvantage],
  ];
  return pairs.reduce((sum, [model, reference]) => {
    const denominator = combinedStandardError(model, reference);
    return sum + ((model.mean - reference.mean) / denominator) ** 2;
  }, 0);
};

const closerToReference = (
  candidate: MetricEstimate,
  current: MetricEstimate,
  reference: MetricEstimate
): boolean => Math.abs(candidate.mean - reference.mean) < Math.abs(current.mean - reference.mean);

const qualifiesOutcomeVariant = (
  candidate: OutcomeExperimentProfile,
  delta: OutcomeExperimentProfile,
  current: OutcomeExperimentProfile,
  realGoals: MetricEstimate,
  realDraws: MetricEstimate,
  realHomeAdvantage: MetricEstimate
): boolean => {
  const materialDrawIncrease = Math.max(2 * delta.drawRate.se, realDraws.se / 4);
  const materialHomeAdvantageIncrease = Math.max(
    2 * delta.homePointAdvantage.se,
    realHomeAdvantage.se / 4
  );
  return (
    delta.goalsPerMatch.mean <= 2 * delta.goalsPerMatch.se &&
    delta.drawRate.mean > materialDrawIncrease &&
    delta.homePointAdvantage.mean > materialHomeAdvantageIncrease &&
    closerToReference(candidate.goalsPerMatch, current.goalsPerMatch, realGoals) &&
    closerToReference(candidate.drawRate, current.drawRate, realDraws) &&
    closerToReference(candidate.homePointAdvantage, current.homePointAdvantage, realHomeAdvantage)
  );
};

/**
 * Prints the fitted constants verbatim, without toFixed: this is input for source code, not for
 * prose, and a rounded factor is not the number to paste into balance.ts.
 */
export const renderLambdaFitSection = (fit: CalibratedLambdaFit): string =>
  [
    "#### Candidate side lambdas, values to paste into src/data/balance.ts",
    "",
    "```",
    `  MATCH_BASE_GOALS = ${fit.impliedConstants.baseGoals}`,
    `  MATCH_HOME_ADVANTAGE = ${fit.impliedConstants.homeAdvantage}`,
    "```",
  ].join("\n");

const renderOutcomeExperiment = (
  experiment: OutcomeExperimentAudit,
  reference: ReturnType<typeof summarizeMatchOutcomeReference>
): string => {
  const realGoals = reference.goalsPerMatch;
  const realDraws = reference.drawRate;
  const realHomeWins = reference.homeWinRate;
  const realAwayWins = reference.awayWinRate;
  const realHomeAdvantage = reference.homePointAdvantage;
  const evaluated = experiment.variants.map((variant) => ({
    ...variant,
    qualifies: qualifiesOutcomeVariant(
      variant.absolute,
      variant.delta,
      experiment.current,
      realGoals,
      realDraws,
      realHomeAdvantage
    ),
    distance: primaryDistance(variant.absolute, realGoals, realDraws, realHomeAdvantage),
  }));
  const best = evaluated
    .filter((variant) => variant.qualifies)
    .sort((a, b) => a.distance - b.distance)[0];
  const absoluteTable = renderTable(
    [
      "variant",
      "goals/match",
      "home goals",
      "away goals",
      "draws",
      "home wins",
      "away wins",
      "home points advantage",
      "z² distance",
      "passes",
    ],
    [
      [
        "current",
        estimateCell(experiment.current.goalsPerMatch, "number", 3),
        estimateCell(experiment.current.homeGoalsPerMatch, "number", 3),
        estimateCell(experiment.current.awayGoalsPerMatch, "number", 3),
        estimateCell(experiment.current.drawRate, "percentage"),
        estimateCell(experiment.current.homeWinRate, "percentage"),
        estimateCell(experiment.current.awayWinRate, "percentage"),
        estimateCell(experiment.current.homePointAdvantage, "number", 3),
        number(primaryDistance(experiment.current, realGoals, realDraws, realHomeAdvantage), 2),
        "reference point",
      ],
      ...evaluated.map((variant) => [
        variant.label,
        estimateCell(variant.absolute.goalsPerMatch, "number", 3),
        estimateCell(variant.absolute.homeGoalsPerMatch, "number", 3),
        estimateCell(variant.absolute.awayGoalsPerMatch, "number", 3),
        estimateCell(variant.absolute.drawRate, "percentage"),
        estimateCell(variant.absolute.homeWinRate, "percentage"),
        estimateCell(variant.absolute.awayWinRate, "percentage"),
        estimateCell(variant.absolute.homePointAdvantage, "number", 3),
        number(variant.distance, 2),
        variant.qualifies ? "yes" : "no",
      ]),
      [
        "Ekstraklasa",
        estimateCell(realGoals, "number", 3),
        estimateCell(reference.homeGoalsPerMatch, "number", 3),
        estimateCell(reference.awayGoalsPerMatch, "number", 3),
        estimateCell(realDraws, "percentage"),
        estimateCell(realHomeWins, "percentage"),
        estimateCell(realAwayWins, "percentage"),
        estimateCell(realHomeAdvantage, "number", 3),
        "0.00",
        "–",
      ],
    ],
    "markdown"
  );
  const costTable = renderTable(
    [
      "paired difference vs current",
      "Δ goals/match",
      "Δ home goals",
      "Δ away goals",
      "Δ draws",
      "Δ home advantage",
      "Δ spread",
      "Δ Spearman",
      "Δ #1 champion",
      "Δ top 4",
      "Δ lower half in top 4",
    ],
    evaluated.map((variant) => [
      variant.label,
      estimateCell(variant.delta.goalsPerMatch, "number", 3),
      estimateCell(variant.delta.homeGoalsPerMatch, "number", 3),
      estimateCell(variant.delta.awayGoalsPerMatch, "number", 3),
      estimateCell(variant.delta.drawRate, "percentage"),
      estimateCell(variant.delta.homePointAdvantage, "number", 3),
      estimateCell(variant.delta.pointSpread),
      estimateCell(variant.delta.spearmanStrengthPlace, "number", 3),
      estimateCell(variant.delta.strongestTitleRate, "percentage"),
      estimateCell(variant.delta.topFourAccuracy, "percentage"),
      estimateCell(variant.delta.lowerHalfInTopFour, "percentage"),
    ]),
    "markdown"
  );
  const poissonRows = [
    ["0:0", reference.seasonMeanPoisson.zeroZero],
    ["1:0", reference.seasonMeanPoisson.oneZero],
    ["0:1", reference.seasonMeanPoisson.zeroOne],
    ["1:1", reference.seasonMeanPoisson.oneOne],
    ["all draws", reference.seasonMeanPoisson.draws],
    ["draws 2:2+", reference.seasonMeanPoisson.highDraws],
  ] as const;
  const poissonTable = renderTable(
    ["result", "observed", "independent Poisson", "z"],
    poissonRows.map(([label, comparison]) => [
      label,
      comparison.observed.toString(),
      number(comparison.expected, 1),
      number(comparison.z, 2),
    ]),
    "markdown"
  );
  return [
    "### Match result distribution experiment",
    "",
    `The result mechanism benchmark covers ${reference.seasons} full seasons and ${reference.matches} matches (2015/16–2019/20 and 2021/22–2024/25). It is larger than the five-season table benchmark and skips only the pandemic season 2020/21, for a reason outside the model, not because of gaps in the data.`,
    "",
    "#### Aggregate diagnostic test of dependence",
    "",
    poissonTable,
    "",
    "Expectations were computed separately for each season from one pair of average home and away goals. No cell and no total excess of draws reaches |z| = 2, so this simple test gives no positive signal for a new parameter. It is not, however, a test of conditional independence: it does not control the different strengths of team pairs, and a mixture of heterogeneous Poissons by itself changes the frequency of draws and low results. Settling it requires raw club pairs, a fitted attack/defence/home model and an estimate of ρ or of the covariance relative to it.",
    "",
    "The `yes` criterion: no increase in goals at a 95% paired margin, an increase in draws and home advantage larger than both 2 paired SE and 1/4 SE of the real data, and a smaller error on each of the three metrics against the eight-season Ekstraklasa benchmark. The materiality threshold relative to real data does not let the huge n of the simulation count a microscopic effect as useful. `z² distance` sums three squared standardised deviations; lower is better, but the cost metrics do not enter this ranking.",
    "",
    absoluteTable,
    "",
    best
      ? `Lowest distance among the passing variants: **${best.label}** (${number(best.distance, 2)}). It is a measurement candidate, not an automatic decision to deploy.`
      : "No variant met all the entry conditions.",
    "",
    "#### Full cost on the other metrics",
    "",
    costTable,
    "",
    "Dixon–Coles keeps the marginal Poisson distributions; the shared Poisson component subtracts κ from both independent components and adds the same draw to both results. Both mechanisms keep the expected goals by construction, and the table above checks this empirically.",
    "",
    renderLambdaFitSection(calibratedLambdaFit()),
  ].join("\n");
};

export const renderMatchEngineAudit = (audit: MatchEngineAudit): string => {
  const real = summarizeEkstraklasaReference(EKSTRAKLASA_REFERENCE);
  const outcomeReference = summarizeMatchOutcomeReference(MATCH_OUTCOME_REFERENCE);
  const realGoals = estimate(EKSTRAKLASA_REFERENCE.map((season) => season.goals / season.matches));
  const realDraws = estimate(EKSTRAKLASA_REFERENCE.map((season) => season.draws / season.matches));
  const realHomeWins = estimate(
    EKSTRAKLASA_REFERENCE.map((season) => season.homeWins / season.matches)
  );
  const realAwayWins = estimate(
    EKSTRAKLASA_REFERENCE.map((season) => season.awayWins / season.matches)
  );
  const realHomePoints = estimate(
    EKSTRAKLASA_REFERENCE.map((season) => (season.homeWins * 3 + season.draws) / season.matches)
  );
  const realAwayPoints = estimate(
    EKSTRAKLASA_REFERENCE.map((season) => (season.awayWins * 3 + season.draws) / season.matches)
  );
  const realHomeAdvantage = estimate(
    EKSTRAKLASA_REFERENCE.map(
      (season) => (3 * (season.homeWins - season.awayWins)) / season.matches
    )
  );
  const realPromotedChampionCount = EKSTRAKLASA_REFERENCE.filter(
    (season) => season.promotedChampion
  ).length;
  const realPreviousChampionRelegatedCount = EKSTRAKLASA_REFERENCE.filter(
    (season) => season.previousChampionRelegated
  ).length;
  const realPromotedChampionUpper = wilsonInterval(
    realPromotedChampionCount,
    EKSTRAKLASA_REFERENCE.length
  ).upper;
  const realPromotedClubUpper = wilsonInterval(
    realPromotedChampionCount,
    real.promotedClubExposures
  ).upper;
  const realPreviousChampionRelegatedUpper = wilsonInterval(
    realPreviousChampionRelegatedCount,
    EKSTRAKLASA_REFERENCE.length
  ).upper;
  const realPointRow = [
    "Ekstraklasa 2021/22–2025/26",
    real.championPoints,
    real.tableQuartiles.p75,
    real.tableQuartiles.median,
    real.tableQuartiles.p25,
    real.lastPoints,
    real.pointSpread,
    real.tableQuartiles.sd,
  ] as const;
  const pointTable = renderTable(
    ["sample", "champion", "P75", "median", "P25", "last", "spread", "table SD"],
    [
      pointRows("Static snapshot", audit.snapshot),
      pointRows("After one cycle of promotions and relegations", audit.postPromotion),
      realPointRow,
    ].map(([label, ...values]) => [label, ...values.map((value) => estimateCell(value))]),
    "markdown"
  );

  const strengthTable = renderTable(
    [
      "sample",
      "Spearman strength↔place",
      "strongest wins the title",
      "top 4 accuracy",
      "lower half of ratings in top 4",
      "points RMSE from expected",
    ],
    [
      ["Static snapshot", audit.snapshot],
      ["After one cycle of promotions and relegations", audit.postPromotion],
    ].map(([label, cohort]) => {
      const value = cohort as CohortAudit;
      return [
        label as string,
        estimateCell(value.spearmanStrengthPlace, "number", 3),
        estimateCell(value.strongestTitleRate, "percentage"),
        estimateCell(value.topFourAccuracy, "percentage"),
        estimateCell(value.lowerHalfInTopFour, "percentage"),
        estimateCell(value.residualPointsRmse),
      ];
    }),
    "markdown"
  );

  const matchTable = renderTable(
    [
      "sample",
      "goals/match",
      "draws",
      "home wins",
      "away wins",
      "home points/match",
      "away points/match",
    ],
    [
      [
        "Static snapshot",
        audit.snapshot.goalsPerMatch,
        audit.snapshot.drawRate,
        audit.snapshot.homeWinRate,
        audit.snapshot.awayWinRate,
        audit.snapshot.homePointsPerMatch,
        audit.snapshot.awayPointsPerMatch,
      ],
      [
        "After one cycle",
        audit.postPromotion.goalsPerMatch,
        audit.postPromotion.drawRate,
        audit.postPromotion.homeWinRate,
        audit.postPromotion.awayWinRate,
        audit.postPromotion.homePointsPerMatch,
        audit.postPromotion.awayPointsPerMatch,
      ],
      [
        "Ekstraklasa 2021/22–2025/26",
        realGoals,
        realDraws,
        realHomeWins,
        realAwayWins,
        realHomePoints,
        realAwayPoints,
      ],
      [
        // Derived, never typed: this row moved from eight seasons to nine on
        // 2026-08-28 and a hardcoded count would have gone on describing the
        // window it used to be.
        `Ekstraklasa – ${outcomeReference.seasons} seasons of results`,
        outcomeReference.goalsPerMatch,
        outcomeReference.drawRate,
        outcomeReference.homeWinRate,
        outcomeReference.awayWinRate,
        outcomeReference.homePointsPerMatch,
        outcomeReference.awayPointsPerMatch,
      ],
    ].map(([label, goals, draws, homeWins, awayWins, homePoints, awayPoints]) => [
      label as string,
      estimateCell(goals as MetricEstimate, "number", 3),
      estimateCell(draws as MetricEstimate, "percentage"),
      estimateCell(homeWins as MetricEstimate, "percentage"),
      estimateCell(awayWins as MetricEstimate, "percentage"),
      estimateCell(homePoints as MetricEstimate, "number", 3),
      estimateCell(awayPoints as MetricEstimate, "number", 3),
    ]),
    "markdown"
  );

  const movementTable = renderTable(
    ["sample", "mean absolute move", "P90 absolute move", "top 4 retention", "bottom 3 retention"],
    [
      [
        "Static snapshot",
        audit.snapshot.meanAbsoluteHalfMove,
        audit.snapshot.p90AbsoluteHalfMove,
        audit.snapshot.topFourHalfRetention,
        audit.snapshot.bottomThreeHalfRetention,
      ],
      [
        "After one cycle",
        audit.postPromotion.meanAbsoluteHalfMove,
        audit.postPromotion.p90AbsoluteHalfMove,
        audit.postPromotion.topFourHalfRetention,
        audit.postPromotion.bottomThreeHalfRetention,
      ],
      [
        "Ekstraklasa",
        real.halfToFinal.meanAbsoluteMove,
        real.halfToFinal.p90AbsoluteMove,
        real.halfToFinal.topFourRetention,
        real.halfToFinal.bottomThreeRetention,
      ],
    ].map(([label, move, p90, top, bottom]) => [
      label as string,
      estimateCell(move as MetricEstimate, "number", 3),
      estimateCell(p90 as MetricEstimate, "number", 3),
      estimateCell(top as MetricEstimate, "percentage"),
      estimateCell(bottom as MetricEstimate, "percentage"),
    ]),
    "markdown"
  );

  const clubTable = renderTable(
    [
      "club",
      "OVR",
      "n",
      "mean points ± SE",
      "points SD ± SE(SD)",
      "champion",
      "top 4",
      `relegation (bottom ${RELEGATED_COUNT})`,
    ],
    audit.snapshot.clubs.map((club) => [
      club.club,
      number(club.ovr),
      String(club.n),
      `${number(club.pointsMean)} ± ${number(club.pointsMeanSe)}`,
      `${number(club.pointsSd)} ± ${number(club.pointsSdSe)}`,
      `${percentage(club.titleRate)} ± ${percentage(club.titleRateSe)}`,
      `${percentage(club.topFourRate)} ± ${percentage(club.topFourRateSe)}`,
      `${percentage(club.relegationRate)} ± ${percentage(club.relegationRateSe)}`,
    ]),
    "markdown"
  );

  const batchTable = renderTable(
    [
      "seed batch",
      "seed root",
      "n",
      "snapshot spread",
      "spread after promotions",
      "strongest wins the title",
    ],
    audit.batches.map((batch) => [
      String(batch.index),
      `0x${batch.seedRoot.toString(16).padStart(8, "0")}`,
      String(batch.n),
      estimateCell(batch.snapshotSpread),
      estimateCell(batch.postPromotionSpread),
      estimateCell(batch.strongestTitleRate, "percentage"),
    ]),
    "markdown"
  );

  const decomposition = audit.decomposition;
  const decompositionTable = renderTable(
    [
      "paired variant",
      "spread",
      "paired change",
      "expected table spread",
      "ranked #1 wins the title",
      "top 4 accuracy",
      "lower half of ratings in top 4",
    ],
    [
      [
        "equal ratings (k=0)",
        estimateCell(decomposition.neutralSpread),
        "reference point",
        number(decomposition.analyticalNeutralSpread),
        estimateCell(decomposition.ratingVariants.neutral.strongestTitleRate, "percentage"),
        estimateCell(decomposition.ratingVariants.neutral.topFourAccuracy, "percentage"),
        estimateCell(decomposition.ratingVariants.neutral.lowerHalfInTopFour, "percentage"),
      ],
      [
        "snapshot (k=1)",
        estimateCell(decomposition.currentSpread),
        estimateCell(decomposition.currentMinusNeutral),
        number(decomposition.analyticalCurrentSpread),
        estimateCell(decomposition.ratingVariants.current.strongestTitleRate, "percentage"),
        estimateCell(decomposition.ratingVariants.current.topFourAccuracy, "percentage"),
        estimateCell(decomposition.ratingVariants.current.lowerHalfInTopFour, "percentage"),
      ],
      [
        "wider ratings (k=1.5)",
        estimateCell(decomposition.widerSpread),
        estimateCell(decomposition.widerMinusCurrent),
        number(decomposition.analyticalWiderSpread),
        estimateCell(decomposition.ratingVariants.wider.strongestTitleRate, "percentage"),
        estimateCell(decomposition.ratingVariants.wider.topFourAccuracy, "percentage"),
        estimateCell(decomposition.ratingVariants.wider.lowerHalfInTopFour, "percentage"),
      ],
    ],
    "markdown"
  );

  const ratingDeltaTable = renderTable(
    [
      "paired comparison",
      "Δ ranked #1 wins the title (p.p.)",
      "Δ top 4 accuracy (p.p.)",
      "Δ lower half in top 4 (p.p.)",
    ],
    [
      ["snapshot minus equal", decomposition.ratingDeltas.currentMinusNeutral],
      ["k=1.5 minus snapshot", decomposition.ratingDeltas.widerMinusCurrent],
    ].map(([label, raw]) => {
      const value = raw as (typeof decomposition.ratingDeltas)["currentMinusNeutral"];
      return [
        label as string,
        estimateCell(value.strongestTitleRate, "percentage"),
        estimateCell(value.topFourAccuracy, "percentage"),
        estimateCell(value.lowerHalfInTopFour, "percentage"),
      ];
    }),
    "markdown"
  );

  const leverRows = [
    ["current", decomposition.levers.current],
    [
      `base goals -10% (${number(MATCH_BASE_GOALS)} → ${number(MATCH_BASE_GOALS * 0.9)})`,
      decomposition.levers.lowerBaseGoals,
    ],
    [
      `home advantage +10% (${number(MATCH_HOME_ADVANTAGE)} → ${number(MATCH_HOME_ADVANTAGE * 1.1)})`,
      decomposition.levers.higherHomeAdvantage,
    ],
    ["both changes", decomposition.levers.combined],
  ] as const;
  const leverTable = renderTable(
    [
      "paired variant",
      "goals/match",
      "draws",
      "home wins",
      "away wins",
      "home points advantage",
      "spread",
    ],
    [
      ...leverRows.map(([label, value]) => [
        label,
        estimateCell(value.goalsPerMatch, "number", 3),
        estimateCell(value.drawRate, "percentage"),
        estimateCell(value.homeWinRate, "percentage"),
        estimateCell(value.awayWinRate, "percentage"),
        estimateCell(value.homePointAdvantage, "number", 3),
        estimateCell(value.pointSpread),
      ]),
      [
        "Ekstraklasa",
        estimateCell(realGoals, "number", 3),
        estimateCell(realDraws, "percentage"),
        estimateCell(realHomeWins, "percentage"),
        estimateCell(realAwayWins, "percentage"),
        estimateCell(realHomeAdvantage, "number", 3),
        estimateCell(real.pointSpread),
      ],
    ],
    "markdown"
  );

  const leverDeltaTable = renderTable(
    [
      "paired comparison vs current",
      "Δ goals/match",
      "Δ draws (p.p.)",
      "Δ home wins (p.p.)",
      "Δ away wins (p.p.)",
      "Δ home points advantage",
      "Δ spread",
    ],
    [
      ["base goals -10%", decomposition.leverDeltas.lowerBaseGoals],
      ["home advantage +10%", decomposition.leverDeltas.higherHomeAdvantage],
      ["both changes", decomposition.leverDeltas.combined],
    ].map(([label, raw]) => {
      const value = raw as (typeof decomposition.leverDeltas)["lowerBaseGoals"];
      return [
        label as string,
        estimateCell(value.goalsPerMatch, "number", 3),
        estimateCell(value.drawRate, "percentage"),
        estimateCell(value.homeWinRate, "percentage"),
        estimateCell(value.awayWinRate, "percentage"),
        estimateCell(value.homePointAdvantage, "number", 3),
        estimateCell(value.pointSpread),
      ];
    }),
    "markdown"
  );

  const sourceLinks = [
    ...new Set([
      ...EKSTRAKLASA_REFERENCE.flatMap((season) => season.sources),
      ...MATCH_OUTCOME_REFERENCE.map((season) => season.source),
    ]),
  ]
    .map((url) => `- ${url}`)
    .join("\n");
  const outcomeExperimentSection = audit.outcomeExperiment
    ? renderOutcomeExperiment(audit.outcomeExperiment, outcomeReference)
    : null;

  return [
    "# Audit of the match engine and the table",
    "",
    `- n = ${audit.options.runs} seasons per reported scenario, split into ${audit.options.batches} independently derived seed batches`,
    `- base seed: 0x${audit.options.seed.toString(16)}`,
    `- static snapshot: ${audit.snapshot.matchCount} matches`,
    `- after one cycle of promotions and relegations: ${audit.postPromotion.matchCount} matches`,
    "- notation `mean ± SE (n=…)`; percentages are shares, not percentage points",
    "",
    "## 1. Points spread",
    "",
    pointTable,
    "",
    "## 2. Agreement of strength with place",
    "",
    strengthTable,
    "",
    "### Static snapshot: result of each club",
    "",
    clubTable,
    "",
    "## 3. Goal distribution and home advantage",
    "",
    matchTable,
    "",
    "## 4. Pyramid anomalies",
    "",
    `- promoted club champion: ${estimateCell(audit.promotedChampion, "percentage")} of seasons; per single club promotion: ${estimateCell(audit.promotedClubTitleRate, "percentage")} (${audit.options.runs * RELEGATED_COUNT} club exposures, SE clustered by season)`,
    `- previous champion relegated: ${estimateCell(audit.previousChampionRelegated, "percentage")}`,
    `- reality 2021/22–2025/26: promoted club champion ${estimateCell(real.promotedChampion, "percentage")}; per single club promotion ${estimateCell(real.promotedClubTitleRate, "percentage")} (${real.promotedClubExposures} exposures); previous champion relegated ${estimateCell(real.previousChampionRelegated, "percentage")}`,
    `- with zero events the plug-in SE degenerates to zero; 95% Wilson upper bounds: promoted club champion ${percentage(realPromotedChampionUpper)}, single club promotion ${percentage(realPromotedClubUpper)}, previous champion relegated ${percentage(realPreviousChampionRelegatedUpper)}`,
    "",
    "## 5. Source of the compression: paired scenarios",
    "",
    decompositionTable,
    "",
    "### Paired cost of changing the rating signal",
    "",
    ratingDeltaTable,
    "",
    "The variants use the production `expectedGoals` and `poisson`. Each side of each match has its own RNG stream shared by the variants; the differences are therefore paired without copying the lambda formula.",
    "",
    "### Sensitivity without changing constants",
    "",
    leverTable,
    "",
    "### Paired differences against the current constants",
    "",
    leverDeltaTable,
    "",
    "The `-10%` and `+10%` rows are a counterfactual measurement of elasticity. The command does not change values in `balance.ts`.",
    ...(outcomeExperimentSection ? ["", outcomeExperimentSection] : []),
    "",
    "## 6. Table after 17 rounds against the final table",
    "",
    movementTable,
    "",
    "## 7. Stability between seed batches",
    "",
    batchTable,
    "",
    "## 8. Limits of interpretation",
    "",
    "- The snapshot and the league after rotation are separate cohorts; the report never merges them.",
    "- With a multiplicative lambda, widening the rating deviations `x → x^k` is equivalent to changing the effective sensitivity of the rating ratio. Without an external calibration of the rating scale the effect cannot be assigned unambiguously to the data alone or to the lambda alone.",
    "- Changing the table sensitivity affects places, league revenue, relegation risk, legacy points and the tenure verdict; before adopting it, `pnpm balance` must be run again and the handicaps and legacy thresholds checked.",
    "",
    "## Real data sources",
    "",
    sourceLinks,
  ].join("\n");
};

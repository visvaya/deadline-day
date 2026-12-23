/**
 * Task 4 of the rho study: the measurement itself.
 *
 * Offline, from the pinned CSV only, and it changes nothing in src/. What it
 * produces is a report - the decision about whether any of it reaches the
 * game belongs to task 6 onward and to the product owner.
 *
 * Runs only after `pnpm audit:rho-power` has shown the estimator can find
 * what it is being pointed at. The order is not politeness: if power at
 * rho = -0.04 is poor, verdict B is likely and the study has to know that
 * before it sees a number, not after.
 */
import { valueAt } from "./value-at";
import { writeFileSync } from "node:fs";

import { MATCH_HOME_ADVANTAGE } from "../../src/data/balance";
import { renderTable, type TableFormat } from "../balance-report";
import { parseFlags } from "../cli-args";
import { BLOCK_GRID, separableBlockBootstrap } from "./dixon-coles-blocks";
import { stderrProgress, stderrStep } from "./progress";
import { fitProfile, type ProfileFit } from "./dixon-coles-profile";
import { matchOutcomeReferenceFrom, readPinnedResults } from "../match-engine-audit-reference";
import {
  DEFAULT_BLOCK_REPLICATIONS,
  DEFAULT_LRT_REPLICATIONS,
  ESCALATION_BAND,
  ESCALATION_REPLICATIONS,
  planRun,
  reportStatus,
  type BootstrapRun,
  bootstrapPValue,
  buildWindow,
  conservativeEnvelope,
  impliedDrawShare,
  parametricBootstrap,
  conservativePercentileInterval,
  profileInterval,
  rhoPerSeason,
  transportability,
  type RhoWindow,
} from "./audit-core";
import { mean, percent } from "../stats";

/** docs/decisions/rho-estimator-method.md fixes these. Lowering one is a
 * change to the protocol, not a convenience. */
const BASE_LRT_SEED = 0x1d3c0de;
const BASE_BLOCK_SEED = 0x1d3c0de + 1_000_000;

/**
 * The single pre-registered escalation, from
 * docs/decisions/rho-estimator-method.md: a p-value landing within three
 * Monte Carlo standard errors of the 0.01 threshold at B = 5000 buys exactly
 * one repeat at B = 20000, and that repeat decides.
 *
 * Evaluated by the tool rather than left to whoever reads the report. A rule
 * that depends on someone remembering it is not a stopping rule, and this is
 * the one place where remembering it is hardest - the moment the number lands
 * on the threshold is the moment there is most reason not to.
 */

const KNOWN_FLAGS = ["--md", "--lrt-replications", "--block-replications", "--seed", "--help"];

type WindowResult = {
  name: string;
  window: RhoWindow;
  fit: ProfileFit;
  profile: { lower: number; upper: number; truncated: boolean; failures: number };
  blockInterval: { lower: number; upper: number; estimable: boolean };
  envelope: { lower: number; upper: number };
  pValue: { lower: number; upper: number };
  lrt: BootstrapRun;
  block: BootstrapRun;
  blockDiagnostics: {
    curveFailures: number;
    curvesOutsideDomain: number;
    edgeMinima: number;
    coarseMinima: number;
  };
};

const measure = (
  name: string,
  seasons: readonly string[],
  lrtReplications: number,
  blockReplications: number,
  seedOffset: number
): WindowResult => {
  process.stderr.write(`
[${name}]
`);
  const window = buildWindow(seasons);
  const doneFit = stderrStep("five-start fit and profile");
  const fit = fitProfile(window.matches, { starts: 5 });
  if (fit.startSpread > 1e-6) {
    throw new Error(`starts disagree by ${fit.startSpread.toExponential(2)} on window ${name}`);
  }
  const profile = profileInterval(window.matches, fit, 0.99);
  doneFit();
  const nullRun = parametricBootstrap(
    window,
    fit,
    lrtReplications,
    BASE_LRT_SEED + seedOffset,
    stderrProgress("parametric bootstrap")
  );
  // Separable path: identical draws to the direct implementation, agreeing
  // to 2.4e-6 on rho and under 1.1e-6 on the interval ends over 200 paired
  // resamples, at a thousandth of the cost. See dixon-coles-blocks.ts.
  const blockRun = separableBlockBootstrap(
    window,
    blockReplications,
    BASE_BLOCK_SEED + seedOffset,
    BLOCK_GRID,
    stderrProgress("block bootstrap")
  );
  const blockInterval = conservativePercentileInterval(blockRun, 0.99);
  return {
    name,
    window,
    fit,
    profile,
    blockInterval,
    envelope: conservativeEnvelope(profile, blockInterval),
    pValue: bootstrapPValue(nullRun, fit.likelihoodRatio),
    lrt: nullRun,
    block: blockRun,
    blockDiagnostics: {
      curveFailures: blockRun.curveFailures,
      curvesOutsideDomain: blockRun.curvesOutsideDomain,
      edgeMinima: blockRun.edgeMinima,
      coarseMinima: blockRun.coarseMinima,
    },
  };
};

const num = (value: number, digits = 4): string => value.toFixed(digits);
const pct = (value: number): string => `${value.toFixed(2)}%`;

const observedDrawShare = (seasons: readonly string[]): number => {
  const reference = matchOutcomeReferenceFrom(readPinnedResults(), seasons);
  const draws = reference.reduce((total, season) => total + season.draws, 0);
  const matches = reference.reduce((total, season) => total + season.matches, 0);
  return percent(draws, matches);
};

const renderWindow = (result: WindowResult, format: TableFormat): string =>
  renderTable(
    ["quantity", "value"],
    [
      ["seasons / matches", `${result.window.seasons.length} / ${result.window.matches.length}`],
      ["**ρ̂**", `**${num(result.fit.rho)}**`],
      ["99% profile interval", `[${num(result.profile.lower)}; ${num(result.profile.upper)}]`],
      [
        "block interval, nominally 99% / measured coverage 95,9%",
        result.blockInterval.estimable
          ? `[${num(result.blockInterval.lower)}; ${num(result.blockInterval.upper)}]`
          : "**not estimable – failures could fill a tail**",
      ],
      [
        "**conservative envelope** (coverage ≥ 98,2%)",
        `**[${num(result.envelope.lower)}; ${num(result.envelope.upper)}]**`,
      ],
      [
        "envelope includes zero",
        result.envelope.lower < 0 && result.envelope.upper > 0 ? "yes" : "no",
      ],
      ["LRT statistic", num(result.fit.likelihoodRatio, 3)],
      [
        "**p (parametric bootstrap)**",
        result.pValue.lower === result.pValue.upper
          ? `**${num(result.pValue.lower, 5)}**`
          : `**[${num(result.pValue.lower, 5)}; ${num(result.pValue.upper, 5)}]**`,
      ],
      ["spread between five starts", result.fit.startSpread.toExponential(2)],
      [
        "ρ without fit: profile / interval search",
        `${result.fit.searchFailures} / ${result.profile.failures}`,
      ],
      ["profile interval truncated", result.profile.truncated ? "**yes**" : "no"],
      [
        "admissible range of ρ from the data",
        `[${num(result.fit.feasible.lower, 3)}; ${num(result.fit.feasible.upper, 3)}]`,
      ],
      [
        "replications done / ordered (LRT)",
        `${result.lrt.values.length} / ${result.lrt.requested}`,
      ],
      [
        "replications done / ordered (block)",
        `${result.block.values.length} / ${result.block.requested}`,
      ],
      [
        "optimiser failures in curves / points outside the season domain",
        `${result.blockDiagnostics.curveFailures} / ${result.blockDiagnostics.curvesOutsideDomain}`,
      ],
      ["minima censored at the edge of the grid", String(result.blockDiagnostics.edgeMinima)],
      [
        "coarse minima (no parabola, accuracy half a grid step)",
        String(result.blockDiagnostics.coarseMinima),
      ],
    ],
    format
  );

const buildReport = (
  main: WindowResult,
  sensitivity: WindowResult,
  elapsed: number,
  lrtReplications: number,
  blockReplications: number
): string => {
  const format: TableFormat = "markdown";
  const lines: string[] = [];
  const sameSign = Math.sign(main.fit.rho) === Math.sign(sensitivity.fit.rho);
  const overlap =
    main.envelope.lower <= sensitivity.envelope.upper &&
    sensitivity.envelope.lower <= main.envelope.upper;

  lines.push(
    `# Dependence between the sides' results (ρ) – measurement (${new Date().toISOString().slice(0, 10)})`,
    "",
    `Reproduction: \`pnpm audit:rho --lrt-replications ${lrtReplications} --block-replications ${blockReplications} --md <file>\`. Only from the pinned \`scripts/data/ekstraklasa-results.csv\`, offline, with no changes in \`src/\`. Computation time: ${(elapsed / 60).toFixed(1)} min.`,
    "",
    "Method, budget and decision protocol: `docs/decisions/rho-estimator-method.md`. Power and bias of the estimator: `pnpm audit:rho-power` – **the numbers below are read together with that bias**.",
    "",
    "## 1. Main window – ten seasons",
    "",
    renderWindow(main, format),
    "",
    "## 2. Sensitivity analysis – nine seasons without 2020/21",
    "",
    renderWindow(sensitivity, format),
    "",
    '**Why the block interval carries two numbers.** Its nominal 99% covers a measured **95,9% ± 0,70 p.p.** (`pnpm audit:rho-power`), because the coverage of a percentile interval is ruled by the number of clusters – ten seasons – not by 2944 matches or 2000 draws. To keep calling it a "99% interval" would be to call something what it is known not to be. **The envelope decides, however, not it**, and the coverage of the union of two intervals is no smaller than that of each separately: at the nominal coverage of the profile interval (98,2–99,1%) the envelope covers **at least 98,2%**. This is a derived lower bound, not a measured one – a too narrow block component does not narrow the envelope, it only stops widening it.',
    "",
    "## 3. Agreement of the windows (point 3 of 2.2)",
    "",
    renderTable(
      ["criterion", "result"],
      [
        ["same sign of ρ̂", sameSign ? "yes" : "**no**"],
        ["envelopes overlap", overlap ? "yes" : "**no**"],
        [
          "verdict of point 3",
          sameSign && overlap ? "met" : "**not met – the whole of 2.2 falls, verdict B**",
        ],
      ],
      format
    ),
    ""
  );

  lines.push("## 4. Stopping rule – whether this report is final", "");
  const status = reportStatus(main.pValue, {
    lrtReplications,
    blockReplications,
    seedShift: 0,
  });
  const straddles = main.pValue.lower <= 0.01 && main.pValue.upper > 0.01;
  lines.push(
    renderTable(
      ["criterion", "result"],
      [
        ["LRT / block replications in this run", `${lrtReplications} / ${blockReplications}`],
        [
          "escalation band",
          `[${ESCALATION_BAND.lower.toFixed(4)}; ${ESCALATION_BAND.upper.toFixed(4)}]`,
        ],
        [
          "p falls in the band",
          main.pValue.upper >= ESCALATION_BAND.lower && main.pValue.lower <= ESCALATION_BAND.upper
            ? "yes"
            : "no",
        ],
        [
          "interval p crosses the 0,01 threshold",
          straddles ? "**yes – this run alone does not decide**" : "no",
        ],
        [
          "**report status**",
          status === "inconclusive"
            ? "**INCONCLUSIVE – the p interval crosses 0,01 because of failed replications, and the protocol provides no third run**"
            : status === "smoke"
              ? `**NOT FINAL – smoke run, below the binding ${DEFAULT_LRT_REPLICATIONS} / ${DEFAULT_BLOCK_REPLICATIONS}**`
              : status === "escalation-owed"
                ? `**NOT FINAL – the protocol requires a one-off repeat at \`--lrt-replications ${ESCALATION_REPLICATIONS}\`, and that result decides**`
                : "**final**",
        ],
      ],
      format
    ),
    "",
    "The rule comes from `docs/decisions/rho-estimator-method.md` and was written down before any run. It is one-off: after the repeat at 20 000 there is no third attempt, and outside the band there is not even a first one.",
    ""
  );

  lines.push("## 5. Share of draws implied by the fit", "");
  const observed = observedDrawShare(main.window.seasons);
  lines.push(
    renderTable(
      ["model", "share of draws"],
      [
        ["real data (ten seasons)", pct(observed)],
        [
          "fit without τ (ρ = 0, constrained fit)",
          pct(impliedDrawShare(main.window, main.fit.layout, main.fit.nullParams, 0)),
        ],
        [
          "fit with τ (ρ = ρ̂)",
          pct(impliedDrawShare(main.window, main.fit.layout, main.fit.params, main.fit.rho)),
        ],
      ],
      format
    ),
    "",
    "Computed over the real fixture list from the distribution implied by the fit, not simulated – so without Monte Carlo noise. This is the part of the excess of draws that club heterogeneity does **not** explain; the rest of the engine's gap has another source.",
    ""
  );

  lines.push("## 6. Home advantage, season by season", "");
  const homeRows = main.window.seasons.map((season, index) => {
    const value = valueAt(main.fit.params, main.fit.layout.homeOffset + index);
    return [season, num(value, 4), num(Math.exp(value), 4)];
  });
  const engineAdvantage = MATCH_HOME_ADVANTAGE;
  lines.push(
    renderTable(["season", "home (log)", "multiplier"], homeRows, format),
    "",
    `Average multiplier from the fit: **${num(Math.exp(mean(main.window.seasons.map((_, index) => valueAt(main.fit.params, main.fit.layout.homeOffset + index)))), 4)}**, against \`MATCH_HOME_ADVANTAGE\` = ${num(engineAdvantage, 4)} in the engine. These two numbers **do not have to agree** and the divergence is not a defect: the engine applies the advantage as a one-sided multiplier of the home side on a shared base, while here \`home\` is a log effect next to the full set of club strengths.`,
    ""
  );

  lines.push("## 7. ρ season by season – stability diagnostic only", "");
  lines.push(
    renderTable(
      ["season", "ρ̂ from one season"],
      rhoPerSeason(main.window).map((row) => [row.season, row.rho === null ? "—" : num(row.rho)]),
      format
    ),
    "",
    "The model of this study has **one common ρ** (chapter 3 of the plan); the table above exists to see whether some season is pulling the result on its own. A single season is 306 matches with 35 parameters, so these values are by design very imprecise and **are not a result**.",
    ""
  );

  const transport = transportability(main.window, main.fit, main.window.seasons.length - 1);
  lines.push("## 8. Transportability of club ratings – diagnostic, not a resolution", "");
  lines.push(
    renderTable(
      ["quantity", "value"],
      [
        ["clubs matched to `TEAM_RATINGS`", String(transport.matched)],
        [
          "clubs without a pair",
          transport.unmatched.length === 0 ? "—" : transport.unmatched.join(", "),
        ],
        [
          "attack rank correlation",
          transport.attackCorrelation === null ? "—" : num(transport.attackCorrelation, 3),
        ],
        [
          "defence rank correlation",
          transport.defenceCorrelation === null ? "—" : num(transport.defenceCorrelation, 3),
        ],
      ],
      format
    ),
    "",
    `**This table must not be promoted to a resolution, for the following reason.** \`TEAM_RATINGS\` carries \`snapshotDate: "2026-08-13"\` and describes today's set of the league – it includes Wieczysta, which is not in the pinned CSV ending at 2024/25 at all. These are not the same clubs at the same moment, nor the same scale of parameters, so the rank correlation mostly measures that strong clubs tend to stay strong over the years. A resolution would require pinned historical snapshots of ratings; the repo does not have them, and this study does not obtain them.`,
    ""
  );

  return lines.join("\n");
};

const main = (): void => {
  const cli = parseFlags(process.argv.slice(2), KNOWN_FLAGS, ["--help"]);
  if (cli.has("--help")) {
    console.log(
      [
        "pnpm audit:rho --md <file> [--lrt-replications N] [--block-replications N]",
        "",
        `  --lrt-replications    parametric bootstrap under H0 (default ${DEFAULT_LRT_REPLICATIONS})`,
        `  --block-replications  block bootstrap by seasons (default ${DEFAULT_BLOCK_REPLICATIONS})`,
        "  --md                  target file of the report (required)",
      ].join("\n")
    );
    return;
  }
  const target = cli.get("--md");
  if (!target) throw new Error("--md <file> is required: this run is too slow to print and lose");
  const lrtReplications = Number(cli.get("--lrt-replications") ?? DEFAULT_LRT_REPLICATIONS);
  const blockReplications = Number(cli.get("--block-replications") ?? DEFAULT_BLOCK_REPLICATIONS);
  const seedShift = Number(cli.get("--seed") ?? 0);
  if (!Number.isInteger(seedShift)) throw new Error("--seed must be an integer offset");

  const started = Date.now();
  const plan = planRun({ lrtReplications, blockReplications, seedShift });
  const [mainWindow, sensitivity] = plan.map((entry) =>
    measure(
      entry.name,
      entry.seasons,
      entry.lrtReplications,
      entry.blockReplications,
      entry.seedOffset
    )
  );
  const elapsed = (Date.now() - started) / 1000;
  process.stderr.write(`
Building the report (season and transportability diagnostics)...
`);

  if (mainWindow === undefined || sensitivity === undefined) {
    throw new Error("the run plan must measure a main and a sensitivity window");
  }
  writeFileSync(
    target,
    buildReport(mainWindow, sensitivity, elapsed, lrtReplications, blockReplications),
    "utf8"
  );
  console.log(`Report written: ${target}`);
};

main();

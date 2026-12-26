import { writeFileSync } from "node:fs";

import { AGE_PROFILES, HAGGLE_SALE_BONUS } from "../src/data/balance";
import { parseFlags } from "./cli-args";
import {
  bestFit,
  AGE_RATIO_BANDS,
  canonicalExamples,
  CONSTRAINT_THRESHOLDS,
  DEFAULT_PROFILE,
  feasibleJointSets,
  FIT_TOOL_VERSION,
  FOREIGN_TIERS,
  MARKET_EMPTY_MULTIPLIER,
  MAX_DOMESTIC_FEE,
  MAX_FOREIGN_FEE,
  MAX_UNHAGGLED_FOREIGN_FEE,
  PRICE_ANCHORS,
  PRICE_DEVIATION_BAND,
  SEARCH_RANGE,
  upperAnchorSpreads,
} from "./value-curve-core";

const KNOWN_FLAGS = ["--md", "--help"];
const VALUELESS_FLAGS = ["--help"];

const HELP = `pnpm fit:value-curve [--md <file>]

Sweeps the declared parameter range for feasible value curves, picks the one
closest to the four price anchors, fits the soft-cap knee against qualified
offers, and prints every amount the spec quotes. Reads nothing and changes
no game constant.`;

const round = (value: number): string => value.toFixed(3);

export const buildReport = (): string => {
  const candidates = feasibleJointSets(SEARCH_RANGE);
  const { params, knee } = bestFit(candidates);
  const knees = candidates.find((candidate) => candidate.params === params)!.knees;
  const examples = canonicalExamples(params, knee);
  const anchorTable = upperAnchorSpreads(params, knee);

  return [
    "# Value curve fit",
    "",
    "The parameters are not active. Activation waits for the manifest, the wages and the money scale.",
    "The report is the source of the computed examples; it does not change the target anchors of the spec.",
    "Amounts: EUR million; ratios and errors: fractions, not percentages. Optimum on the declared grid.",
    "",
    "Method: a sweep of the whole declared grid, rejection of the sets that break",
    "any hard constraint, intersection with the band of admissible knees, and only",
    "on that intersection minimization of the sum of squared relative errors of the four anchors.",
    "An empty grid would mean no solution on this grid, never a contradiction in the model.",
    "",
    `Tool version: **${FIT_TOOL_VERSION}**.`,
    `Feasible sets in the declared grid: **${candidates.length}**.`,
    "",
    "| parameter | value |",
    "| --- | ---: |",
    ...Object.entries(params).map(([k, v]) => `| \`${k}\` | ${v} |`),
    `| \`FOREIGN_FEE_SOFT_KNEE\` | ${knee} |`,
    "",
    `Band of feasible knees: **${Math.min(...knees)} – ${Math.max(...knees)}**.`,
    "",
    "## Amount examples",
    "",
    "| example | value |",
    "| --- | ---: |",
    ...Object.entries(examples).map(([k, v]) => `| ${k} | ${round(v)} |`),
    "",
    "## Upper anchors after buyer qualification",
    "",
    "| anchor | base | tiers | offer from | offer to | visible spread | relative | threshold | result |",
    "| --- | ---: | --- | ---: | ---: | ---: | ---: | --- | --- |",
    ...anchorTable.map((row) => {
      const threshold =
        row.spread.tiers.length >= 2
          ? `≥ ${CONSTRAINT_THRESHOLDS.minRelativeSpread} relative`
          : `≥ ${CONSTRAINT_THRESHOLDS.minVisibleSpread} million`;
      return [
        `| ${row.label}`,
        round(row.base),
        row.spread.tiers.map((tier) => tier.name).join(", "),
        round(row.spread.low),
        round(row.spread.high),
        row.spread.visibleSpread.toFixed(2),
        round(row.spread.relative),
        threshold,
        `${row.passes ? "PASS" : "FAIL"} |`,
      ].join(" | ");
    }),
    "",
    "## Fit inputs",
    "",
    "```json",
    JSON.stringify(
      {
        toolVersion: FIT_TOOL_VERSION,
        searchRange: SEARCH_RANGE,
        priceAnchors: PRICE_ANCHORS,
        ageModel: {
          defaultProfile: DEFAULT_PROFILE,
          positionProfiles: AGE_PROFILES,
          ratioReferenceOvr: 70,
          ratioReferenceAge: DEFAULT_PROFILE.peakStart,
          ratioBands: AGE_RATIO_BANDS.map((band) => ({
            label: band.label,
            ageForDefaultProfile: band.at(DEFAULT_PROFILE),
            min: band.min,
            max: band.max,
          })),
        },
        constraintThresholds: CONSTRAINT_THRESHOLDS,
        transfer: {
          haggleSaleBonus: HAGGLE_SALE_BONUS,
          marketEmptyMultiplier: MARKET_EMPTY_MULTIPLIER,
          priceDeviation: PRICE_DEVIATION_BAND,
          maxDomesticFee: MAX_DOMESTIC_FEE,
          maxForeignFee: MAX_FOREIGN_FEE,
          maxUnhaggledForeignFee: MAX_UNHAGGLED_FOREIGN_FEE,
          foreignTiers: FOREIGN_TIERS,
        },
      },
      null,
      2
    ),
    "```",
    "",
    "## Result at full precision",
    "",
    "```json",
    JSON.stringify(
      { params, knee, feasibleKnees: knees, examples, upperAnchorSpreads: anchorTable },
      null,
      2
    ),
    "```",
  ].join("\n");
};

const main = (): void => {
  const flags = parseFlags(process.argv.slice(2), KNOWN_FLAGS, VALUELESS_FLAGS);
  const md = flags.get("--md");
  if (md !== undefined && (md.trim() === "" || md.startsWith("--"))) {
    throw new Error("--md requires a non-empty output path, not another flag");
  }
  if (flags.has("--help")) {
    console.log(HELP);
    return;
  }

  const report = buildReport();
  console.log(report);
  if (md) writeFileSync(md, `${report}\n`, "utf8");
};

main();

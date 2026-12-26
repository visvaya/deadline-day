import { readFileSync, writeFileSync } from "node:fs";

import { renderTable, type TableFormat } from "./balance-report";
import { parseSalesCsv, summarizeSales } from "./sales-summary-core";
import type { SalesSummaryRow } from "./sales-summary-core";
import { parseFlags } from "./cli-args";
import { at } from "../src/logic/invariant";

/**
 * CLI over sales-summary-core: takes two `pnpm balance --dump-sales` dumps -
 * a before and an after - and prints the domestic/foreign split of both
 * offers shown and deals closed, per `clubId x policyName` cell. Task 5
 * builds this before Task 7 changes the buyer, so today's before and after
 * are expected to be identical; the tool exists to measure the change once
 * it lands, not to prove anything about the engine yet.
 */

type Cli = { before: string; after: string; md: string | null };

const KNOWN_FLAGS = ["--before", "--after", "--md"];

const parseSalesSummaryCli = (argv: string[]): Cli => {
  const flags = parseFlags(argv, KNOWN_FLAGS);
  const cli: Cli = {
    before: flags.get("--before") ?? "",
    after: flags.get("--after") ?? "",
    md: flags.get("--md") ?? null,
  };
  if (!cli.before) throw new Error("--before <csv> is required");
  if (!cli.after) throw new Error("--after <csv> is required");
  return cli;
};

const fixed = (value: number, digits = 2): string => value.toFixed(digits);
const pct = (value: number): string => `${fixed(value * 100, 1)}%`;
const money = (value: number | null): string => (value === null ? "–" : `${fixed(value)} mln`);
const diff = (before: number | null, after: number | null): string =>
  before === null || after === null ? "–" : fixed(after - before);

const cellKey = (row: SalesSummaryRow): string => `${row.clubId}|${row.policyName}`;

export const renderSalesSummary = (
  before: readonly SalesSummaryRow[],
  after: readonly SalesSummaryRow[],
  format: TableFormat = "markdown"
): string => {
  const beforeByKey = new Map(before.map((row) => [cellKey(row), row]));
  const afterByKey = new Map(after.map((row) => [cellKey(row), row]));
  const keys = [...new Set([...beforeByKey.keys(), ...afterByKey.keys()])].sort();

  const rows = keys.map((key) => {
    const b = beforeByKey.get(key) ?? null;
    const a = afterByKey.get(key) ?? null;
    const parts = key.split("|");
    return [
      at(parts, 0, "cell key club"),
      at(parts, 1, "cell key policy"),
      b ? pct(b.foreignOfferShare) : "–",
      a ? pct(a.foreignOfferShare) : "–",
      b ? pct(b.foreignDealShare) : "–",
      a ? pct(a.foreignDealShare) : "–",
      b ? money(b.medianOfferPrice) : "–",
      a ? money(a.medianOfferPrice) : "–",
      diff(b?.medianOfferPrice ?? null, a?.medianOfferPrice ?? null),
      b ? money(b.medianRealisedFee) : "–",
      a ? money(a.medianRealisedFee) : "–",
      diff(b?.medianRealisedFee ?? null, a?.medianRealisedFee ?? null),
    ];
  });

  const table = renderTable(
    [
      "clubId",
      "policy",
      "foreign share of offers (before)",
      "foreign share of offers (after)",
      "foreign share of deals (before)",
      "foreign share of deals (after)",
      "median offer price (before)",
      "median offer price (after)",
      "Δ median offer price",
      "median realised fee (before)",
      "median realised fee (after)",
      "Δ median realised fee",
    ],
    rows,
    format
  );

  return [
    "# Sales observer summary: before / after",
    "",
    table,
    "",
    "Median realised fees are computed on samples selected by the policy and by rejections; single cards are not compared by index.",
  ].join("\n");
};

const main = (): void => {
  const cli = parseSalesSummaryCli(process.argv.slice(2));
  const before = summarizeSales(parseSalesCsv(readFileSync(cli.before, "utf8")));
  const after = summarizeSales(parseSalesCsv(readFileSync(cli.after, "utf8")));

  const ascii = renderSalesSummary(before, after, "ascii");
  process.stdout.write(`${ascii}\n`);

  if (cli.md) {
    writeFileSync(cli.md, `${renderSalesSummary(before, after, "markdown")}\n`, "utf8");
    process.stdout.write(`\nReport written: ${cli.md}\n`);
  }
};

main();

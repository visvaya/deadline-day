import { OWN_STAR_RANK } from "../src/logic/simulate-policies";
import {
  FIRST_WINDOW_MEDIAN_GATE,
  FIRST_WINDOW_SHARE_GATE,
  type FirstWindowRow,
  type PressureRow,
  type ShareRow,
  type StarRow,
} from "./spec4-control-dilemmas-core";
import type { FreeAgentCostRow, QuartileRow, ReinvestmentRow } from "./spec4-control-finance-core";
import { distinctSorted } from "./spec4-control-inputs";

/**
 * Markdown rendering for the spec 4 control report, split out of
 * spec4-control-report.ts (the CLI) so the seven sections stay under the
 * file-size guideline and the rendering itself is unit-testable without
 * going through argv parsing or file reads.
 */

export type Report = {
  reportSchemaVersion: number;
  measurementMode: "full" | "smoke";
  firstWindow: readonly FirstWindowRow[];
  affordableShare: readonly ShareRow[];
  pressure: readonly PressureRow[];
  stars: readonly StarRow[];
  freeAgents: readonly FreeAgentCostRow[];
  reinvestment: readonly ReinvestmentRow[];
  quartiles: readonly QuartileRow[];
};

const ANCHORS: readonly string[] = [
  "legia-warszawa",
  "zaglebie-lubin",
  "wisla-krakow",
  "wieczysta-krakow",
];

const fixed = (value: number | null, digits = 2): string =>
  value === null ? "no observations" : value.toFixed(digits);
const pct = (value: number | null, digits = 1): string =>
  value === null ? "no observations" : `${fixed(value * 100, digits)}%`;
const yesNo = (value: boolean): string => (value ? "met" : "not met");

/** Anchors first, in their own fixed order, then the rest alphabetically -
 * the ordering the report's own tables must follow. Rows without an anchor
 * key of their own (a policy-keyed row, say) simply sort into the rest. */
const byAnchor = <T>(rows: readonly T[], key: (_row: T) => string): T[] => {
  const anchorSet = new Set(ANCHORS);
  const anchorRows = ANCHORS.map((id) => rows.find((row) => key(row) === id)).filter(
    (row): row is T => row !== undefined
  );
  const rest = [...rows]
    .filter((row) => !anchorSet.has(key(row)))
    .sort((a, b) => key(a).localeCompare(key(b)));
  return [...anchorRows, ...rest];
};

const table = (headers: readonly string[], rows: readonly (readonly string[])[]): string =>
  [
    `| ${headers.join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.join(" | ")} |`),
  ].join("\n");

const section = (
  title: string,
  note: string | null,
  headers: readonly string[],
  rows: readonly (readonly string[])[]
): string => [`## ${title}`, "", ...(note ? [note, ""] : []), table(headers, rows)].join("\n");

// --------------------------------------------------------------------------
// Section 1: first-window gate
// --------------------------------------------------------------------------

const renderFirstWindowSection = (rows: readonly FirstWindowRow[]): string =>
  section(
    "1. First-window gate (the point before spec 5)",
    `Thresholds: share of windows with a useful and affordable KUPNO (purchase) offer >= ${fixed(FIRST_WINDOW_SHARE_GATE)}; median of useful and affordable offers in the range [${FIRST_WINDOW_MEDIAN_GATE[0]}, ${FIRST_WINDOW_MEDIAN_GATE[1]}]. The column with haggling is an upper bound of what is reachable (haggling can fail).`,
    [
      "clubId",
      "windows",
      "share met",
      "share with haggling",
      "median",
      "failed on target",
      "failed on price",
      "failed on price, reachable by haggling",
      "share gate",
      "median gate",
    ],
    byAnchor(rows, (row) => row.clubId).map((row) => [
      row.clubId,
      String(row.windows),
      pct(row.shareWithUseful),
      pct(row.shareWithUsefulHaggle),
      fixed(row.medianUsefulAffordable),
      String(row.failedOnTargeting),
      String(row.failedOnPrice),
      String(row.failedOnPriceButHaggleReachable),
      yesNo(row.passesShare),
      yesNo(row.passesMedian),
    ])
  );

// --------------------------------------------------------------------------
// Section 2: affordable-strengthening share
// --------------------------------------------------------------------------

const SHARE_HEADERS: readonly string[] = ["key", "external cards", "share useful and affordable"];

const shareTableRow = (row: ShareRow): readonly string[] => [
  row.key,
  String(row.externalCards),
  pct(row.share),
];

const renderAffordableShareSection = (rows: readonly ShareRow[]): string => {
  const clubRows = byAnchor(
    rows.filter((row) => row.dimension === "club"),
    (row) => row.key
  );
  const policyRows = rows.filter((row) => row.dimension === "policy");
  return [
    "## 2. Share of external offers within price reach (observation, no threshold)",
    "",
    "### Clubs",
    "",
    table(SHARE_HEADERS, clubRows.map(shareTableRow)),
    "",
    "### Policies",
    "",
    table(SHARE_HEADERS, policyRows.map(shareTableRow)),
  ].join("\n");
};

// --------------------------------------------------------------------------
// Section 3: financial pressure
// --------------------------------------------------------------------------

const renderPressureSection = (rows: readonly PressureRow[]): string =>
  section(
    "3. Financial pressure: crossing the fixed purchase threshold (observation, no threshold)",
    "A proxy for dilemma (ii) of section 12.2: it counts crossings of the fixed purchase threshold, it does not answer whether the sale was necessary.",
    ["clubId", "share of windows under pressure", "crossings / 100 sales", "crossings / career"],
    byAnchor(rows, (row) => row.clubId).map((row) => [
      row.clubId,
      pct(row.windowsUnderPressureShare),
      row.thresholdCrossingSalesPer100Sales === null
        ? "no observations"
        : fixed(row.thresholdCrossingSalesPer100Sales, 1),
      fixed(row.thresholdCrossingSalesPerCareer, 2),
    ])
  );

// --------------------------------------------------------------------------
// Section 4: the star-sale dilemma
// --------------------------------------------------------------------------

const renderStarSection = (rows: readonly StarRow[]): string =>
  section(
    "4. The star-sale dilemma (observation, no threshold)",
    `Measurement assumption: a star = an own signing (moj) among the top three of the squad by bySquadPriority, OWN_STAR_RANK = ${OWN_STAR_RANK}.`,
    [
      "clubId",
      "paired seeds",
      "careers with a sale",
      "legacy delta",
      "legacy delta (sold)",
      "cash delta",
    ],
    byAnchor(rows, (row) => row.clubId).map((row) => [
      row.clubId,
      String(row.pairedSeeds),
      String(row.careersWithStarSale),
      `${fixed(row.legacy.meanDiff)} +/- ${fixed(row.legacy.standardError)}`,
      row.legacyWhenSold.pairedSeeds === 0
        ? "no observations"
        : `${fixed(row.legacyWhenSold.meanDiff)} +/- ${fixed(row.legacyWhenSold.standardError)}`,
      `${fixed(row.cash.meanDiff)} +/- ${fixed(row.cash.standardError)}`,
    ])
  );

// --------------------------------------------------------------------------
// Section 5: free-agent wage cost
// --------------------------------------------------------------------------

const renderFreeAgentSection = (rows: readonly FreeAgentCostRow[]): string =>
  section(
    "5. Wage cost of free agents (observation, no threshold)",
    "The premium over a fixed two-year horizon and the 0.40-0.60 ratio are computed by pnpm audit:finance-activation; additional diagnostics below.",
    [
      "policy",
      "signings",
      "median annual wage",
      "share of club revenue",
      "median wage cost to handover",
      "median seasons on payroll",
    ],
    rows.map((row) => [
      row.policyName,
      String(row.signings),
      fixed(row.medianAnnualWage),
      pct(row.medianAnnualWageShareOfRecurringRevenue),
      fixed(row.medianWageCostToHandover),
      fixed(row.medianSeasonsOnPayroll),
    ])
  );

// --------------------------------------------------------------------------
// Section 6: reinvestment
// --------------------------------------------------------------------------

const renderReinvestmentSection = (rows: readonly ReinvestmentRow[]): string =>
  section(
    "6. Raw result against budget change (observation, no threshold)",
    null,
    ["clubId", "median sum of raw result", "median budget change", "median rate residual"],
    byAnchor(rows, (row) => row.clubId).map((row) => [
      row.clubId,
      fixed(row.medianRawResultSum),
      fixed(row.medianBudgetChange),
      fixed(row.medianRateResidual),
    ])
  );

// --------------------------------------------------------------------------
// Section 7: titles by advantage quartile
// --------------------------------------------------------------------------

const renderQuartileSection = (groups: readonly QuartileRow[]): string => {
  const titleKeys = distinctSorted(groups.flatMap((group) => Object.keys(group.titles)));
  const shareHeaders = titleKeys.map((title) => `${title} %`);
  return section(
    "7. Titles by advantageScore quartile (observation, no threshold)",
    "The distribution pools all 15 policies at once, it is not a separate measurement per policy; groups Q1-Q2 and Q3-Q4 have different numbers of clubs, so compare shares, not raw counts.",
    ["group", "clubs", "careers", ...titleKeys, ...shareHeaders],
    groups.map((group) => [
      group.label,
      group.clubIds.join(", "),
      String(group.careers),
      ...titleKeys.map((title) => String(group.titles[title] ?? 0)),
      ...titleKeys.map((title) =>
        group.careers === 0 ? "no observations" : pct(group.titleShares[title] ?? 0)
      ),
    ])
  );
};

// --------------------------------------------------------------------------
// Whole report
// --------------------------------------------------------------------------

export const renderReport = (report: Report): string => {
  const modeNote =
    report.measurementMode === "smoke" ? " (smoke mode: measurementMode: smoke)" : "";

  return [
    `# Spec 4 control measurement${modeNote}`,
    renderFirstWindowSection(report.firstWindow),
    renderAffordableShareSection(report.affordableShare),
    renderPressureSection(report.pressure),
    renderStarSection(report.stars),
    renderFreeAgentSection(report.freeAgents),
    renderReinvestmentSection(report.reinvestment),
    renderQuartileSection(report.quartiles),
  ].join("\n\n");
};

import { MIN_BUDGET_SHARE, MIN_INITIAL_BUDGET } from "../src/data/balance";
import { FIT_CLUB_IDS, shortNameForClubId } from "./opening-budget-fit-core";
import type {
  ClubVariantRow,
  DriftRow,
  RngPairing,
  VariantResult,
} from "./opening-budget-fit-scan";
import { candidateKey } from "./opening-budget-fit-scan";

/**
 * Rendering for `pnpm fit:opening-budget`. Text only: every number arrives
 * already computed, so a table can never quietly become a second calculation
 * that disagrees with the JSON beside it.
 */

/** Report tables are read by a person, so they round; the JSON keeps full
 * precision. */
const num = (value: number, digits = 3): string => value.toFixed(digits);

const row = (cells: readonly string[]): string => `| ${cells.join(" | ")} |`;

const table = (header: readonly string[], rows: readonly string[][]): string =>
  [row(header), row(header.map(() => "---")), ...rows.map((cells) => row(cells))].join("\n");

export type NamedSlice = {
  readonly label: string;
  readonly rationale: string;
  readonly variant: VariantResult;
};

export type NamedRateSweep = {
  readonly label: string;
  readonly variants: readonly VariantResult[];
};

/** The four clubs whose backer tier is anything but `none`. */
const BACKER_CLUBS = ["Widzew", "Wieczysta", "Korona", "Motor"];

/** The five clubs that start a career in Europe. Later qualifications are a
 * simulation result, never a static list, so only the starting berths are
 * named here. */
const EUROPEAN_STARTERS = ["Lech", "Górnik", "Jagiellonia", "Raków", "GKS"];

const clubTable = (clubs: readonly ClubVariantRow[]): string =>
  table(
    [
      "club",
      "floor",
      "share",
      "upgrade cost",
      "backing",
      "budget",
      "binding",
      "share of revenue",
      "balance without cups",
      "cups / season",
      "balance with cups",
      "reinvestment / season",
      "after S1",
      "after S5",
      "at handover",
    ],
    clubs.map((club) => [
      club.shortName,
      num(club.absoluteFloor, 2),
      num(club.shareBudget),
      num(club.usefulPurchaseCost),
      club.backerSupportFloor === null ? "–" : num(club.backerSupportFloor),
      `**${num(club.initialBudget)}**`,
      club.binding.join(" + "),
      num(club.budgetShareOfRevenue, 3),
      num(club.medianOperatingBalance),
      num(club.medianCupIncome),
      num(club.medianSeasonIncome),
      num(club.projectedTransferBudgetChange),
      num(club.medianCashAfterSeason1),
      num(club.medianCashAfterSeason5),
      num(club.medianCashAtHandover),
    ])
  );

const backerTable = (clubs: readonly ClubVariantRow[]): string =>
  table(
    ["club", "tier", "backer floor", "budget", "binds"],
    clubs
      .filter((club) => BACKER_CLUBS.includes(club.shortName))
      .map((club) => [
        club.shortName,
        club.backerTier,
        club.backerSupportFloor === null ? "–" : num(club.backerSupportFloor),
        num(club.initialBudget),
        club.binding.includes("backerSupportFloor")
          ? "**yes**"
          : club.backerSupportFloor === null
            ? "no floor"
            : "no – exists but does not bind",
      ])
  );

const europeanTable = (clubs: readonly ClubVariantRow[]): string =>
  table(
    [
      "club",
      "budget",
      "median balance without cups",
      "median cup income in S1",
      "median career cup income",
      "cup money returned to the budget",
      "after S5",
      "at handover",
    ],
    clubs
      .filter((club) => EUROPEAN_STARTERS.includes(club.shortName))
      .map((club) => [
        club.shortName,
        num(club.initialBudget),
        num(club.medianOperatingBalance),
        num(club.medianFirstSeasonCupIncome),
        num(club.medianCareerCupIncome),
        num(club.medianReinvestedCareerCupIncome),
        num(club.medianCashAfterSeason5),
        num(club.medianCashAtHandover),
      ])
  );

const aggregateTable = (variants: readonly VariantResult[]): string =>
  table(
    [
      "variant",
      "feasible",
      "Σ Δ budget",
      "clubs with a negative median after S5",
      "pooled p95 after S5",
      "budget IQR",
      "min",
      "median",
      "max",
      "max/min",
      "floor binds at",
    ],
    variants.map((variant) => [
      `\`${variant.key}\``,
      variant.feasible ? "yes" : "**no**",
      num(variant.aggregate.totalBudgetDeltaVsCurrent, 2),
      String(variant.aggregate.clubsNegativeMedianCashAfterSeason5),
      num(variant.aggregate.pooledP95CashAfterSeason5, 2),
      num(variant.aggregate.iqrBudget),
      num(variant.aggregate.minBudget),
      num(variant.aggregate.medianBudget),
      num(variant.aggregate.maxBudget),
      num(variant.aggregate.maxOverMinBudget, 2),
      String(variant.aggregate.boundByComponent.absoluteFloor),
    ])
  );

const sliceSection = (slice: NamedSlice): string => {
  const a = slice.variant.aggregate;
  return [
    `### Cross-section “${slice.label}” – \`${slice.variant.key}\``,
    "",
    `${slice.rationale} **The name is not a recommendation.**`,
    "",
    `- feasible: ${slice.variant.feasible ? "yes" : `**no** – ${slice.variant.infeasibleReasons.join("; ")}`}`,
    `- sum of differences from today's budgets: ${num(a.totalBudgetDeltaVsCurrent, 2)} million`,
    `- clubs out of all eighteen able to afford a representative upgrade: ${a.clubsCoveringUsefulCost}/18`,
    `- clubs with a negative **median** of cash: after S1 ${a.clubsNegativeMedianCashAfterSeason1}, after S5 ${a.clubsNegativeMedianCashAfterSeason5}, at handover ${a.clubsNegativeMedianCashAtHandover}`,
    `- pooled p95 of cash after five seasons of a full career: ${num(a.pooledP95CashAfterSeason5, 2)} million`,
    `- cash at handover: ${num(a.handoverCashLegacyProxyPoints, 1)} pts as a **proxy of the contribution to the legacy at handover** (without S6–S8), ${num(a.medianHandoverVerdictPoints, 1)} verdict pts (current multipliers)`,
    `- the \`MIN_INITIAL_BUDGET\` floor binds at ${a.boundByComponent.absoluteFloor} clubs: ${a.floorBoundClubs.join(", ") || "–"}`,
    "",
    "#### All eighteen clubs",
    "",
    clubTable(slice.variant.clubs),
    "",
    "#### The four clubs with a backer tier",
    "",
    backerTable(slice.variant.clubs),
    "",
    "#### The five starting European entrants",
    "",
    "Later qualifications are a simulation result and already sit in the median balance; this table singles out only the clubs that enter Europe at the start of the tenure.",
    "",
    europeanTable(slice.variant.clubs),
  ].join("\n");
};

export const renderReport = (input: {
  readonly stem: string;
  readonly generatedAt: string;
  readonly inputs: readonly { readonly path: string; readonly sha256: string }[];
  readonly baseSha: string;
  readonly engineVersions: readonly string[];
  readonly careers: number;
  readonly seasons: number;
  readonly drift: readonly DriftRow[];
  readonly driftTolerance: number;
  readonly rngPairing: RngPairing;
  readonly gridSize: number;
  readonly feasibleCount: number;
  readonly front: readonly VariantResult[];
  readonly rateSweeps: readonly NamedRateSweep[];
  readonly slices: readonly NamedSlice[];
  readonly current: readonly ClubVariantRow[];
}): string => {
  const maxDrift = Math.max(...input.drift.map((d) => Math.abs(d.difference)));
  return [
    `# First-window budget and reinvestment – fit ${input.stem}`,
    "",
    "## DECISION REQUIRED",
    "",
    "This report **activates nothing**. It measures the feasible variants of the first-window budget, of a one-off support floor from the owner or sponsor and of the reinvestment rate, and ends with five questions to the product owner. No constant in `src/` has been changed.",
    "",
    "## Inputs",
    "",
    `- base commit: \`${input.baseSha}\``,
    `- measurement date: ${input.generatedAt}`,
    `- engine versions in the dumps: ${input.engineVersions.join(", ")}`,
    `- careers: ${input.careers} per run, seasons: ${input.seasons} per run`,
    "",
    table(
      ["file", "sha256"],
      input.inputs.map((entry) => [`\`${entry.path}\``, `\`${entry.sha256}\``])
    ),
    "",
    "### `passive always-pass estimate`",
    "",
    "The cash under every reinvestment rate is rebuilt **post hoc** from the seasons that the engine actually played with the `alwaysPass` policy:",
    "",
    "```",
    "candidateCashAfterN = candidateInitialBudget",
    "                    + rate x sum(actualBalanceWithoutTransfersAndCups[1..n] + creditedCupIncome[1..n])",
    "```",
    "",
    "This is an **approximation by a passive policy**, not a simulation of the player's decisions. An active policy would buy and sell depending on the cash that the variant is changing, so its counterfactual squad cannot be read from the dump and is not faked here. Cup income **is** included since schema 4 of the season dump.",
    "",
    "### Input drift",
    "",
    `The median \`actualBalanceWithoutTransfersAndCups\` per club from the control run, against \`metrics.ladderShares[].medianSeasonBalance\` pinned in the activation summary of 2026-09-10. Largest difference: **${maxDrift.toExponential(2)}**, tolerance \`${input.driftTolerance}\`. The dumps are not compared byte for byte, because they carry \`engineVersion\`, which was raised later without a change to this mechanic.`,
    "",
    table(
      ["club", "measured", "pinned", "difference"],
      input.drift.map((d) => [
        d.clubShortName,
        num(d.measured, 4),
        num(d.pinned, 4),
        d.difference.toExponential(2),
      ])
    ),
    "",
    "### RNG stream identity",
    "",
    "The `rngDrawCount` counter must be **identical after every season played** in both runs. A difference in any season would mean that the runs played different football, and it blocks the report – even if the verdict differed too.",
    "",
    "A difference in the **final** counter is allowed only where a career crossed the `ROZWIĄZANIE KONTRAKTU` (contract termination) verdict branch, the only one that makes no draw. `computeVerdict` reads `kasa` (cash), and the control run does not book cups, so this crossing comes from the design, not from a fault; the epilogue then cascades that one draw. A difference without crossing that boundary is **unattributed** and blocks the report.",
    "",
    `Measured: the final counter differs in **${input.rngPairing.finalTallyDiffers} of ${input.rngPairing.totalCareers}** careers (${((100 * input.rngPairing.finalTallyDiffers) / input.rngPairing.totalCareers).toFixed(2)}%); ${input.rngPairing.verdictBoundaryCrossed} careers crossed the verdict boundary. Every counter difference falls within this set; careers that crossed the boundary and still have a matching counter are cases where the epilogue cascade made up for that one draw.`,
    "",
    "## Current state",
    "",
    `Today's rule is \`max(scaledRecurringRevenue x ${MIN_BUDGET_SHARE}, ${MIN_INITIAL_BUDGET})\` with a single historical \`ownerBudgetPercentile\`. The floor binds at fifteen of the eighteen clubs; only Legia, Lech and Pogoń are above it.`,
    "",
    table(
      ["club", "today's budget"],
      input.current.map((club) => [club.shortName, num(club.currentInitialBudget)])
    ),
    "",
    "## Grid",
    "",
    `The full product of five axes: \`budgetShare\` 0.18–0.30 in steps of 0.01; \`usefulUpgradeOvrDelta\` 0/1/2; \`boardReinvestmentRate\` 0.20–0.80 in steps of 0.05 plus a control 1.00; \`strongBackerPercentile\` 0.90/0.95; \`activeBackerPercentile\` 0.75/0.80. **${input.gridSize} variants**, of which feasible **${input.feasibleCount}**.`,
    "",
    `A variant is **infeasible** when even one club does not cover the cost of a representative upgrade, when \`MIN_INITIAL_BUDGET\` binds at ten clubs or more, or when any value is non-positive where the contract forbids it. 18/18 affordability is a **control invariant** of the \`max(...)\` formula, not an axis of choice.`,
    "",
    "## Pareto front",
    "",
    "Four exact axes, without folding them into one weight: minimize the sum of `candidateInitialBudget - currentInitialBudget` over the clubs, minimize the number of clubs with a negative median `cashAfterSeason5`, minimize the pooled `p95(cashAfterSeason5)`, maximize `IQR(candidateInitialBudget)`.",
    "",
    `The front has **${input.front.length}** variants.`,
    "",
    aggregateTable(input.front),
    "",
    "### The front does not settle the reinvestment rate",
    "",
    `All variants of the front have \`rate\` = ${[...new Set(input.front.map((v) => v.candidate.boardReinvestmentRate.toFixed(2)))].join(", ")}. **This is an artefact of how the axes are defined, not proof that this rate is the right one.**`,
    "",
    "With the other four axes fixed, the reinvestment rate **affects** neither the sum of budget differences nor the IQR – both depend on the budget rule alone. It does affect the other two axes monotonically, and for the worse: some clubs have a negative median operating balance, so a higher rate deepens their cash below zero, and the measured pooled `p95` rises over the whole sweep. A lower rate therefore dominates a higher one on all four axes at once, and the front can contain only the minimum of the grid.",
    "",
    "The sweep measured separately for every named cross-section; only `rate` changes, the other four axes stay as in its club table:",
    "",
    ...input.rateSweeps.flatMap((sweep) => [
      `### Rate sweep: ${sweep.label}`,
      "",
      table(
        [
          "rate",
          "clubs with a negative median after S5",
          "pooled p95 after S5",
          "Σ Δ budget",
          "budget IQR",
        ],
        sweep.variants.map((variant) => [
          num(variant.candidate.boardReinvestmentRate, 2),
          String(variant.aggregate.clubsNegativeMedianCashAfterSeason5),
          num(variant.aggregate.pooledP95CashAfterSeason5, 2),
          num(variant.aggregate.totalBudgetDeltaVsCurrent, 3),
          num(variant.aggregate.iqrBudget, 4),
        ])
      ),
      "",
    ]),
    "",
    "**Conclusion for question 3:** the front will not select the rate. The reinvestment rate is a choice between the cash safety of the weaker clubs and the size of the pool the player turns over in later windows – and this measurement does not score the second at all, because the passive `alwaysPass` policy buys nothing. The answer to it is a design decision, not a reading from a table.",
    "",
    "## Three named cross-sections",
    "",
    ...input.slices.map((slice) => `${sliceSection(slice)}\n`),
    "## What this report does not prove",
    "",
    "- **It does not measure the four cards of the reactive market.** The four-offer gate comes after spec 5 and is not faked here by the current generator.",
    "- **It does not measure a change in the player's decisions.** The whole cash layer is an approximation by the passive `alwaysPass` policy; an active policy would spend differently, and its squad would be different.",
    "- **It does not measure the target distribution of verdict titles.** Handicaps, legacy thresholds and difficulty calibration stay untouched; new budgets will move them and require a separate calibration.",
    "- **It does not measure the final cash after the epilogue.** `LEGACY_KASA` scores the state after S8, and the dump ends at the handover of the club. The legacy number shown is only a conversion of the S5 cash into the same unit; activation requires a measurement of full careers.",
    "",
    "An omission of the cups **is not on this list and should not be**: since schema 4 of the season dump `creditedCupIncome` enters the approximation and is measured, not omitted.",
    "",
    "## Five questions to the product owner",
    "",
    "1. **`budgetShare`** – what share of the scaled recurring revenue does a club give to the first window?",
    "2. **`usefulUpgradeOvrDelta`** – by how much OVR above the target level of the position is a purchase to be a “useful upgrade”: 0, 1 or 2?",
    "3. **`boardReinvestmentRate`** – what part of the season's operating result returns to the transfer budget?",
    "4. **the `strong` percentile** – 0.90 or 0.95, for Widzew and Wieczysta?",
    "5. **the `active` percentile** – 0.75 or 0.80, for Korona?",
    "",
    "There is no sixth knob and there are no separate values per club. Motor stays `restrained` – a deliberate absence of a floor – and the other fourteen clubs `none`.",
    "",
    "After the decision a separate plan of **atomic activation** is written. Carrying it out requires migrating the historical `ownerBudgetPercentile` field to `backerBudgetPercentile` together with all types, tests and consumers: the two fields must not coexist after activation.",
    "",
  ].join("\n");
};

/** Every club in the declared order, for the "Current state" table. */
export const clubOrder = (): readonly string[] => FIT_CLUB_IDS.map(shortNameForClubId);

export { candidateKey };

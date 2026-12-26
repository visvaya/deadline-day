import { EUROPEAN_PRIZE_MONEY } from "../src/data/balance";
import { renderTable } from "./balance-report";
import type { EuropeanCup } from "../src/data/types";
import {
  CUPS,
  STRENGTH_GRID,
  VARIANTS,
  analyticCell,
  rawAdvance,
  type CellAudit,
  type EuropeanCupsAudit,
} from "./european-cups-audit-core";
import {
  CAREER_CLUBS,
  CAREER_POLICIES,
  distributionOf,
  firstCampaignPerCareer,
  groupBy,
  qualifyResidual,
  type CampaignObservation,
  type CareerRun,
  type StrengthDistribution,
} from "./european-cups-careers";
import {
  ACCESS_LIST_2027_28,
  EUROPEAN_REFERENCE,
  REAL_LEAGUE_PHASE_PRIZE,
} from "./european-cups-audit-reference";

const fixed = (value: number, digits = 2): string => value.toFixed(digits);
const pct = (value: number, digits = 1): string => `${fixed(value * 100, digits)}%`;

const cellOf = (cells: readonly CellAudit[], cup: string, strength: number): CellAudit => {
  const found = cells.find((c) => c.analytic.cup === cup && c.analytic.strength === strength);
  if (!found) throw new Error(`No cell for ${cup}@${strength}`);
  return found;
};

const directTable = (audit: EuropeanCupsAudit): string =>
  renderTable(
    [
      "strength",
      ...CUPS.flatMap((cup) => [
        `${cup} pQ analyt.`,
        `${cup} pQ empir.`,
        `${cup} pKO analyt.`,
        `${cup} pKO empir.`,
      ]),
    ],
    STRENGTH_GRID.map((strength) => [
      String(strength),
      ...CUPS.flatMap((cup) => {
        const c = cellOf(audit.cells, cup, strength);
        return [
          pct(c.analytic.pQualify),
          pct(c.empirical.pQualify),
          pct(c.analytic.pKnockout),
          pct(c.empirical.pKnockout),
        ];
      }),
    ]),
    "markdown"
  );

const cascadeTable = (audit: EuropeanCupsAudit): string =>
  renderTable(
    [
      "start",
      "strength",
      "league phase (analyt.)",
      "league phase (empir.)",
      "knockout (analyt.)",
      "knockout (empir.)",
      "income (analyt.)",
      "income (empir.)",
      "draws (analyt.)",
      "draws (empir.)",
      "legs 1/2/3",
    ],
    CUPS.flatMap((cup) =>
      STRENGTH_GRID.map((strength) => {
        const c = cellOf(audit.cells, cup, strength);
        const legs = c.empirical.legCounts.map((count) => pct(count / c.empirical.n, 0));
        return [
          cup,
          String(strength),
          pct(c.analytic.reachLeague),
          pct(c.empirical.reachLeague),
          pct(c.analytic.reachKnockout),
          pct(c.empirical.reachKnockout),
          fixed(c.analytic.expectedIncome),
          `${fixed(c.empirical.meanIncome)} ± ${fixed(c.empirical.seIncome, 3)}`,
          fixed(c.analytic.expectedDraws, 3),
          fixed(c.empirical.meanDraws, 3),
          legs.join(" / "),
        ];
      })
    ),
    "markdown"
  );

const variantComparisonTable = (): string =>
  renderTable(
    ["strength", ...VARIANTS.map((v) => `LK pQualify (${v.id})`)],
    STRENGTH_GRID.map((strength) => [
      String(strength),
      ...VARIANTS.map((v) => pct(rawAdvance(v.odds, "LK", strength).pQualify)),
    ]),
    "markdown"
  );

const variantIncomeTable = (): string =>
  renderTable(
    ["start", "strength", ...VARIANTS.map((v) => `income (${v.id})`)],
    CUPS.flatMap((cup) =>
      STRENGTH_GRID.map((strength) => [
        cup,
        String(strength),
        ...VARIANTS.map((v) => fixed(analyticCell(v.odds, cup, strength).expectedIncome)),
      ])
    ),
    "markdown"
  );

const strengthTable = (audit: EuropeanCupsAudit): string =>
  renderTable(
    ["club", "n", "P25", "median", "P75"],
    audit.strength.clubs.map((club) => [
      club.krotko,
      String(club.n),
      fixed(club.p25, 1),
      fixed(club.median, 1),
      fixed(club.p75, 1),
    ]),
    "markdown"
  );

/** What the model says at one strength, whatever that strength came from. */
const modelAtTable = (audit: EuropeanCupsAudit, strength: number): string =>
  renderTable(
    ["cup", "pQualify", "pKnockout", "league phase after the cascade", "income"],
    CUPS.map((cup) => {
      const c = analyticCell(audit.variant.odds, cup, strength);
      return [cup, pct(c.pQualify), pct(c.pKnockout), pct(c.reachLeague), fixed(c.expectedIncome)];
    }),
    "markdown"
  );

const distributionRow = (
  audit: EuropeanCupsAudit,
  cup: EuropeanCup,
  d: StrengthDistribution
): string[] => [
  d.label,
  String(d.n),
  fixed(d.p25, 1),
  fixed(d.median, 1),
  fixed(d.p75, 1),
  fixed(d.mean, 1),
  pct(rawAdvance(audit.variant.odds, cup, d.median).pQualify),
  pct(d.qualifiedShare),
];

const DISTRIBUTION_HEADERS = [
  "group",
  "n campaigns",
  "strength P25",
  "median strength",
  "strength P75",
  "mean strength",
  "model `pQualify` at the median",
  "observed share of advances",
];

const campaignTable = (audit: EuropeanCupsAudit, run: CareerRun): string =>
  renderTable(
    ["cup", ...DISTRIBUTION_HEADERS.slice(1)],
    CUPS.flatMap((cup) => {
      const d = distributionOf(
        cup,
        run.observations.filter((o) => o.cup === cup)
      );
      return d ? [[cup, ...distributionRow(audit, cup, d).slice(1)]] : [];
    }),
    "markdown"
  );

/** One breakdown table per cup, split by whatever the caller groups on. The
 * split is the point: a single median hides that a `trudny` (hard) club and a
 * `latwy` (easy) club are not the same entrant, and that season 5 is not season 1. */
const breakdownTable = (
  audit: EuropeanCupsAudit,
  run: CareerRun,
  cup: EuropeanCup,
  key: (_o: CampaignObservation) => string | number,
  order: readonly (string | number)[]
): string =>
  renderTable(
    DISTRIBUTION_HEADERS,
    groupBy(
      run.observations.filter((o) => o.cup === cup),
      key,
      order
    ).flatMap(({ key: value, observations }) => {
      const d = distributionOf(String(value), observations);
      return d
        ? [distributionRow(audit, cup, d)]
        : [[String(value), "0", "–", "–", "–", "–", "–", "–"]];
    }),
    "markdown"
  );

const referenceTable = (): string =>
  renderTable(
    ["point", "kind", "cup", "season", "entry round", "measured event", "value", "threshold?"],
    EUROPEAN_REFERENCE.map((point) => [
      point.label,
      point.kind === "projection"
        ? "projection"
        : point.kind === "historical"
          ? "historical result"
          : "model estimate",
      point.cup,
      point.season,
      point.entryRound,
      point.eventDefinition,
      pct(point.value),
      "NO",
    ]),
    "markdown"
  );

const accessTable = (): string =>
  renderTable(
    ["place", "cup", "entry round", "two-legged ties to the league phase"],
    ACCESS_LIST_2027_28.map((row) => [
      row.spot,
      row.cup,
      row.entryRound,
      row.tiesToLeaguePhase === null ? "–" : String(row.tiesToLeaguePhase),
    ]),
    "markdown"
  );

const checksTable = (audit: EuropeanCupsAudit): string =>
  renderTable(
    ["check", "description", "result", "details"],
    audit.checks.map((check) => [
      check.id,
      check.opis,
      check.passed ? "GREEN" : "RED",
      check.detail,
    ]),
    "markdown"
  );

export const renderEuropeanCupsAudit = (audit: EuropeanCupsAudit): string => {
  const failed = audit.checks.filter((c) => !c.passed);
  const lines: string[] = [];

  lines.push(`# Audit of the European cups: variant \`${audit.variant.id}\``);
  lines.push("");
  lines.push(
    `The tool from chapter 9 of \`docs/decisions/european-cups-audit.md\`. Offline, read-only: no balance constant is changed, the variants live in \`scripts/european-cups-audit-core.ts\`.`
  );
  lines.push("");
  lines.push(
    `Variant: **${audit.variant.id}**: ${audit.variant.opis}. Campaigns per cell: ${audit.cli.runs}. Seed: \`0x${audit.cli.seed.toString(16)}\`. Starting squads per club: ${audit.strength.samplesPerClub}.`
  );
  lines.push("");
  lines.push(
    `**Internal checks: ${failed.length === 0 ? "all green" : `${failed.length} RED`}.** The checks test only whether the model does what it says about itself. None compares the game with the outside world: the audit found that there is no external number fit to be a threshold.`
  );
  lines.push("");
  lines.push(checksTable(audit));

  lines.push("");
  lines.push("## 1. Direct probabilities");
  lines.push("");
  lines.push(
    "`pQualify` from the first leg, `pKnockout` conditional on getting through qualifying: one analytical and one empirical column each. A divergence larger than sampling noise means an implementation error, not an error in a constant."
  );
  lines.push("");
  lines.push(directTable(audit));

  lines.push("");
  lines.push("## 2. After the cascade: phases, income, draws");
  lines.push("");
  lines.push(
    "`league phase` means reaching the league phase of **any** of the competitions the club can drop into. `draws` is the measured number of `rng.next()` calls in a campaign: the RNG contract from chapter 7, counted by a counter wrapping the stream, not derived from the same formula that is being examined."
  );
  lines.push("");
  lines.push(cascadeTable(audit));

  lines.push("");
  lines.push("## 3. Who really plays in Europe, and with what strength");
  lines.push("");
  if (audit.campaigns === null) {
    lines.push(
      "**Career layer switched off (`--careers 0`).** Without it this report has nothing to answer the question about the strength of a cup entrant with: the distribution of starting squads in the subsection below **is not** a substitute for it."
    );
  } else {
    const run = audit.campaigns;
    lines.push(
      `Measurement on full, headless careers: ${run.careers} games (${audit.cli.careers} per \`club × policy\` cell, ${CAREER_CLUBS.length} clubs × ${Object.keys(CAREER_POLICIES).length} policies), from which ${run.observations.length} European campaigns came. Strength is **the exact \`sila\` (strength) value recorded by the engine** on the season line: the same number that \`playRound\` passed to \`resolveSeasonalEuropeanOutcome\`, weighted by the bench for the cup actually played and taken from the squad after transfers and development. No mapping of strength ranks onto table places.`
    );
    const [firstError] = run.errors;
    if (firstError !== undefined) {
      lines.push("");
      lines.push(
        `**${run.errors.length} careers threw an exception and did not enter the distribution**; the first: ${firstError.clubId}/${firstError.policy}/${firstError.seed}: ${firstError.message}`
      );
    }
    lines.push("");
    lines.push(campaignTable(audit, run));
    lines.push("");
    lines.push(
      "Season 1 never has a campaign: the club enters the game without a cup, so the distributions below start at season 2. The last column is the **observed** share of campaigns that got through qualifying in the starting cup. It is not independent evidence: these careers were played by the same model, so it measures the consistency of the implementation, not the accuracy of the constants."
    );
    lines.push("");
    lines.push(
      "Paired difference between observation and model at the **measured** strength of each campaign:"
    );
    lines.push("");
    lines.push(
      renderTable(
        ["cup", "sample", "campaigns", "seeds", "observation − model (p.p.)"],
        CUPS.flatMap((cup) => {
          const all = run.observations.filter((o) => o.cup === cup);
          const model = (o: CampaignObservation): number =>
            Math.min(1, rawAdvance(audit.variant.odds, cup, o.strength).pQualify);
          const rows: string[][] = [];
          for (const [label, sample] of [
            ["all campaigns", all],
            ["first in the career", firstCampaignPerCareer(all)],
          ] as const) {
            const residual = qualifyResidual(sample, model);
            if (residual) {
              rows.push([
                cup,
                label,
                String(residual.observations),
                String(residual.clusters),
                `${fixed(residual.mean * 100, 1)} ± ${fixed(residual.se * 100, 1)}`,
              ]);
            }
          }
          return rows;
        }),
        "markdown"
      )
    );
    lines.push("");
    lines.push(
      "The standard error is **clustered by seed**, not by career or by campaign. Every seed returns in all `club × policy` cells and draws the same formation and the same market there, so careers from one seed are not independent either. The cluster level is not a detail here: clustering by career gave −2.8 ± 1.2 p.p. for the LM, which reads like a real divergence, and clustering by seed −1.9 ± 1.5 p.p., that is noise. Treating every campaign as independent tightens the interval even more and misleads even more."
    );
    lines.push("");
    lines.push(
      "The second row of each cup takes **only the first campaign of a given career**. The number of campaigns in a career depends on their results (advancing in the LM pays, the richer club stays in the top two and plays there again), so averaging over all campaigns samples successes and failures at different rates. Whether the **first** campaign exists at all cannot depend on its own result, so this sample is free of that effect, at the cost of a smaller n."
    );
    for (const cup of CUPS) {
      lines.push("");
      lines.push(`### ${cup}: distribution by season, club and policy`);
      lines.push("");
      lines.push("Season:");
      lines.push("");
      lines.push(breakdownTable(audit, run, cup, (o) => o.sezon, [1, 2, 3, 4, 5]));
      lines.push("");
      lines.push("Club:");
      lines.push("");
      lines.push(breakdownTable(audit, run, cup, (o) => o.clubId, CAREER_CLUBS));
      lines.push("");
      lines.push("Player policy:");
      lines.push("");
      lines.push(breakdownTable(audit, run, cup, (o) => o.policy, Object.keys(CAREER_POLICIES)));
    }
    lines.push("");
    lines.push("### The model at the median strength of an LK entrant");
    lines.push("");
    const lk = distributionOf(
      "LK",
      run.observations.filter((o) => o.cup === "LK")
    );
    if (lk) {
      lines.push(
        `Median strength of a club that actually plays in the LK: **${fixed(lk.median, 1)}** (n = ${lk.n}, P25–P75 ${fixed(lk.p25, 1)}–${fixed(lk.p75, 1)}). This is the point at which \`pQualify\` has to be read, not the anchor \`strength = 62\`, which is a construction point of the model and not a measured average of entrants.`
      );
      lines.push("");
      lines.push(modelAtTable(audit, lk.median));
    }
  }
  lines.push("");
  lines.push("### Strength distribution of starting squads: supporting material");
  lines.push("");
  lines.push(
    `Season 1 starting squads, generated by the \`CHOOSE_DIFFICULTY\` path, weighted by the bench as for a club **without** cups. Median of the club medians: **${fixed(audit.strength.leagueMedian, 1)}**. The table says only how wide the field is at the start; **it does not assign cup places to clubs**: who plays in Europe is settled by the season played, not by the rank of squad strength.`
  );
  lines.push("");
  lines.push(strengthTable(audit));
  lines.push("");
  lines.push(
    `The model anchor \`edge = 0\` at strength 62 is a **construction point**, not a confirmed league average: the median starting squad comes out at ${fixed(audit.strength.leagueMedian, 1)}, and the clubs playing in the cups are clearly stronger than both of these numbers.`
  );
  lines.push("");
  lines.push("## 4. Variants: sensitivity analysis only");
  lines.push("");
  lines.push(
    "Neither A nor B is a recommendation. The tables show what each set of constants would do to `pQualify` in the LK and to the income of all three paths (LM and LE change only through the tail of the cascade)."
  );
  lines.push("");
  lines.push(variantComparisonTable());
  lines.push("");
  lines.push(variantIncomeTable());

  lines.push("");
  lines.push("## 5. External material: pinned, without a verdict");
  lines.push("");
  lines.push(
    "Each point carries its kind, entry round and the exact definition of the event, because that is exactly what was missing in the deleted docs/puchary.md. The `threshold?` column is a hard `NO` for all of them."
  );
  lines.push("");
  lines.push(referenceTable());
  lines.push("");
  for (const point of EUROPEAN_REFERENCE) {
    lines.push(
      `- **${point.label}**: ${point.caveat}. Source: ${point.source} (accessed ${point.accessedAt}).`
    );
  }
  lines.push("");
  lines.push("### Provisional 2027/28 access list");
  lines.push("");
  lines.push(
    "The game resolves each path with a single draw, regardless of the number of two-legged ties. The table is a measure of that simplification, not a proposal to model rounds."
  );
  lines.push("");
  lines.push(accessTable());

  lines.push("");
  lines.push("## 6. The `knockout` stage: what still cannot be calibrated");
  lines.push("");
  lines.push(
    renderTable(
      [
        "cup",
        "real league-phase prize (mln €)",
        "game: league phase",
        "game: knockout",
        "game: knockout / league phase",
        "real knockout prize",
      ],
      CUPS.map((cup) => [
        cup,
        fixed(REAL_LEAGUE_PHASE_PRIZE[cup]),
        fixed(EUROPEAN_PRIZE_MONEY[cup].league),
        fixed(EUROPEAN_PRIZE_MONEY[cup].knockout),
        fixed(EUROPEAN_PRIZE_MONEY[cup].knockout / EUROPEAN_PRIZE_MONEY[cup].league),
        "**no pinned amount**",
      ]),
      "markdown"
    )
  );
  lines.push("");
  lines.push(
    "The last column is empty throughout the repository. As long as it stays so, there is nothing to confront the `knockout / league phase` ratio with, and `pKnockoutBase` / `pKnockoutSlope` remain outside calibration (chapter 5 of the audit)."
  );

  lines.push("");
  lines.push("## What this run does not establish");
  lines.push("");
  lines.push(
    "- It does not say whether the LK constants should be changed. Chapter 3 states **at what strength** the curve has to be read, but the curve itself remains a model: settling `pQualifyBase` needs an observed rate of advancing of a comparable squad on a comparable path, which does not exist."
  );
  lines.push(
    "- It does not identify `pQualifySlope`. Two projection points without a mapping onto the `strength` scale do not determine a slope: chapter 2 of the audit showed a 3.4× spread with shifts of 2 strength points."
  );
  lines.push(
    "- It does not measure the effect on a career. That is what `pnpm balance --dump-raw` and `pnpm balance:compare` do, following the list in chapter 10."
  );
  lines.push(
    "- It does not map strength onto real clubs. The distribution in chapter 3 is the distribution of an entrant **in this game**; translating it to Lech or GKS Katowice would require an axis that nobody has built, and inventing it was the mistake of the deleted docs/puchary.md."
  );
  lines.push(
    "- It does not cover campaigns from the epilogue. Seasons 6–8 inherit the club, but their campaigns have no season line in the trace, so the distribution describes the player's tenure, not the whole history of the club."
  );

  return lines.join("\n");
};

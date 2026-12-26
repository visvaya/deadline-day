import { readFileSync, writeFileSync } from "node:fs";

import { EUROPEAN_ADVANCE_ODDS } from "../../src/data/balance";
import { renderTable } from "../balance-report";
import { parseFlags } from "../cli-args";
import { UECL_ACCESSED_AT, UECL_CROSS_CHECKS, UECL_SOURCES } from "../data/uecl-sources";
import type { CohortRow } from "./dataset";
import {
  OBSERVABLE_COHORT_RANKS,
  RANK_BANDS,
  bandOf,
  isClosestObservable,
  clusterBootstrap,
  oneSeasonPerClub,
  parseCohortCsv,
  rateOf,
  repeatedClubs,
  type Rate,
} from "./report-core";

/**
 * Reads the pinned cohort and reports how often a club entering the
 * Conference League at the Main Path second qualifying round reached the main
 * phase - the real-world counterpart of the berth this game hands its player.
 *
 * Offline and read-only. It changes no constant, and it deliberately stops
 * short of a calibration: the model's axis is squad strength, and nothing here
 * maps a real club onto that axis. See the closing section.
 */

const HELP = `Usage:
  pnpm audit:uecl [--in <csv>] [--replications N] [--seed 0xHEX] [--md FILE]

Defaults:
  --in scripts/data/uecl-q2-cohort.csv
  --replications 20000   cluster bootstrap replications
  --seed 0x1ec10001

Offline: reads the pinned CSV only. Rebuild that with pnpm data:parse-uecl.`;

const fixed = (value: number, digits = 1): string => value.toFixed(digits);
const pct = (value: number, digits = 1): string => `${fixed(value * 100, digits)}%`;

const rateRow = (rate: Rate): string[] => [
  rate.label,
  String(rate.n),
  String(rate.advanced),
  pct(rate.share),
  `${pct(rate.wilsonLower)} – ${pct(rate.wilsonUpper)}`,
];

const RATE_HEADERS = ["group", "n", "advanced", "share", "Wilson interval"];

const rateTable = (groups: readonly { label: string; rows: CohortRow[] }[]): string =>
  renderTable(
    RATE_HEADERS,
    groups.flatMap((group) => {
      const rate = rateOf(group.label, group.rows);
      return rate ? [rateRow(rate)] : [[group.label, "0", "0", "–", "–"]];
    }),
    "markdown"
  );

const groupBy = <T extends string>(
  rows: readonly CohortRow[],
  keyOf: (_row: CohortRow) => T | null,
  order: readonly T[]
): { label: string; rows: CohortRow[] }[] =>
  order.map((value) => ({ label: value, rows: rows.filter((row) => keyOf(row) === value) }));

const main = (): void => {
  const argv = process.argv.slice(2);
  if (argv.includes("--help")) {
    console.log(HELP);
    return;
  }
  const flags = parseFlags(
    argv,
    ["--in", "--replications", "--seed", "--md", "--help"],
    ["--help"]
  );
  const input = flags.get("--in") ?? "scripts/data/uecl-q2-cohort.csv";
  const replications = Number(flags.get("--replications") ?? 20_000);
  const seed = Number(flags.get("--seed") ?? 0x1ec1_0001) >>> 0;
  const md = flags.get("--md") ?? null;

  const all = parseCohortCsv(readFileSync(input, "utf8"));
  const modern = all.filter((row) => row.format === "leaguePhase36");
  const legacy = all.filter((row) => row.format === "groupStage32");
  const seasons = [...new Set(all.map((row) => row.season))].sort();
  const modernSeasons = [...new Set(modern.map((row) => row.season))].sort();

  const headline = rateOf("2024/25–2026/27 (36 clubs)", modern)!;
  const legacyRate = rateOf("2021/22–2023/24 (32 clubs)", legacy)!;
  const pooled = rateOf("all six editions", all)!;

  const bySeasonBootstrap = clusterBootstrap(
    modern,
    "season",
    (row) => row.season,
    replications,
    seed
  );
  const byAssociationBootstrap = clusterBootstrap(
    modern,
    "association",
    (row) => row.association,
    replications,
    seed ^ 0x5eed
  );
  const unique = oneSeasonPerClub(modern);
  const uniqueRate = rateOf("one edition per club", unique)!;
  const repeats = repeatedClubs(modern);

  const lines: string[] = [];
  lines.push("# Observed rate of advancing from Conference League Q2");
  lines.push("");
  lines.push(
    `Event: a club enters the Conference League at the **Main Path second qualifying round** and reaches the main phase: three two-legged ties, the same number as for a Polish LK entrant in the cycle that the game reproduces. Data pinned in \`scripts/data/uecl-q2-cohort.csv\`, built by \`pnpm data:parse-uecl\` from local copies of the pages (accessed ${UECL_ACCESSED_AT}). This report downloads nothing and changes no constant.`
  );
  lines.push("");
  lines.push("## Main result");
  lines.push("");
  lines.push(
    `**${pct(headline.share)}** (${headline.advanced}/${headline.n}) in seasons ${modernSeasons.join(", ")}: the 36-club league-phase format, the same as in the game.`
  );
  lines.push("");
  lines.push(
    rateTable([
      { label: headline.label, rows: modern },
      { label: legacyRate.label, rows: legacy },
      { label: pooled.label, rows: all },
    ])
  );
  lines.push("");
  lines.push(
    "The older format (32 clubs in the group stage) has the same number of two-legged ties but fewer places on the far side of the sieve, so it is a **sensitivity analysis, not part of the main result**."
  );

  lines.push("");
  lines.push("## Narrowing the cohort: the structurally closest observable one");
  lines.push("");
  lines.push(
    `The broad cohort is **a benchmark, not a target**: it mixes the champion of Andorra with the third team of the Netherlands. The game reproduces **one** LK place, belonging to an association ranked around twelfth, and its club is seeded in this draw. Each step below is a separate claim of comparability, so each has its own \`n\`.

Only the **position on the access list** is matched: association rank, entry round, seeding. Hence the name "structurally closest observable cohort", not "cohort of the Polish type" or "closest to the game": the claim that these clubs resemble what the game sends to Europe would require a mapping onto the \`strength\` axis, which does not exist. It is the closest cohort that can be **observed**, not the closest that can be **compared**.`
  );
  lines.push("");
  const observable = modern.filter(isClosestObservable);
  lines.push(
    rateTable([
      { label: "all clubs entering at Q2 (broad benchmark)", rows: modern },
      {
        label: `association ranked ${OBSERVABLE_COHORT_RANKS.from}–${OBSERVABLE_COHORT_RANKS.to}`,
        rows: observable,
      },
      {
        label: `rank ${OBSERVABLE_COHORT_RANKS.from}–${OBSERVABLE_COHORT_RANKS.to} and seeded: the structurally closest observable cohort`,
        rows: observable.filter((row) => row.seeded === true),
      },
      {
        label: "Polish clubs (all six editions)",
        rows: all.filter((row) => row.association === "POL"),
      },
    ])
  );
  lines.push("");
  lines.push(
    "Seeding and the club coefficient are fixed **before** the round (seeding is even derived from the coefficient), so both are legitimate predictors of this event. They are not, however, the equivalent of squad strength in the game."
  );
  lines.push("");
  lines.push(
    "**Seeding almost decides this event.** In the 36-club format 30 of 93 seeded clubs advanced and **0 of 71 unseeded ones**; across all six editions an unseeded club advanced once in 147 attempts. An unseeded club entering at Q2 is the weakest of the direct entrants and has to win three two-legged ties, and an entrant from rank 10–15 usually is not one."
  );
  lines.push("");
  lines.push("Polish clubs in this round, all six editions:");
  lines.push("");
  lines.push(
    renderTable(
      ["season", "club", "domestic basis", "seeded", "main phase"],
      all
        .filter((row) => row.association === "POL")
        .map((row) => [
          row.season,
          row.club,
          row.domesticBasis ?? "–",
          row.seeded === null ? "–" : row.seeded ? "yes" : "no",
          row.reachedLeaguePhase ? "yes" : "no",
        ]),
      "markdown"
    )
  );
  lines.push("");
  lines.push(
    "Twelve observations are too few for an interval of their own, but they show the shape: the Polish place gets here both seeded and unseeded, and **no unseeded Polish club advanced**."
  );

  lines.push("");
  lines.push("## Uncertainty");
  lines.push("");
  lines.push(
    "The Wilson interval describes a share under the assumption of independent observations, which these data **do not meet**: clubs of one season share the same draw and the same field, associations return every year, and some clubs appear in several editions. That is why a bootstrap resampling **whole clusters** stands next to it."
  );
  lines.push("");
  lines.push(
    renderTable(
      ["method", "unit", "clusters", "replications", "centre", "95% interval"],
      [
        [
          "Wilson (descriptive)",
          "–",
          "–",
          "–",
          pct(headline.share),
          `${pct(headline.wilsonLower)} – ${pct(headline.wilsonUpper)}`,
        ],
        [
          "cluster bootstrap",
          bySeasonBootstrap.unit,
          String(bySeasonBootstrap.clusters),
          String(bySeasonBootstrap.replications),
          pct(bySeasonBootstrap.mean),
          `${pct(bySeasonBootstrap.lower)} – ${pct(bySeasonBootstrap.upper)}`,
        ],
        [
          "cluster bootstrap",
          byAssociationBootstrap.unit,
          String(byAssociationBootstrap.clusters),
          String(byAssociationBootstrap.replications),
          pct(byAssociationBootstrap.mean),
          `${pct(byAssociationBootstrap.lower)} – ${pct(byAssociationBootstrap.upper)}`,
        ],
      ],
      "markdown"
    )
  );
  lines.push("");
  lines.push(
    `The bootstrap by season has only ${bySeasonBootstrap.clusters} clusters, which is **its own limitation**, not a measure of precision: with three seasons the percentile interval reproduces a handful of possible means, not a smooth distribution. The bootstrap by association (${byAssociationBootstrap.clusters} clusters) is better grounded in this respect, but ignores dependence within a season.`
  );
  lines.push("");
  lines.push("### Robustness to repeated clubs");
  lines.push("");
  lines.push(
    `The same club enters by this path year after year, so the pooled share partly measures how often the same names return. Counting **each club once** (earliest edition): **${pct(uniqueRate.share)}** (${uniqueRate.advanced}/${uniqueRate.n}), Wilson ${pct(uniqueRate.wilsonLower)} – ${pct(uniqueRate.wilsonUpper)}.`
  );
  if (repeats.length > 0) {
    lines.push("");
    lines.push(
      `Clubs in more than one edition (${repeats.length}): ${repeats
        .slice(0, 12)
        .map((entry) => `${entry.club} ×${entry.seasons}`)
        .join(", ")}${repeats.length > 12 ? ", …" : ""}.`
    );
  }

  lines.push("");
  lines.push("## Breakdowns");
  lines.push("");
  lines.push("Season:");
  lines.push("");
  lines.push(rateTable(groupBy(all, (row) => row.season, seasons)));
  lines.push("");
  lines.push("Association rank (main result, 36 clubs):");
  lines.push("");
  lines.push(
    rateTable(
      groupBy(
        modern,
        (row) => bandOf(row.associationRank),
        RANK_BANDS.map((band) => band.label)
      )
    )
  );
  lines.push("");
  lines.push(
    "**The 10–15 band is the one that corresponds to the game**: Poland sits around twelfth place in this cycle. The other bands show the gradient; averaging over all of them would mix the champion of Andorra with the third team of the Netherlands."
  );
  lines.push("");
  lines.push("Seeding in the Q2 draw (main result):");
  lines.push("");
  lines.push(
    rateTable([
      { label: "seeded", rows: modern.filter((row) => row.seeded === true) },
      { label: "unseeded", rows: modern.filter((row) => row.seeded === false) },
      { label: "no data", rows: modern.filter((row) => row.seeded === null) },
    ])
  );
  lines.push("");
  lines.push("Domestic basis (main result, groups with n ≥ 5):");
  lines.push("");
  const bases = [...new Set(modern.map((row) => row.domesticBasis ?? "no data"))]
    .map((label) => ({
      label,
      rows: modern.filter((row) => (row.domesticBasis ?? "no data") === label),
    }))
    .filter((group) => group.rows.length >= 5)
    .sort((a, b) => b.rows.length - a.rows.length);
  lines.push(rateTable(bases));

  lines.push("");
  lines.push("## Comparison with the game model, with a caveat");
  lines.push("");
  lines.push(
    renderTable(
      ["quantity", "value"],
      [
        [
          "observed advances, broad benchmark (36 clubs)",
          `${pct(headline.share)} (n=${headline.n})`,
        ],
        [
          "observed advances, structurally closest observable cohort (rank 10–15, seeded)",
          (() => {
            const rate = rateOf(
              "observable cohort",
              modern.filter((row) => isClosestObservable(row) && row.seeded === true)
            );
            return rate ? `${pct(rate.share)} (n=${rate.n})` : "–";
          })(),
        ],
        [
          "observed advances, Polish clubs (six editions)",
          (() => {
            const rate = rateOf(
              "POL",
              all.filter((row) => row.association === "POL")
            );
            return rate ? `${pct(rate.share)} (n=${rate.n})` : "–";
          })(),
        ],
        ["`pQualifyBase` LK in the game (strength 62)", pct(EUROPEAN_ADVANCE_ODDS.LK.pQualifyBase)],
        [
          "game model at the measured median of an LK entrant (68.4)",
          pct(
            EUROPEAN_ADVANCE_ODDS.LK.pQualifyBase +
              EUROPEAN_ADVANCE_ODDS.LK.pQualifySlope * ((68.4 - 62) / 18)
          ),
        ],
      ],
      "markdown"
    )
  );
  lines.push("");
  lines.push(
    "**This is not yet a comparison of two numbers of the same quantity.** The path is comparable: three two-legged ties to the main phase, the same entry round. Strength is not: the model reads the probability from the `strength` axis of its own game, and the cohort has not been mapped onto that axis. The row of the structurally closest observable cohort, not the broad benchmark, is the proper reference point, but still as a **strong premise** that today's LK constants are too high, not as a calibration result. Even that row speaks of half of what the model promises."
  );

  lines.push("");
  lines.push("## Completeness of the sample");
  lines.push("");
  lines.push(
    "UEFA states the number of clubs entering Main Path Q2. Every difference between that number and the cohort is an exclusion with an explicit reason: the parser counts them and stops when the check does not agree."
  );
  lines.push("");
  lines.push(
    renderTable(
      ["season", "format", "cohort", "main-phase clubs", "source (revision)"],
      UECL_SOURCES.map((source) => {
        const rows = all.filter((row) => row.season === source.season);
        return [
          source.season,
          source.format === "leaguePhase36" ? "36 (league phase)" : "32 (group stage)",
          String(rows.length),
          String(source.mainPhaseClubs),
          `${source.qualifying.tier} / ${source.qualifying.revision}`,
        ];
      }),
      "markdown"
    )
  );
  lines.push("");
  lines.push(
    "Only those are excluded who entered this round **by dropping from another competition** (marker `UEL MP Q1` and related): they lost Europa League qualifying and landed here midway, so they do not have the Polish path. The champions path is a separate draw with a different pool of opponents and does not enter the cohort at all."
  );
  lines.push("");
  lines.push("Checks against numbers published by UEFA:");
  lines.push("");
  lines.push(
    renderTable(
      ["season", "what UEFA states", "value", "source"],
      UECL_CROSS_CHECKS.map((check) => [
        check.season,
        check.statement,
        String(check.value),
        check.url,
      ]),
      "markdown"
    )
  );

  lines.push("");
  lines.push("## What this measurement does not establish");
  lines.push("");
  lines.push(
    "- **It does not map club strength onto the game scale.** Without that the observed share must not be inserted directly as `pQualifyBase`: the model reads the curve at the strength of an entrant, not at the mean of the whole cohort."
  );
  lines.push(
    "- **It does not identify the slope.** One share is one point; `pQualifyBase` and `pQualifySlope` are two unknowns. The breakdown by association rank shows a gradient, but association rank is not squad strength."
  );
  lines.push(
    "- **It does not settle `pKnockout*`.** The knockout stage stays out of scope, because the repository has no pinned real prize for that stage."
  );
  lines.push(
    "- **It does not replace the access list.** Association ranks and domestic bases come from a secondary source, marked in the manifest; the UEFA checks cover the numbers of entrants and main-phase clubs, not every single row."
  );

  const report = lines.join("\n");
  console.log(report);
  if (md) {
    writeFileSync(md, `${report}\n`, "utf8");
    console.log(`\nMarkdown report written to ${md}`);
  }
};

main();

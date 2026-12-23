# Repeatable audit of the match engine and the table

## Goal

`pnpm audit:match-engine` measures a single league season. It does not replace `pnpm balance`, which measures a player's whole career, transfer policies, finances, verdict and legacy.

The audit is diagnostic: it does not change constants in `src/data/balance.ts` and does not regenerate the golden master. An optional matrix derives a counterfactual variant that scales the sides' lambdas to real data, but writes nothing into the engine and makes no implementation decision.

## Running it

A quick check while working:

```powershell
pnpm audit:match-engine --runs 1000
```

A full measurement after a large engine change:

```powershell
pnpm audit:match-engine --runs 20000 --batches 3 --seed 0x1ea6e001 --md docs/decisions/_match-engine-change-name.md
```

Optional experiment with match result models:

```powershell
pnpm audit:match-engine --runs 20000 --batches 3 --seed 0x1ea6e001 --outcome-experiments --md docs/decisions/_match-outcomes-change-name.md
```

The `--outcome-experiments` flag adds twenty counterfactual variants and lengthens a full run to about 4 minutes. Without the flag the standing audit stays lighter and does not compute this matrix.

The full list of flags is shown by:

```powershell
pnpm audit:match-engine --help
```

`--runs` is the number of full seasons in each reported cohort. It is not the number of matches, nor of five-season player games. One season is 306 matches.

## What the report measures

1. A static snapshot of the eighteen ratings from `TEAM_RATINGS` – the pure engine plus the current spread of the input data.
2. A separate cohort after one cycle of three promotions and relegations – the engine plus pyramid churn and the promotion/relegation multipliers.
3. Points of the champion and of the last team, quartiles, spread and SD of points in the table.
4. Spearman strength–place, top 4 accuracy, share of the lower half of ratings in the top 4 and deviation of points from expected value.
5. For each club of the static snapshot: average points, SD, title, top 4 and relegation with SE.
6. Goals, draws, home and away wins and the home advantage in points per match.
7. A title for a newly promoted club and relegation of the previous champion.
8. Movement of places between the table after 17 rounds and the final table.
9. Spread of results between three independently derived batches of seeds.

The snapshot and the league after rotation are never combined into one average.

Each batch has a separate `seed root`, derived deterministically from the base seed and the batch number. The report prints these roots, so stability is not a sham division of one continuous RNG stream.

## Real data

Five completed Ekstraklasa seasons are **pinned in the repo**, not downloaded – the audit is to be repeatable offline and reviewable, not dependent on whether a website is alive and whether it happens to be blocking traffic. They serve for the tables, movement of places and anomalies.

The match result distribution has a separate benchmark. Since 2026-08-26 it stands on **the raw results of ten seasons pinned in `scripts/data/ekstraklasa-results.csv`** – 2944 matches, one row per match – and all aggregates (sides' goals, home/draw/away results, the cells `0:0`, `1:0`, `0:1`, `1:1` and `2:2+` draws) are **computed** from them, not copied. Only two fingerprints in `tests/scripts/match-engine-audit-reference.test.ts` are entered by hand. The separation of benchmarks is deliberate: the current table needs the newest format, and the Poisson dependence test needs a larger sample of exact results.

**The calibration window is a separate decision from the range of the data.** `MATCH_OUTCOME_REFERENCE` narrows the ten seasons to **nine – all except the pandemic 2020/21, 2704 matches in total** – and `MATCH_BASE_GOALS` and `MATCH_HOME_ADVANTAGE` are fitted to them.

The window stood at eight seasons from 2026-08-26 until **2026-08-28**, when the product owner widened it. The narrow window was then deliberate caution: the parser fix was not to silently move the calibration target during the fix itself. The caution did its job – the aggregates came out identical (below) – so the only reason why 2015/16 stood outside the window ceased to exist. 2020/21 stays outside, because its reason is different and lives outside the model: matches without spectators, home advantage 0,275 pts/match against 0,463 in the neighbouring seasons, `z = -2,13`.

The natural objection to taking in 2015/16 is that it also stands out – it has the lowest home advantage among the non-pandemic seasons (0,334). It does not stand out: `z = -1,74`, and **2022/23, which never left the window, lies further from the mean (`z = -1,88`)**. Keeping it outside would be a rule applied to one season and not to its neighbour.

What each of the three windows would give is computed by `pnpm audit:outcome-windows`; every further change remains a decision of the product owner.

**Correction to an earlier version of this file.** It said here that the seasons 2015/16 and 2020/21 are skipped because the RSSSF lists do not complete the full set of the league. **That was untrue and is not removed quietly, because a deployed engine change stood on that statement** (the lambda fit, commit `a8debb4`). The lists were always complete; what was incomplete was the reading. A one-off parser required **two spaces** before the score, and `Podbeskidzie` has twelve characters and fills the name column exactly, leaving **one**. Podbeskidzie played in the Ekstraklasa only in these two of the ten seasons, so its home matches account for the lost rows to the last one – and they broke exactly these two seasons and no others. An external source was blamed for a gap produced by one club name. The defence against a repeat is a check that did not exist then: **every season is now checked against the table from its own page** – appearances and goals scored and conceded of each club. A league goal total alone does not defend itself and at the time looked credible, which is why nobody noticed anything.

The correction did not invalidate the calibration: the aggregates of the eight-season window after the parser fix were **identical** to those the lambdas had been fitted to (2408 matches, 6425 goals, 3622 home goals, 2803 away goals), so the defect touched only the two skipped seasons. The fingerprint in the tests then passed without a change of values – and that is exactly why two days later the window could be widened as a **decision**, not as a fix.

The result cell test is an aggregate diagnostic, not a full test of conditional independence. It uses one pair of average lambdas per season and does not control the different strengths of team pairs; a mixture of heterogeneous Poissons may by itself change the number of draws. A proper Dixon–Coles estimate needs raw results with club names and a fitted attack/defence/home model. The report may therefore state that there is no positive signal in the aggregates, but it cannot prove `ρ=0` from them.

**That estimate was carried out on 2026-09-02 and the question is closed as unresolved** (`pnpm audit:rho`, offline, only from the pinned CSV, with no changes in `src/`). Verdict B of the registered study protocol, based on two conditions at once: `p = 0,01005` against the previously registered threshold `p < 0,01`, **and** a material lower end of the conservative envelope. The estimate is `ρ̂ = −0,0644`, the envelope `[−0,1380; −0,0004]`.

Draw shares implied by the fit, computed over the real fixture list, so without Monte Carlo noise:

| model | window | share of draws |
| --- | --- | ---: |
| real data | ten seasons, 2944 matches | 26,83% |
| fit without τ (`ρ = 0`) | ten seasons | 24,76% |
| fit with τ (`ρ = ρ̂`) | ten seasons | 26,23% |
| real data | nine seasons, 2704 matches | 26,78% |
| **engine today** | – | **25,38%** |

**The two "real data" rows are not a divergence – only the window separates them.** The ρ estimation uses all ten seasons, because it wants the most data; the engine is compared with nine, because its lambdas are fitted to nine, and 2020/21 dropped out of the window for a reason outside the model (matches with empty stands). The same arithmetic on both subsets: 790/2944 against 724/2704.

**Consequence for the engine: the shortfall of draws by 1,4 p.p. is from now on a known and consciously accepted property, not an open defect.** We know its partial cause – club heterogeneity does not explain the whole excess of draws in the data – and we know the price of the fix: adopting `ρ̂` would close the gap from 1,40 to 0,16 p.p., passing all cost gates with room to spare. We do not pay it, because the evidence for the existence of the dependence stopped five hundred-thousandths short of the threshold.

**Reopening the topic requires data, not an argument.** Closing the question at 90% power needs about **24 seasons** instead of today's ten, i.e. about fourteen further back beyond the pinned window. A new run on the same ten seasons will reproduce the same number – the tools (`pnpm audit:rho`, `audit:rho-power`, `audit:rho-points`) stay in the repo precisely so that this can be resumed when the CSV grows. The full record: `_rho-2026-09-01.md` (measurement), `rho-estimator-method.md` (method and budget); the estimator's power is reproduced by `pnpm audit:rho-power`. <!-- gitleaks:allow: a file name, not a secret -->

For each season **two full tables are pinned – after round 17 and the final one** – and in each of them, for every club: **points, goals scored, goals conceded**. The order of clubs in the array **does not matter**: `orderOf()` computes it with the same `sortStandings` function with which the game sorts its own table.

**This is not an ornament, it is the point.** The real league breaks ties on points by **head-to-head matches**, which this game knows nothing about – it sorts by goal difference, then goals scored, then name. The two rules sometimes contradict each other and both are correct, each for its own competition:

- **2021/22, 6th place.** Wisła Płock is sixth in the real table thanks to head-to-head matches; with equal 48 points, goal difference gives sixth place to Radomiak (+2 against −3). The audit counts it with Radomiak, because that is how the engine counts.
- **2022/23, after round 17.** Lech and Widzew have identical points (29), goal difference (+5) **and goals scored** (22). Only a comparison of names – the last part of `sortStandings` – decides their order.

As long as only the order of names was pinned, **nobody could tell a deliberate divergence from a transcription error** – and such an error would move the reference point against which the engine is tuned. Now the numbers are compared with the source row by row, and the order follows from them.

The tests in `tests/scripts/match-engine-audit-reference.test.ts` additionally check that each table closes on itself: goals scored in the league equal goals conceded, a full set of eighteen clubs in both readings, the same set of names after round 17 and at the end, and the sum of goals in the final table consistent with the number of goals pinned separately, from another source. For the result benchmark they check 2704 matches, 7203 goals, the sum of the three outcomes, the right size of the fixture list in both formats and all pinned low-score cells. The fixture list is keyed by **season**, not by its position in the window: the league grew from sixteen clubs to eighteen in 2021/22, and an index-based assertion silently re-targeted itself with every move of the window – that is, exactly when it was supposed to guard.

In addition the **fixed point of the fit** is pinned: the constants in `balance.ts` are the window's own goal averages, so refitting to it must return them unchanged. A divergence between the constant and the window – in either direction – lights up there immediately.

## Separating ratings from randomness

The report computes three paired variants on the same random streams:

- `k=0`: all ratings are equal to 1,00;
- `k=1`: the current snapshot;
- `k=1,5`: the deviations of ratings from 1,00 are widened by `x → x^1,5`.

Each side of each match gets its own seed shared by the variants. Sampling uses the production `expectedGoals` and `poisson`, so there is no second copy of the lambda or of the goal distribution.

The audit also gives the spread of analytical expected points without drawing matches. This separates the signal of the ratings from the extremes produced by 34 random rounds. For each variant it also reports the price in predictability: the chance of the club ranked no. 1 winning the title, top 4 accuracy and the share of the lower half of ratings in the top 4. `k` must not be chosen on the table spread alone.

**The raw champion–last spread is the weakest of the quantities measured here and should not be tuned to.** Not because it is untrue – it is true – only because for the most part it says nothing about the ratings. With eighteen clubs of identical ratings the report measures a spread of **28,58 pts**; the current snapshot gives 34,94, so the whole differentiation of ratings adds **6,36 pts**. The rest is the unavoidable variability of extremes: the champion is the maximum of eighteen results, the last one the minimum, and the expected range of eighteen trials with a deviation of ~7,5 pts per club is about 3,6 deviations – more or less what comes out of the measurement. About the strength of the rating signal speak, in order of usefulness: **the spread of expected points** (without drawing matches), **the paired increase over the `k=0` variant**, **the Spearman correlation strength–place**, **the probability of the title broken down by club** and **the SD of points of the same club** between seasons.

**The `k=1,5` variant hits the spread but does not buy "table realism".** It buys agreement with one five-season metric whose own standard error is 4,34 pts – with five observations the divergence of the game from reality is about 1,4 SE, so the signal exists, but is weak. It pays for this with almost **20 p.p. of the chance of the club ranked no. 1 winning the title** (39,65% → 59,64%, paired +19,98 ± 0,30) and 10,54 p.p. of top 4 accuracy. Without a historical benchmark of **pre-season** club strengths it is not known whether 39,7%, 50% or 59,6% is more realistic. This means that the choice between them is a **product decision about how it feels to lead a weaker club**, not a calibration to data.

The report also contains a paired sensitivity measurement for `MATCH_BASE_GOALS -10%`, `MATCH_HOME_ADVANTAGE +10%` and both changes at once. These variants use the production functions, write no new constants and serve only to show the side effects of potential levers.

The counterfactual tables show both absolute means with SE and the difference from the baseline variant computed season by season on the same seeds. To assess the effect of a change, the paired difference and its SE are used; the separate means serve for comparison with reality.

## Match result distribution experiment

The optional matrix separates three questions:

- Dixon–Coles moves probability only between `0:0`, `0:1`, `1:0` and `1:1`, keeping the marginal Poisson distributions;
- a shared Poisson component adds to both clubs the same random component with mean `κ`, after first subtracting `κ` from both independent lambdas – so it keeps the marginal means and variances, but introduces a positive covariance;
- the split of home advantage records part of it as a boost to the home attack and the rest as a weakening of the away attack. A share of `100%` is exactly the current formula.
- the variant `λ stron do okna kalibracji` (sides' λ to the calibration window) measures the production `expectedGoals` means over the full fixture list and scales the two existing levers so as to hit the historical home and away goals. Thanks to this, after a change of the formula it does not stay with old, hand-entered coefficients.

Each variant reports goals, draws, home/away wins, points advantage, spread, Spearman strength–place, title of the club ranked no. 1, top 4 and entry of the lower half of ratings into the top 4. All differences are paired by season.

The mechanical label `przechodzi` (passes) requires not only the sign and `2 SE` of the simulation. The increase in draws and in home advantage must also exceed one quarter of the SE of the eight-season reference point. At `n=20 000` even a microscopic effect can be highly statistically significant; this threshold separates the precision of the simulator from materiality with respect to reality.

There is a limit of identifiability: in the current lambda, widening the ratings `x → x^k` is algebraically equivalent to raising the ratio of ratings to the power `k`. The measurement indicates the needed effective sensitivity, but without an independent calibration of the rating scale it does not decide whether the change should go to the source of ratings or to the lambda.

## Three tools, three different questions

They do not replace one another and none answers the question of the others:

- **`pnpm audit:match-engine`** measures a **league season** – 306 matches of a neutral league, with no player. It answers "what results, table and home advantage look like".
- **`pnpm balance`** measures a **player's career** – five seasons, card decisions, legacy. It answers "how this game plays".
- **`pnpm balance:compare`** measures the **difference between two `pnpm balance` runs**, paired by seed. It measures nothing by itself – it needs two `--dump-raw` dumps with the same set of seeds. It answers only "by how much the career moved between these two states of the code", and only because both runs went with the same seeds.

Two commands stand alongside, not in this row, because **they measure nothing simulated**: they prepare and describe the real data against which `audit:match-engine` is measured.

- **`pnpm data:parse-results`** turns local RSSSF pages into the pinned `scripts/data/ekstraklasa-results.csv`. It downloads nothing and checks every season against its own table before writing anything.
- **`pnpm audit:outcome-windows`** compares calibration windows – eight, ten, nine without 2020/21 – and gives the constants that each of them implies. It changes nothing.

A change that touches points or places requires **both** measurements: the audit for the league season and `balance` for the career, and then `balance:compare` to read the difference.

## How to compare an engine change

- Before and after the change use exactly the same `--runs`, `--batches` and `--seed`.
- Read means and SE; do not use the median as the main tuning measure.
- If a result is close to a decision threshold, repeat the full audit with a different base seed. A structural problem will stay in the same metric; noise will move between clubs and batches.
- Do not compare the static snapshot with the post-promotion cohort as "before/after". These are different questions.
- After every change that affects points or places also run `pnpm balance`. Places feed revenue, relegation risk, verdict and legacy, so they may require recalibrating the handicaps and thresholds.

## Verified dependencies

Before the command was added, the following were checked by tests and independent calculations:

- 18 clubs give 34 rounds and 306 matches, 17 home and 17 away for each;
- the sum of goals scored equals goals conceded, and points lie between the bound of all draws and all decided matches;
- Poisson has mean and variance equal to lambda in a large sample;
- the lambdas for equal clubs are exactly 1,4890 and 1,1523 (values from before the fit of 2026-08-26: 1,5525 and 1,35);
- the analytical expectation of an equal club is 46,6284 pts per season, computed by an independent enumeration of Poisson 0..60 on both sides (before the fit: 46,8141);
- the tail cut off by the existing `expected-points.ts` above 10 goals has, at the largest current lambda, a mass of 0,00286%, so it does not materially affect the report;
- the snapshot parser requires a complete row and loudly rejects a change in the structure of the source;
- promoted clubs are drawn without replacement before the relegated ones are added, and the ratings keep the attack–defence asymmetry.

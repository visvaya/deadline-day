# Audit of the European cups model – 2026-09-02

Method and evidence behind the constants in `EUROPEAN_ADVANCE_ODDS`; this file answers the question of **how we know**.

A read-only audit: no balance constant was changed while carrying it out. The analytical tables were originally computed in a script outside the repository, on constants copied from `src/data/balance.ts`.

**Chapter 9 is implemented (2026-09-02).** The `pnpm audit:european-cups` tool exists, all of its internal thresholds are green, and the baseline run reproduced every number from chapters 3, 4 and 6 of this document. From that moment the tables below are a reproducible artefact, not a dump from a tool outside the repository. The results of the run and the first measured anchor of the strength axis: chapter 11.

**State of the constants after the audit was closed:** throughout chapters 9–12 `EUROPEAN_ADVANCE_ODDS` remained untouched, and all the measurements below were made on the values from before the change. **On 2026-09-02, after those measurements, the product owner lowered `LK.pQualifyBase` from 0,70 to 0,31** (chapter 12). `pQualifySlope` and `pKnockout*` unchanged.

**Replaces the deleted docs/puchary.md**, which was an untracked terminal dump with broken tables and a faulty method – reasons in chapter 2.

---

## Verdict: NO DATA TO CHANGE THE CONSTANTS

The current `pQualify` range for the LK (Conference League) (`0,70–0,95`) looks high against the two available external projections (`0,189` and `0,457`). This is a premise for an audit, but not enough evidence to change the balance.

The comparison is not independent of assumptions:

- the values `0,189` and `0,457` are projections, not observed frequencies;
- they concern specific clubs and paths that have not been mapped onto the game's `strength` scale;
- two points from one cycle determine neither the ends of the population nor the slope of the model;
- the game's aggregate does not reproduce the number of rounds separately for each place.

For now the correct decision reads: **do not change the constants on the basis of this document**. First the sources and event definitions must be pinned, a reproducible audit built, a reference chance for an average Ekstraklasa squad established and – for calibrating the slope – the mapping of real club strength onto `strength` defined. Chapter 4 shows only a sensitivity analysis of two hypothetical variants.

A separate finding is settled: the pool of places for the 2026/27 game season, allocated to the UEFA 2027/28 competitions, is **`2 × LM`, `2 × LE`, `1 × LK`** (LM Champions League, LE Europa League). The probability audit does not challenge `BERTHS`.

---

## 1. Source verification – the 2027/28 access list

**Status: partly official, unpublished in a significant part.** The validity of every calibration target depends on this.

| finding | source | access date | what it proves |
| --- | --- | --- | --- |
| Ekstraklasa 2026/27: places 1–2 → LM, 3rd → LE, 4th → LK; Polish Cup winner → LE | [official Ekstraklasa 2026/27 table](https://ekstraklasa.org/tabela/2026-2027/) | 2026-09-02 | the target pool `2 LM / 2 LE / 1 LK` for a game describing the 2026/27 season |
| Poland **12th** place, coefficient **46,750** (seasons 2021/22–2025/26) | [2027–28 UEFA Champions League, Wikipedia](https://en.wikipedia.org/wiki/2027%E2%80%9328_UEFA_Champions_League) | 2026-09-02 | the ranking position that governs the 2027/28 pool of places |
| Champion → LM **play-off round** (champions path); runner-up → **second qualifying round** (league path) | as above | 2026-09-02 | entry rounds for the two LM places; the page itself calls the list provisional |
| Cup winner from associations **8–12** → LE **play-off round** | [2027–28 UEFA Europa League, Wikipedia](https://en.wikipedia.org/wiki/2027%E2%80%9328_UEFA_Europa_League) | 2026-09-02 | entry round of the cup place |
| **4th place** from associations 7–15 → LK **second qualifying round** | [2027–28 UEFA Conference League, Wikipedia](https://en.wikipedia.org/wiki/2027%E2%80%9328_UEFA_Conference_League) | 2026-09-02 | entry round of the only LK place |
| Access list **2026/27**: Poland 15th, split **2 LM / 1 LE / 2 LK** | [euroranking.net/en/access-list](https://euroranking.net/en/access-list/) | 2026-09-02 | the cycle that the dump of the external qualification simulation comes from |
| 2026/27 participants: Lech, Górnik, Jagiellonia, Raków, GKS Katowice | search + dump of the external simulation | 2026-09-02 | identity of the five clubs from the dump |
| Annex A for 2027/28 **is not published** – the UEFA portal only has [2026/27](https://documents.uefa.com/r/Regulations-of-the-UEFA-Champions-League-2026/27/Annex-A-Access-List-for-the-2026/27-UEFA-Club-Competitions-Online) | documents.uefa.com | 2026-09-02 | no primary source for the target cycle |
| `kassiesa.net/uefa/qual2027.html` | – | 2026-09-02 | **HTTP 403**, unavailable |

**What could not be confirmed:** the entry round for **3rd place** in the LE. Associations 1–12 are known to have two places in the LE, so a second LE place for Poland at 12th position is consistent with `BERTHS`. The round itself remains undetermined.

### Consequence: the paths differ in the number of rounds, radically

| place | 2026/27 (picture) | 2027/28 (game) | rounds to the league phase |
| --- | --- | --- | ---: |
| champion | LM Q2 | **LM play-off** | 3 → **1** |
| runner-up | LM Q2 | LM Q2 | 3 |
| cup winner | LE Q3 | **LE play-off** | 2 → **1** |
| 3rd place | LK Q2 | LE (round unknown) | 3 → ≤2 |
| 4th place | LK Q2 | **LK Q2** | 3 → **3** |

**This is the only row that carries over between cycles without change: fourth place, LK, second qualifying round.** All the other entries changed round, and the champion went from a three-round sieve to a single two-legged tie with a safety net – the loser of the 2027/28 LM play-off drops straight into the **LE league phase**, not into its qualifying.

The cascade in the game (`LM → LE → LK`, each time from the aggregated `qualifying` stage) is an abstraction closer to the 2026/27 paths than to the 2027/28 ones, but it does not faithfully model the rounds of any cycle. I do not propose changing it – distinguishing the champion from the runner-up would require separate place types and would break the principle of one aggregated resolution. It must be described as a deliberate simplification, not as a reproduction of a specific access list.

---

## 2. Assessment of the deleted docs/puchary.md – do not use as a calibration source

The document is a **terminal dump not tracked by git**, with no method, seed, script or date. It has visibly broken tables: the `Górnik` row in the second table lost two columns, and `Katowice` has `0,83` in the `×` column that belongs to LS. Sentences are cut off halfway („liczba w balance-match-engine.md:91 yżona”, „gra ma trzy etapy… s R16. To świadomy kształt modelu, nieusterka” – broken Polish fragments that start "the number in balance-match-engine.md:91" and "the game has three stages"). This state alone disqualifies it as a calibration artefact – what cannot be read cannot be reproduced.

Three substantive errors, each independently sufficient to reject the parameters derived from it. The projections it contains may be kept only as a weak signal that the current model is worth examining; they create no acceptance threshold.

### (a) Incomparable pool of places

The rows `Raków | LK` and `Katowice | LK` are the 3rd and 4th places of an association with **two** places in the LK. The game has **one**, for 4th place. Fitting two parameters to a club that would play in the LE in the target cycle is fitting to a different population.

### (b) The strength axis is invented

The `siła` (strength) column – Lech 73,8, Górnik 66,1, Jagiellonia 68,3, Raków 68,3, Katowice 62,8 – holds **medians and maxima of the game's difficulty levels**, assigned to real clubs without any justification. The whole fit rests on this assignment. How much it weighs:

| Raków strength | Katowice strength | `pQualifyBase` | `pQualifySlope` | `pQualify` at 80 |
| ---: | ---: | ---: | ---: | ---: |
| 68,3 | 62,8 | 0,151 | **0,875** | **1,026** |
| 70 | 62 | 0,189 | 0,602 | 0,791 |
| 70 | 64 | 0,100 | 0,802 | 0,902 |
| 68 | 64 | 0,056 | **1,203** | **1,259** |
| 66 | 62,5 | 0,151 | **1,375** | **1,526** |
| 74 | 62 | 0,189 | **0,401** | 0,591 |

The slope varies **from 0,40 to 1,38 – 3,4×** – with shifts of 2 strength points that nothing forbids. The parameter is **unidentifiable** from this data. Two points, two unknowns, zero degrees of freedom: this is not a fit, it is solving a system of equations with arbitrarily chosen coefficients.

### (c) The `× R16` column compares different events

Expanded in chapter 5.

### Robustness defect found along the way

`advanceProbabilities` (`src/logic/european-cups.ts`) clamps only `edge`, not the result. Three of the six fits above give `pQualify > 1`, which passes silently – `r < pQualify` becomes always true. Unreachable today (max `0,70 + 0,25 = 0,95`), but any fit with a slope above `1 − base` breaks through this without warning. Variant A (`0,15 + 0,80 = 0,95`) fits by a hair.

---

## 3. Reproduction of the current model

Direct `pQualify`:

| strength | LM | LE | LK |
| ---: | ---: | ---: | ---: |
| 62 | 25,0% | 55,0% | 70,0% |
| 65 | 32,5% | 60,8% | 74,2% |
| 68 | 40,0% | 66,7% | 78,3% |
| 70 | 45,0% | 70,6% | 81,1% |
| 74 | 55,0% | 78,3% | 86,7% |
| 77 | 62,5% | 84,2% | 90,8% |
| 80 | 70,0% | 90,0% | 95,0% |

After the cascade – any league phase, knockout phase, expected campaign revenue, expected number of draws:

| start | strength | league phase | knockout | revenue | draws |
| --- | ---: | ---: | ---: | ---: | ---: |
| LM | 62 | 89,9% | 22,3% | 2,82 | 2,087 |
| LM | 65 | 93,2% | 27,9% | 3,02 | 1,939 |
| LM | 68 | 95,7% | 33,6% | 3,22 | 1,800 |
| LM | 70 | 96,9% | 37,3% | 3,36 | 1,712 |
| LM | 74 | 98,7% | 44,5% | 3,65 | 1,547 |
| LM | 77 | 99,5% | 49,7% | 3,88 | 1,434 |
| LM | 80 | 99,8% | 54,7% | 4,12 | 1,330 |
| LE | 62 | 86,5% | 24,8% | 1,15 | 1,450 |
| LE | 65 | 89,9% | 31,4% | 1,18 | 1,392 |
| LE | 68 | 92,8% | 38,2% | 1,22 | 1,333 |
| LE | 70 | 94,4% | 42,8% | 1,24 | 1,294 |
| LE | 74 | 97,1% | 52,1% | 1,28 | 1,217 |
| LE | 77 | 98,5% | 58,9% | 1,31 | 1,158 |
| LE | 80 | 99,5% | 65,6% | 1,34 | 1,100 |
| LK | 62 | 70,0% | 24,5% | 0,68 | **1,000** |
| LK | 65 | 74,2% | 30,9% | 0,72 | **1,000** |
| LK | 68 | 78,3% | 37,9% | 0,76 | **1,000** |
| LK | 70 | 81,1% | 42,8% | 0,80 | **1,000** |
| LK | 74 | 86,7% | 53,4% | 0,86 | **1,000** |
| LK | 77 | 90,8% | 62,1% | 0,91 | **1,000** |
| LK | 80 | 95,0% | 71,2% | 0,96 | **1,000** |

---

## 4. Exploratory variants

The two variants serve only to show the sensitivity of the model. Variant A comes from the deleted docs/puchary.md; variant B isolates the change of one parameter. Neither is an implementation recommendation.

`pQualify` for the LK against the two external projections:

| strength | today | A: 0,15/0,80 | B: 0,20/0,25 | external projections |
| ---: | ---: | ---: | ---: | --- |
| 62 | 70,0% | 15,0% | 20,0% | 18,9% (Katowice) |
| 65 | 74,2% | 28,3% | 24,2% | |
| 68 | 78,3% | 41,7% | 28,3% | |
| 70 | 81,1% | 50,6% | 31,1% | |
| 74 | 86,7% | 68,3% | 36,7% | |
| 77 | 90,8% | 81,7% | 40,8% | |
| 80 | 95,0% | 95,0% | 45,0% | 45,7% (Raków) |

**Variant A does not change the upper end.** `0,15 + 0,80 = 0,95` – exactly as much as today at strength 80. It lowers the bottom at the cost of a slope of 0,80, three times larger than in the other competitions (`0,25–0,45`). The available data does not justify such a curve.

**Variant B changes one parameter.** `pQualifyBase 0,70 → 0,20`, and it leaves the slope at `0,25`. The model's range (`0,20–0,45`) coincides with the two available projections, but this is a descriptive fit, not a validation.

Interpretation of the parameters:

- **`pQualifyBase = 0,20`** assumes that the 18,9% projection for Katowice represents an average Ekstraklasa squad. The axis itself has an anchor: the comment at `advanceProbabilities` defines `edge = 0` as an average squad at `strength = 62`. What is missing is the value on the other side – a credible probability that an average squad advances on a comparable path. A projection for one club does not fill that gap without showing that the club is representative.
- **`pQualifySlope = 0,25`** keeps today's slope and limits the scope of the experiment, but that does not make it a confirmed value. The slope remains unidentifiable from the available data.
- **`pKnockoutBase` / `pKnockoutSlope`** remain outside the scope of both variants. The reason is in chapter 5: it is not known which real event they should be compared with.

### The LM–LK probability relation

Variant B also changes the relation between the competitions. On the whole grid it gives the same squad a lower `pQualify` in the LK than in the LM:

| strength | LM today | LK today | LK variant B |
| ---: | ---: | ---: | ---: |
| 62 | 25,0% | 70,0% | 20,0% |
| 80 | 70,0% | 95,0% | 45,0% |

Variant A reverses this relation only at strength 62 and 65; from strength 68 it again gives a higher `pQualify` in the LK than in the LM.

A lower `pQualify` in the LK than in the LM is not automatically an error. According to the provisional access list, the champion of Poland in the 2027/28 cycle has a shorter LM route and a safety net, while the LK place starts three rounds earlier. The game, however, assigns the LM to both the champion and the runner-up and does not distinguish their paths. Adopting variant B would therefore mean consciously accepting an aggregate in which LM qualifying is easier than LK qualifying for both LM places. This assumption must be shown in the audit and decided as a product matter; it must not be turned into a universal monotonicity threshold between the competitions.

### Mathematical effect of both variants on the LM and LE paths

Through the tail of the cascade, at strength 62, the league phase in variant B falls from 89,9% to 73,0% for a start in the LM and from 86,5% to 64,0% for a start in the LE. The table shows the scale of the coupling through the cascade; it is not a comparison with the real path of a specific club.

| start | strength | LS today | LS A | LS B | KO today | KO A | KO B |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| LM | 62 | 89,9% | 71,3% | 73,0% | 22,3% | 15,8% | 16,4% |
| LM | 68 | 95,7% | 88,3% | 85,7% | 33,6% | 30,0% | 28,7% |
| LM | 74 | 98,7% | 96,9% | 93,8% | 44,5% | 43,4% | 41,5% |
| LM | 80 | 99,8% | 99,8% | 98,3% | 54,7% | 54,7% | 53,6% |
| LE | 62 | 86,5% | 61,8% | 64,0% | 24,8% | 16,1% | 16,9% |
| LE | 68 | 92,8% | 80,6% | 76,1% | 38,2% | 32,3% | 30,1% |
| LE | 74 | 97,1% | 93,1% | 86,3% | 52,1% | 49,6% | 45,4% |
| LE | 80 | 99,5% | 99,5% | 94,5% | 65,6% | 65,6% | 61,9% |

---

## 5. Semantics of the `knockout` stage – unresolved, and therefore do not calibrate

The game has three stages: `qualifying` / `league` / `knockout`. Since 2024/25 reality has a league phase (36 teams) → places 1–8 straight to the round of 16, places 9–24 play-off → round of 16 → quarter-final → semi-final → final.

"Reaching the knockout phase" can therefore mean **top 24** (entering the knockout phase including the play-off) or the **round of 16**. For Lech that is 62,5% against 36,5% – a difference of 26 percentage points, which is more than the whole alleged excess.

The only premise inside the repo is the ratio of prizes: `LM league 4,0 → knockout 5,6`, i.e. **1,4×**. The repo **does not pin any real amount for the knockout stage** – the dump of the external simulation gives only the prizes for the league phase (LM 18,6 / LE 4,31 / LK 3,17 mln €). Without that amount the 1,4× ratio cannot be confronted with anything.

The deleted docs/puchary.md chose R16 and printed the `×` column as if it were a measurement. It was a choice, not a derivation, and it was not marked as a choice in the document. **Until a real prize for the knockout stage is pinned and it is shown which event corresponds to it, the `pKnockout*` parameters must not be calibrated.**

---

## 6. Financial effect of variant B

Expected campaign prize (mln EUR per season), today → variant B:

| start | strength 62 | strength 68 | strength 74 | strength 80 |
| --- | --- | --- | --- | --- |
| LM | 2,82 → 2,73 | 3,22 → 3,16 | 3,65 → 3,62 | 4,12 → 4,11 |
| LE | 1,15 → 1,03 | 1,22 → 1,12 | 1,28 → 1,21 | 1,34 → 1,30 |
| **LK** | **0,68 → 0,41** | **0,76 → 0,47** | **0,86 → 0,54** | **0,96 → 0,62** |

The LM and LE paths lose 0,01–0,12 mln – that is only the tail of the cascade, because their own parameters are untouched. The whole effect sits on the LK: **−0,27 to −0,34 mln per season**, i.e. 35–40% of that path's prize.

**An expected effect, not an upper bound.** The value `0,34` mln is the largest difference in expected value on the grid shown. Over five LK seasons this gives `5 × 0,34 = 1,7` mln, i.e. **8,5 legacy points** through the `kasa × 5` (cash × 5) component. It is not a bound on the result of a single career.

With identical draws, the direct difference in prize for one LK leg can reach `0,8` mln (`knockout 1,1` instead of `qualifying 0,3`), i.e. up to `4,0` mln and **20 legacy points** over five LK seasons. This bounds only the direct prize difference. Changed cash affects offer prices and policy decisions, so the total career effect cannot be bounded by this simple calculation.

It should not be predicted that the effect on the distribution of titles will disappear in the noise. It must be measured against the criteria in point 6 of chapter 10, including checking how the share of `kasa × 5` in the legacy changes in both directions. The epilogue inherits the finances left after season 5, so the effect propagates to seasons 6–8.

---

## 7. RNG

`resolveEuropeanCampaign` ends the cascade at the LK, because `CASCADE.LK === null`. The number of draws taken therefore depends **only on whether the club was eliminated in LM and LE qualifying** – the result of the LK stage affects nothing, because the loop ends after it anyway. The `draws` column in chapter 3 confirms this: for an LK start it is always exactly **1,000**, regardless of strength.

**A change to the LK parameters only does not change the number of draws taken within the European campaign itself.** After it ends the RNG cursor stays at the same position.

This means:

- **Golden traces may change derived values** – the LK stage, `money`, `kasa`, squad value and legacy. The cup resolver itself does not move the cursor relative to the base version. Later state-dependent branches of the reducer still need to be checked directly.
- **`pnpm balance:compare` pairs results by difficulty, policy and seed, but does not prove that the RNG streams agree.** A common seed remains a pair even when the runs diverged inside the simulation. A smaller `n` means a missing row for a seed in one of the files, for example because of an exception, not a detected cursor divergence.
- **Policies may split the runs.** `offers.ts` drops a KUPNO (purchase) / PANIC card the club cannot pay for even after a discount and draws another offer, so different cash may change the card, the policy decision and later RNG consumption. The share of such runs needs separate telemetry or a ledger, which the current comparison report does not contain.

A change to `pQualifyBase` for the LM or LE could change the length of the cascade and the number of draws. So the first experiment, if the data justifies a change, should concern only the LK parameters. This does not decide that variant B has the right values.

---

## 8. Compliance with the project principles

| principle | assessment |
| --- | --- |
| **Visibility as one number** | Met without changes. A campaign is still one result line and one amount; the HUD forecast reads `europeanExpectedIncome`, which is the expected value of the same model. Changing the constant gives the player nothing more to track. |
| **Dilemma without an engine** | Met. No background system appears – the same three stages, the same one cascade. |
| **The epilogue inherits the club** | Met, and this is exactly the channel of effect: less cash after season 5 passes into seasons 6–8 as a worse inherited state, not as a correction. |
| **Section 8: ban on group stages, two-legged ties, the UEFA ranking** | Met. No simulation of rounds or a bracket is proposed. The entry rounds from chapter 1 serve only to assess whether a number in the table is credible – they do not enter the code. The national ranking remains a fact about the cycle recorded in `BERTHS`, not a mechanic. |

**Verdict: PASSES.** Changing a constant in an existing model adds no system or information for the player. The verdict concerns the kind of change, not the choice of value – that remains unresolved.

One tension worth raising with the product owner: `BERTHS` and the cascade are **hard-coded facts about a UEFA cycle**, and cycles change. This breaks no principle, but the model should be explicitly described as a stable abstraction inspired by a particular cycle, not a faithful simulation of it.

---

## 9. `pnpm audit:european-cups` – implemented 2026-09-02

A minimal, reproducible tool. **No network** – the access list enters as a pinned constant with a date and source, like `MATCH_OUTCOME_REFERENCE`.

**How it was implemented.** `scripts/european-cups-audit.ts` (CLI entry), `-cli.ts` (flags, separated so that a test can import them without running `main()`), `-core.ts` (analytical model, simulation, thresholds), `-careers.ts` (**measurement on full careers: who plays in Europe and with what strength**), `-report.ts` (markdown report) and `-reference.ts` (pinned external material). Constant variants live in `-core.ts`, so `--variant A|B` measures a candidate **without touching `src/data/balance.ts`**.

Three changes beyond the script itself. First: `advanceProbabilities` is now exported from `src/logic/european-cups.ts` – for measurement only, because the `[0, 1]` contract on the **result** cannot be seen through a drawn stage (`r < pQualify` with `pQualify > 1` is simply always true). Second: `tests/logic/european-cups.test.ts` got the three cases announced below.

The third is the only one that moved the golden master: **the season line in the trace now carries `sila=`** – the exact value of `squadStrength` that `playRound` computed for the spring round and passed to the table, the Polish Cup draw and `resolveSeasonalEuropeanOutcome`. Without it the audit has no way to see the strength of a cup participant other than through a proxy – and a proxy was exactly what invalidated the first version of chapter 11. The retrace touched 54 lines in 13 files and **every difference is an appended `sila=`**; no value changed, no draw moved.

The audit builds the model **twice**: analytically from the constants and empirically through draws. For the baseline variant it adds a third pass with the real `resolveEuropeanCampaign` on the same seeds and compares leg by leg – without this the local twin needed for the variants could silently drift away from the engine. The number of draws is **counted with a counter wrapped around the RNG stream**, not derived from the formula being examined.

**Inputs:** `--runs N` (campaigns per cell, default 20000), `--seed`, `--md <file>`, `--variant <name>` (comparing sets of constants without editing `balance.ts`), `--help`.

**Reported metrics**, for the grid `strength ∈ {62,65,68,70,74,77,80} × start ∈ {LM,LE,LK}`:

1. Direct `pQualify` and `pKnockout` – analytical and empirical; a divergence detects an implementation error.
2. The probability of reaching any league phase and the knockout phase after the cascade.
3. The distribution of campaign length (1/2/3 legs) and the **average number of draws taken** – this is the RNG contract.
4. Expected campaign revenue, broken down by legs.
5. A comparison with the pinned `EUROPEAN_REFERENCE` – distinguishing a historical result, a forecast and a model estimate, and with an exact definition of the measured event. For `pQualifyBase` a reference point of an average squad is needed; for `pQualifySlope` – a series of comparable points with an explicit mapping onto `strength`.
6. The `pQualify` relations between LM, LE and LK at the same strength – as a diagnostic of each variant's assumptions, without an automatic pass threshold.

**Acceptance thresholds:**

- `pQualify` and `pKnockout` in `[0, 1]` on the whole grid – catches the defect from chapter 2 (no clamping of the result).
- Monotonicity in strength for both quantities and for revenue.
- The number of draws for an LK start **equal to exactly 1** – pins the finding from chapter 7.
- Agreement of analytical and empirical values within the error that follows from `--runs`.

There is no threshold comparing `pQualify` between LM, LE and LK. Each aggregate covers a different road to the league phase, so the prestige of a competition does not automatically determine the order of these probabilities. The projections `0,189` and `0,457` are also not pass thresholds of the audit.

**Tests** – extend `tests/logic/european-cups.test.ts` with three cases that do not exist today:

- the result of `advanceProbabilities` in `[0,1]` for all three competitions at the ends of the grid;
- the number of draws unchanged when only the LK constants are swapped;
- agreement of `europeanExpectedIncome` with the empirical mean of `campaignMoney` at a large `n`.

---

## 10. Full verification list before a decision and implementation

1. **`pnpm audit:european-cups`** (the tool from chapter 9) – baseline run and variants, all internal correctness thresholds green; external data reported without an automatic verdict.
2. **`pnpm test`** – unit tests plus golden headless plus DOM parity.
3. **Golden diff analysis.** Only differences in derived values are expected, with an unchanged sequence of draws. **If the diff shows a change in the number of moves, the order of offers or the length of a career, the assumption from chapter 7 is broken and the change must be held, not re-recorded.** Only after every category is explained – `pnpm golden:retrace`.
4. **`pnpm balance --runs 1000 --dump-raw`** before and after, with the same set of seeds, then `pnpm balance:compare -- --before <before-file.csv> --after <after-file.csv> --md <report.md>`. The report must give the number of shared seeds. `n` smaller than `--runs` means a missing result in one of the files and needs investigating, but is not proof of RNG divergence.
5. **Direct RNG check** – a cursor test or a ledger of draws for the same seeds, at least up to the first decision that depends on the changed cash. Only this measurement can confirm where the runs stop being paired.
6. **Acceptance criteria**: the share of `kasa × 5` in the median legacy does not change by more than 5 p.p. in any cell; the distribution of titles without a systematic shift; the median of seasons played unchanged.
7. **`pnpm test:e2e`** – Chromium and WebKit, because the HUD forecast reads `europeanExpectedIncome` and its value is visible on screen.
8. **`pnpm verify`** – full gate, with `src/logic` coverage above the thresholds from `vite.config.ts`.
9. **Documents are updated only together with an accepted change**: the match engine calibration note carries the untrue "2,5–10×"; the design assumptions pin the prize table; the decision "the constants stay unchanged" from 2026-08-12 is recorded. Reverting that decision requires the results of an audit and a balance measurement, not just a sensitivity analysis.

---

## 11. Results of the baseline run – 2026-09-02

`pnpm audit:european-cups --md <report.md>`, default inputs: 20 000 campaigns per grid cell, 200 full careers per `difficulty × policy` cell, 200 starting squads per club, seed `0x4e057c01`, about 21 seconds of wall time. Full tables in the report; the conclusions here.

**All five internal thresholds green.** Range `[0, 1]`, monotonicity in strength, one draw for an LK start in 100% of runs (min = max = 1), agreement of analytics with empirics in 21 cells and parity with the engine leg by leg. The run reproduced to the digit the tables from chapters 3, 4 and 6 – including the drop in LK path revenue from `0,68` to `0,41` at strength 62 in variant B. **Those chapters therefore move from audit material to reproducible results.**

### Who really plays in Europe – measurement on full careers

**The first version of this chapter was wrong and has been withdrawn.** It equated the fourth strongest squad with the club finishing the league in fourth place, measured the season 1 starting squads and weighted the bench as for a club without cups. None of these three describes a participant: the table is played by the match engine with its own randomness, so strength rank is not the place; a squad at the moment of playing in Europe has up to five seasons of transfers and development behind it; and the game computes strength with the bench weight for the **cup actually played**.

The corrected measurement takes **3000 full, headless careers** (200 per `difficulty × policy` cell, three difficulties × five policies) and reads the **exact `sila` value** that the engine writes on the season line – the same one that `playRound` passes to `resolveSeasonalEuropeanOutcome`. No proxy. This yielded 4594 European campaigns.

| cup | campaigns | P25 | median strength | P75 | model `pQualify` at the median |
| --- | ---: | ---: | ---: | ---: | ---: |
| LM | 2054 | 68,1 | **69,9** | 71,9 | 44,6% |
| LE | 1829 | 66,5 | **68,5** | 70,2 | 67,6% |
| LK | 711 | 66,6 | **68,4** | 70,1 | **78,9%** |

The report breaks each of these distributions down by season, difficulty and player policy – the spread is real (LM: median 71,7 on easy against 68,0 on hard), so one number does not describe a participant in full.

**The `strength = 62` anchor is a construction point of the model, not a measured league average.** The median starting squad comes out at 64,2, and a club playing in the LK has a median of 68,4. The comments in `src/logic/european-cups.ts` and `src/data/balance.ts` were corrected – they had said earlier that 62 is "an average Ekstraklasa squad", which had never been checked and contradicts the measurement.

Consequence for the constants: **a club that really plays in the LK gets 78,9% today, not 70%.** Both external projections (18,9% and 45,7%) lie below the whole of today's LK range. This sharpens the question and **does not settle it** – the projections remain projections of two clubs from a cycle with two LK places, without a mapping onto the `strength` scale.

### Consistency check: observation versus model

The report gives the paired difference between the observed share of advances and the model at the measured strength of each campaign: **LM −1,9 ± 1,5, LE −0,9 ± 1,3, LK +1,5 ± 1,8 p.p.** Zero lies within each of them, so the `sila` from the season line is the same number that the draw used.

The standard error is **clustered by seed**, not by career. This is not a methodological detail: clustering by career gave −2,8 ± 1,2 p.p. for the LM, which reads like a real engine divergence but is an artefact – each seed returns in all fifteen cells and draws there the same club, the same formation and the same market. The column is not independent evidence about the constants: the same model played these careers.

### Supporting material: distribution of starting squads

The table of eighteen clubs with the median strength of the starting squad **stays in the report only as a picture of the spread of the field at the start** (59,3 Radomiak – 71,8 Lech, median 64,2). It does not assign cup places to clubs and is not an input to any conclusion about `pQualify`.

### The `knockout` stage – unchanged, still outside calibration

The report prints the real prizes for the league phase (LM 18,6 / LE 4,31 / LK 3,17 mln €) next to the game's (4,0 / 1,0 / 0,7) and an **empty column for the real prize of the knockout stage**. This column is empty in the whole repository, so there is nothing to confront the 1,4× ratio with and `pKnockoutBase` / `pKnockoutSlope` stay outside calibration – exactly as chapter 5 decided.

### What this run changes in the list from chapter 10

Point 1 is **done** for the baseline variant. Points 2–9 concern only a change of a constant; the measurement did not need them, because the audit changed nothing in the engine.

---

## 12. Observed frequency of advancing – external measurement, 2026-09-02

Chapter 11 closed half of the question about `pQualifyBase`: it is known **at what strength** to read the curve. This chapter adds the other half – the **observed frequency with which clubs advance on a comparable path**. At the time of measurement the constants were still untouched; the lowering of `LK.pQualifyBase` came after it, as a product decision.

### Event, cohort, strength indicator

- **Event:** a club enters the LK in the **second qualifying round of the main path** and reaches the main phase. Three two-legged ties – exactly as many as the Polish LK participant has in the cycle the game reproduces (chapter 1: this is the only access list row that carries over between cycles without change).
- **Cohort:** six editions, 2021/22–2026/27, **341 observations**. The main result is the three editions with a 36-club league phase (**165 observations**); the three older ones, with a 32-club group stage, are reported separately as a sensitivity analysis – the same number of two-legged ties, fewer places on the other side of the sieve.
- **Strength indicators independent of the result of the season examined:** seeding in the Q2 draw, association rank and **club coefficient**. All three are fixed **before** the round, and seeding is even derived from the coefficient, so the coefficient is a legitimate predictor and stratification variable – the dataset carries it (`clubCoefficient`) and it is behind the breakdown by seeding.

  What the coefficient must **not** be used for: substituting it for `edge`. It is not the equivalent of squad strength in the game – it measures a club's five-year record in European cups on its own scale, while `strength` is the average OVR of the starting eleven and the bench. The lack of a conversion between them is precisely the missing link in the verdict below.

### Result

| cohort | n | advance to the main phase |
| --- | ---: | ---: |
| broad benchmark, 36-club format | 165 | **18,2%** |
| association ranked 10–15 | 27 | 33,3% |
| rank 10–15 **and seeded** – the closest structurally observable cohort | 24 | **37,5%** |
| Polish clubs, six editions | 12 | 33,3% |
| older 32-club format (sensitivity) | 176 | 15,3% |

**Narrowing the cohort is the essence here, not an ornament.** The broad benchmark mixes the champion of Andorra with the third team of the Netherlands; the game has **one** LK place, for a club from an association ranked around twelfth, and that club is usually seeded. So the proper reference point is the "rank 10–15 and seeded" row, not 18,2%.

**I call it "the closest structurally observable cohort", not "a cohort of the Polish type" nor "the closest to the game"** – and this caution is substantive, not stylistic. Only the **position on the access list** is matched: association rank, entry round, seeding. The claim that these clubs *resemble* what the game sends to Europe would require a mapping onto the `strength` axis, which does not exist. This is the closest cohort that can be **observed**, not the closest that can be **compared**.

**Seeding almost decides this event:** in the 36-club format 30 of 93 seeded clubs advanced and **0 of 71 unseeded**, and over six editions an unseeded club advanced once in 147 attempts. This is the strongest single fact in this dataset and by itself says that a game model in which the same curve serves the whole range is a coarser simplification than we assumed.

### Uncertainty – with no claim of tuning precision

The Wilson interval (13,0–24,8% for the benchmark) describes the share **assuming independent observations, which this data does not satisfy**. So cluster bootstraps stand next to it: by association 11,0–25,9% (42 clusters), by season 16,7–20,0% – the latter has only **three** clusters, so it is a limitation of the method, not a measure of precision. Robustness to repeated clubs: counting each club once, 18,8% (24/128) against 18,2%.

**I do not claim tuning accuracy of the order of 5 p.p.** With `n = 24` in the closest structurally observable cohort, the Wilson interval is 21–57%; this is enough to tell 37% from 79%, and not enough to choose between 35% and 45%.

### Completeness of the sample – where the difference of 55 versus 53 came from

Preliminary research gave 53 participants against UEFA's 55 and **could not name the missing two** – so the parser now counts every exclusion with a name and reason, and the run stops when a check does not agree. The only ones excluded are those who entered this round by **dropping from Europa League qualifying** (`UEL MP Q1`); the champions path does not enter the cohort at all, because it has a different draw and a different pool of opponents. Checks: the number of main phase clubs must come out as 36 (or 32), the play-off winners plus the direct participants must add up to it, and for 2024/25 the number of Q2 main path clubs must be **86** – exactly as many as UEFA stated.

This check also turned up three real parsing errors: result cells link the article about penalty shootouts (this gave 89 instead of 86), the "†" next to Košice means a replacement of DAC after the draw, not a transfer from the LE, and the `seeded` column, read from the dataset as text instead of a boolean, silently reduced the breakdown by seeding from 165 rows to one.

### Sources

The access list and the association ranking are **not machine-readable** at UEFA (`documents.uefa.com` does not serve the annex, the ranking is rendered by script, `kassiesa.net` returns 403). The data therefore comes from Wikipedia, **marked in the manifest as a secondary source**, with a pinned revision number of each page and the access date, and it is validated against the numbers published by UEFA. `pnpm data:parse-uecl` **downloads nothing** – it reads local copies and, when a file is missing, prints the address with the revision number.

### Verdict of this stage

**The data is enough for a strong premise, not for calibration.** The path is comparable, the event defined, the sample countable and reconciled with UEFA. One link is missing: **mapping the strength of a real club onto the `strength` axis**. The model reads the probability at the participant's strength (68,4 – chapter 11), and the cohort has not been translated onto that axis; without this 37,5% must not be inserted as `pQualifyBase`, because it is the value of the curve at a different point.

What the measurement says nevertheless: the game promises an LK participant **78,9%**, while the closest real cohort achieves **37,5%** – roughly half. The direction is unambiguous, the size of the correction is not.

Separately: **the slope remains unidentifiable.** One share is one point for two unknowns. The breakdown by association rank shows a gradient (58,3% for ranks 1–9, 0% for 40–55), but association rank is not squad strength and must not be substituted for `edge`.

`pKnockout*` remains out of scope – there is still no pinned real prize for the knockout stage.

**The research work ends here, and a decision was made.** What followed was no longer the question "what number comes out of the data", only "how much realism do we give up for pace and finances" – and it became a product decision. On 2026-09-02 the product owner accepted the `lk40` variant: **LK `pQualifyBase` 0,70 → 0,31**, which gives 39,9% at the measured strength of a participant against the former 78,9%. `pQualifySlope` stays at 0,25 as an explicit design assumption, `pKnockout*` unchanged.

The verdict of this audit – "the data is enough for a strong premise, not for calibration" – **stands and has not been invalidated by this decision**: 0,31 is a product choice based on the premise, not a value derived from the data.

### By-product: a list of real clubs

`scripts/data/uecl-clubs.csv` – **202 clubs**, with association code, number of appearances and UEFA coefficient.

**This is not a "level of play", only a selection defined by the event from this chapter**: clubs that in six editions entered the LK directly in the second qualifying round of the main path. That is a position on the access list, not a class of club, so the cross-section is huge – coefficient from 1,3 (Spaeri) to 63,8 (Braga), median **6,5**, 44 associations, 118 clubs in only one edition.

As material for future transfer destinations (today's `ZAGRANICA` (abroad) is nine hand-picked names) the list is **raw material, not a finished set**, for three reasons:

- **The distribution is skewed downwards.** A typical entry is a club on the level of Sliema or Banga, not Ajax. Today's `ZAGRANICA` lies clearly higher, and Salzburg, Bologna, Rennes, Feyenoord and Udinese do not drop into LK Q2, so they are not here at all – a one-for-one swap would weaken the departure destinations.
- **It contains Polish clubs** (seven, with Raków and Legia), which must be filtered out of an "abroad" list.
- **The selection is conditioned on the result.** A club lands here because its league and place gave it exactly this round; Ajax appears for the season in which it did not succeed.

**The coefficient is not `strength`** – translating it to the game's scale is exactly the missing link from the verdict above. The list enters the repo as data, not as an input to a mechanic; selection by threshold and rejection of Poland is a design decision about where players go, not a conclusion from this measurement.

---

## What this audit did not establish

- Whether the LK constants should be changed – the available projections justify measurement, but do not settle the decision.
- A reference `pQualifyBase` ready to insert. Both halves of the question are already measured – the participant's strength (68,4, chapter 11) and the observed frequency of advancing on a comparable path (37,5% in the closest structurally observable cohort, chapter 12) – but **the link between them is missing**: a mapping of a real club's strength onto the `strength` axis. Without it 37,5% is the value of the curve at an unknown point.
- The right value of `pQualifySlope` for the LK – the slope remains unidentifiable without more comparable data and its mapping onto the `strength` scale.
- The semantics of the `knockout` stage – there is no pinned real prize for this stage.
- The entry round of 3rd place in the 2027/28 LE – the access list is unpublished.

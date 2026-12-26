# First-window budget and reinvestment – fit opening-budget-fit-2026-09-12

## DECISION REQUIRED

This report **activates nothing**. It measures the feasible variants of the first-window budget, of a one-off support floor from the owner or sponsor and of the reinvestment rate, and ends with five questions to the product owner. No constant in `src/` has been changed.

## Inputs

- base commit: `30a87c1737a96b9723095bb71eefa09b30d991f5`
- measurement date: 2026-09-12
- engine versions in the dumps: 2026-09-10.1
- careers: 18000 per run, seasons: 68502 per run

| file | sha256 |
| --- | --- |
| `control-seasons.csv` | `ce247333ce1813dbe561eb528809cbe3bb09c0f6dd209ec535a9bcbbb137510a` |
| `active-seasons.csv` | `b3c279a33894946f1d9806ea436870469c5295613461da68163c83a0dd1755b7` |
| `control-raw.csv` | `a9369343a0949eccb329cee8d7030b1de3d0a36b2f7a474b4c68c20bee2defd8` |
| `active-raw.csv` | `9e2188057b61df9c53a0c11aa5f4db529009c71cd5b534c61118abd7583cac6b` |
| `summary.json` | `105068124492f538f8b931baf879faceba63aef8cfb9b1d773e6136689787c90` |

### `passive always-pass estimate`

The cash under every reinvestment rate is rebuilt **post hoc** from the seasons that the engine actually played with the `alwaysPass` policy:

```text
candidateCashAfterN = candidateInitialBudget
                    + rate x sum(actualBalanceWithoutTransfersAndCups[1..n] + creditedCupIncome[1..n])
```

This is an **approximation by a passive policy**, not a simulation of the player's decisions. An active policy would buy and sell depending on the cash that the variant is changing, so its counterfactual squad cannot be read from the dump and is not faked here. Cup income **is** included since schema 4 of the season dump.

### Input drift

The median `actualBalanceWithoutTransfersAndCups` per club from the control run, against `metrics.ladderShares[].medianSeasonBalance` pinned in the activation summary of 2026-09-10. Largest difference: **0.00e+0**, tolerance `0.0001`. The dumps are not compared byte for byte, because they carry `engineVersion`, which was raised later without a change to this mechanic.

| club | measured | pinned | difference |
| --- | --- | --- | --- |
| Legia | 6.0057 | 6.0057 | 0.00e+0 |
| Lech | 2.4379 | 2.4379 | 0.00e+0 |
| Pogoń | 1.5926 | 1.5926 | 0.00e+0 |
| Raków | 0.6261 | 0.6261 | 0.00e+0 |
| Widzew | 0.1075 | 0.1075 | 0.00e+0 |
| Jagiellonia | 0.6339 | 0.6339 | 0.00e+0 |
| Cracovia | -0.2178 | -0.2178 | 0.00e+0 |
| Zagłębie | 0.2070 | 0.2070 | 0.00e+0 |
| Wisła K. | 0.3613 | 0.3613 | 0.00e+0 |
| Górnik | -0.4830 | -0.4830 | 0.00e+0 |
| Śląsk | 0.1409 | 0.1409 | 0.00e+0 |
| Motor | -0.1474 | -0.1474 | 0.00e+0 |
| Piast | -0.2543 | -0.2543 | 0.00e+0 |
| GKS | -0.9456 | -0.9456 | 0.00e+0 |
| Korona | -1.1034 | -1.1034 | 0.00e+0 |
| Radomiak | -0.8056 | -0.8056 | 0.00e+0 |
| Wieczysta | -1.1796 | -1.1796 | 0.00e+0 |
| Wisła P. | -1.7276 | -1.7276 | 0.00e+0 |

### RNG stream identity

The `rngDrawCount` counter must be **identical after every season played** in both runs. A difference in any season would mean that the runs played different football, and it blocks the report – even if the verdict differed too.

A difference in the **final** counter is allowed only where a career crossed the `ROZWIĄZANIE KONTRAKTU` (contract termination) verdict branch, the only one that makes no draw. `computeVerdict` reads `kasa` (cash), and the control run does not book cups, so this crossing comes from the design, not from a fault; the epilogue then cascades that one draw. A difference without crossing that boundary is **unattributed** and blocks the report.

Measured: the final counter differs in **236 of 18000** careers (1.31%); 238 careers crossed the verdict boundary. Every counter difference falls within this set; careers that crossed the boundary and still have a matching counter are cases where the epilogue cascade made up for that one draw.

## Current state

Today's rule is `max(scaledRecurringRevenue x 0.18, 0.75)` with a single historical `ownerBudgetPercentile`. The floor binds at fifteen of the eighteen clubs; only Legia, Lech and Pogoń are above it.

| club | today's budget |
| --- | --- |
| Legia | 1.680 |
| Lech | 1.170 |
| Raków | 0.750 |
| Jagiellonia | 0.750 |
| Pogoń | 0.793 |
| Górnik | 0.750 |
| Cracovia | 0.750 |
| Widzew | 0.750 |
| Śląsk | 0.750 |
| Piast | 0.750 |
| Radomiak | 0.750 |
| Korona | 0.750 |
| Motor | 0.750 |
| Zagłębie | 0.750 |
| Wisła K. | 0.750 |
| Wieczysta | 0.750 |
| GKS | 0.750 |
| Wisła P. | 0.750 |

## Grid

The full product of five axes: `budgetShare` 0.18–0.30 in steps of 0.01; `usefulUpgradeOvrDelta` 0/1/2; `boardReinvestmentRate` 0.20–0.80 in steps of 0.05 plus a control 1.00; `strongBackerPercentile` 0.90/0.95; `activeBackerPercentile` 0.75/0.80. **2184 variants**, of which feasible **1988**.

A variant is **infeasible** when even one club does not cover the cost of a representative upgrade, when `MIN_INITIAL_BUDGET` binds at ten clubs or more, or when any value is non-positive where the contract forbids it. 18/18 affordability is a **control invariant** of the `max(...)` formula, not an axis of choice.

## Pareto front

Four exact axes, without folding them into one weight: minimize the sum of `candidateInitialBudget - currentInitialBudget` over the clubs, minimize the number of clubs with a negative median `cashAfterSeason5`, minimize the pooled `p95(cashAfterSeason5)`, maximize `IQR(candidateInitialBudget)`.

The front has **15** variants.

| variant | feasible | Σ Δ budget | clubs with a negative median after S5 | pooled p95 after S5 | budget IQR | min | median | max | max/min | floor binds at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `share=0.18 delta=1 rate=0.20 strong=0.90 active=0.75` | yes | 2.00 | 1 | 8.54 | 0.248 | 0.750 | 0.768 | 1.680 | 2.24 | 9 |
| `share=0.18 delta=1 rate=0.20 strong=0.90 active=0.80` | yes | 2.00 | 1 | 8.54 | 0.248 | 0.750 | 0.768 | 1.680 | 2.24 | 9 |
| `share=0.18 delta=1 rate=0.20 strong=0.95 active=0.75` | yes | 2.34 | 1 | 8.54 | 0.389 | 0.750 | 0.768 | 1.680 | 2.24 | 9 |
| `share=0.18 delta=1 rate=0.20 strong=0.95 active=0.80` | yes | 2.34 | 1 | 8.54 | 0.389 | 0.750 | 0.768 | 1.680 | 2.24 | 9 |
| `share=0.18 delta=2 rate=0.20 strong=0.95 active=0.75` | yes | 3.45 | 1 | 8.57 | 0.470 | 0.750 | 0.789 | 1.748 | 2.33 | 5 |
| `share=0.18 delta=2 rate=0.20 strong=0.95 active=0.80` | yes | 3.45 | 1 | 8.57 | 0.470 | 0.750 | 0.789 | 1.748 | 2.33 | 5 |
| `share=0.19 delta=1 rate=0.20 strong=0.90 active=0.75` | yes | 2.19 | 1 | 8.63 | 0.260 | 0.750 | 0.768 | 1.774 | 2.36 | 9 |
| `share=0.19 delta=1 rate=0.20 strong=0.90 active=0.80` | yes | 2.19 | 1 | 8.63 | 0.260 | 0.750 | 0.768 | 1.774 | 2.36 | 9 |
| `share=0.19 delta=2 rate=0.20 strong=0.95 active=0.75` | yes | 3.65 | 1 | 8.64 | 0.522 | 0.750 | 0.811 | 1.774 | 2.36 | 5 |
| `share=0.19 delta=2 rate=0.20 strong=0.95 active=0.80` | yes | 3.65 | 1 | 8.64 | 0.522 | 0.750 | 0.811 | 1.774 | 2.36 | 5 |
| `share=0.20 delta=2 rate=0.20 strong=0.95 active=0.75` | yes | 3.86 | 1 | 8.73 | 0.543 | 0.750 | 0.833 | 1.867 | 2.49 | 5 |
| `share=0.20 delta=2 rate=0.20 strong=0.95 active=0.80` | yes | 3.86 | 1 | 8.73 | 0.543 | 0.750 | 0.833 | 1.867 | 2.49 | 5 |
| `share=0.21 delta=0 rate=0.20 strong=0.90 active=0.80` | yes | 1.86 | 1 | 8.80 | 0.253 | 0.750 | 0.765 | 1.960 | 2.61 | 9 |
| `share=0.22 delta=0 rate=0.20 strong=0.90 active=0.75` | yes | 2.13 | 1 | 8.90 | 0.264 | 0.750 | 0.755 | 2.054 | 2.74 | 9 |
| `share=0.24 delta=1 rate=0.20 strong=0.90 active=0.75` | yes | 3.32 | 1 | 9.08 | 0.396 | 0.750 | 0.817 | 2.240 | 2.99 | 7 |

### The front does not settle the reinvestment rate

All variants of the front have `rate` = 0.20. **This is an artefact of how the axes are defined, not proof that this rate is the right one.**

With the other four axes fixed, the reinvestment rate **affects** neither the sum of budget differences nor the IQR – both depend on the budget rule alone. It does affect the other two axes monotonically, and for the worse: some clubs have a negative median operating balance, so a higher rate deepens their cash below zero, and the measured pooled `p95` rises over the whole sweep. A lower rate therefore dominates a higher one on all four axes at once, and the front can contain only the minimum of the grid.

The sweep measured separately for every named cross-section; only `rate` changes, the other four axes stay as in its club table:

### Rate sweep: conservative

| rate | clubs with a negative median after S5 | pooled p95 after S5 | Σ Δ budget | budget IQR |
| --- | --- | --- | --- | --- |
| 0.20 | 1 | 8.80 | 1.859 | 0.2526 |
| 0.25 | 4 | 10.52 | 1.859 | 0.2526 |
| 0.30 | 4 | 12.23 | 1.859 | 0.2526 |
| 0.35 | 5 | 13.95 | 1.859 | 0.2526 |
| 0.40 | 5 | 15.66 | 1.859 | 0.2526 |
| 0.45 | 5 | 17.38 | 1.859 | 0.2526 |
| 0.50 | 5 | 19.09 | 1.859 | 0.2526 |
| 0.55 | 5 | 20.80 | 1.859 | 0.2526 |
| 0.60 | 5 | 22.52 | 1.859 | 0.2526 |
| 0.65 | 5 | 24.23 | 1.859 | 0.2526 |
| 0.70 | 5 | 25.96 | 1.859 | 0.2526 |
| 0.75 | 5 | 27.69 | 1.859 | 0.2526 |
| 0.80 | 5 | 29.40 | 1.859 | 0.2526 |
| 1.00 | 5 | 36.27 | 1.859 | 0.2526 |

### Rate sweep: middle

| rate | clubs with a negative median after S5 | pooled p95 after S5 | Σ Δ budget | budget IQR |
| --- | --- | --- | --- | --- |
| 0.20 | 1 | 8.54 | 2.342 | 0.3891 |
| 0.25 | 3 | 10.26 | 2.342 | 0.3891 |
| 0.30 | 4 | 11.97 | 2.342 | 0.3891 |
| 0.35 | 5 | 13.69 | 2.342 | 0.3891 |
| 0.40 | 5 | 15.41 | 2.342 | 0.3891 |
| 0.45 | 5 | 17.13 | 2.342 | 0.3891 |
| 0.50 | 5 | 18.85 | 2.342 | 0.3891 |
| 0.55 | 5 | 20.56 | 2.342 | 0.3891 |
| 0.60 | 5 | 22.28 | 2.342 | 0.3891 |
| 0.65 | 5 | 24.00 | 2.342 | 0.3891 |
| 0.70 | 5 | 25.71 | 2.342 | 0.3891 |
| 0.75 | 5 | 27.43 | 2.342 | 0.3891 |
| 0.80 | 5 | 29.15 | 2.342 | 0.3891 |
| 1.00 | 5 | 36.01 | 2.342 | 0.3891 |

### Rate sweep: generous

| rate | clubs with a negative median after S5 | pooled p95 after S5 | Σ Δ budget | budget IQR |
| --- | --- | --- | --- | --- |
| 0.20 | 1 | 8.73 | 3.860 | 0.5427 |
| 0.25 | 3 | 10.44 | 3.860 | 0.5427 |
| 0.30 | 3 | 12.16 | 3.860 | 0.5427 |
| 0.35 | 4 | 13.88 | 3.860 | 0.5427 |
| 0.40 | 5 | 15.60 | 3.860 | 0.5427 |
| 0.45 | 5 | 17.32 | 3.860 | 0.5427 |
| 0.50 | 5 | 19.03 | 3.860 | 0.5427 |
| 0.55 | 5 | 20.75 | 3.860 | 0.5427 |
| 0.60 | 5 | 22.47 | 3.860 | 0.5427 |
| 0.65 | 5 | 24.18 | 3.860 | 0.5427 |
| 0.70 | 5 | 25.90 | 3.860 | 0.5427 |
| 0.75 | 5 | 27.62 | 3.860 | 0.5427 |
| 0.80 | 5 | 29.33 | 3.860 | 0.5427 |
| 1.00 | 5 | 36.20 | 3.860 | 0.5427 |

**Conclusion for question 3:** the front will not select the rate. The reinvestment rate is a choice between the cash safety of the weaker clubs and the size of the pool the player turns over in later windows – and this measurement does not score the second at all, because the passive `alwaysPass` policy buys nothing. The answer to it is a design decision, not a reading from a table.

## Three named cross-sections

### Cross-section “conservative” – `share=0.21 delta=0 rate=0.20 strong=0.90 active=0.80`

The smallest sum of differences from today's budgets on the whole front – it moves what is already measured the least. **The name is not a recommendation.**

- feasible: yes
- sum of differences from today's budgets: 1.86 million
- clubs out of all eighteen able to afford a representative upgrade: 18/18
- clubs with a negative **median** of cash: after S1 0, after S5 1, at handover 1
- pooled p95 of cash after five seasons of a full career: 8.80 million
- cash at handover: 21.1 pts as a **proxy of the contribution to the legacy at handover** (without S6–S8), 5.4 verdict pts (current multipliers)
- the `MIN_INITIAL_BUDGET` floor binds at 9 clubs: Jagiellonia, Śląsk, Piast, Radomiak, Motor, Zagłębie, Wisła K., GKS, Wisła P.

#### All eighteen clubs

| club | floor | share | upgrade cost | backing | budget | binding | share of revenue | balance without cups | cups / season | balance with cups | reinvestment / season | after S1 | after S5 | at handover |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Legia | 0.75 | 1.960 | 1.176 | – | **1.960** | shareBudget | 0.210 | 6.006 | 0.300 | 6.530 | 1.306 | 3.185 | 8.996 | 8.904 |
| Lech | 0.75 | 1.365 | 1.343 | – | **1.365** | shareBudget | 0.210 | 2.438 | 2.700 | 5.030 | 1.006 | 2.634 | 6.632 | 6.613 |
| Raków | 0.75 | 0.812 | 0.785 | – | **0.812** | shareBudget | 0.210 | 0.626 | 1.000 | 1.508 | 0.302 | 1.053 | 2.678 | 2.618 |
| Jagiellonia | 0.75 | 0.704 | 0.599 | – | **0.750** | absoluteFloor | 0.224 | 0.634 | 0.800 | 1.362 | 0.272 | 1.093 | 2.140 | 1.922 |
| Pogoń | 0.75 | 0.925 | 0.599 | – | **0.925** | shareBudget | 0.210 | 1.593 | 0.000 | 1.777 | 0.355 | 1.258 | 3.154 | 2.949 |
| Górnik | 0.75 | 0.554 | 0.899 | – | **0.899** | usefulPurchaseCost | 0.341 | -0.483 | 1.400 | 0.777 | 0.155 | 1.372 | 1.996 | 1.898 |
| Cracovia | 0.75 | 0.601 | 1.029 | – | **1.029** | usefulPurchaseCost | 0.359 | -0.218 | 0.000 | -0.005 | -0.001 | 1.003 | 1.427 | 1.295 |
| Widzew | 0.75 | 0.733 | 1.176 | 1.057 | **1.176** | usefulPurchaseCost | 0.337 | 0.107 | 0.800 | 0.836 | 0.167 | 1.224 | 2.476 | 2.399 |
| Śląsk | 0.75 | 0.506 | 0.267 | – | **0.750** | absoluteFloor | 0.311 | 0.141 | 0.000 | 0.184 | 0.037 | 0.788 | 1.115 | 0.813 |
| Piast | 0.75 | 0.422 | 0.305 | – | **0.750** | absoluteFloor | 0.373 | -0.254 | 0.000 | -0.216 | -0.043 | 0.706 | 0.657 | 0.688 |
| Radomiak | 0.75 | 0.292 | 0.234 | – | **0.750** | absoluteFloor | 0.539 | -0.806 | 0.000 | -0.766 | -0.153 | 0.596 | 0.126 | 0.570 |
| Korona | 0.75 | 0.331 | 0.599 | 0.780 | **0.780** | backerSupportFloor | 0.495 | -1.103 | 0.000 | -0.996 | -0.199 | 0.575 | 0.113 | 0.262 |
| Motor | 0.75 | 0.503 | 0.457 | – | **0.750** | absoluteFloor | 0.313 | -0.147 | 0.000 | -0.054 | -0.011 | 0.731 | 0.999 | 0.808 |
| Zagłębie | 0.75 | 0.595 | 0.599 | – | **0.750** | absoluteFloor | 0.265 | 0.207 | 0.000 | 0.291 | 0.058 | 0.807 | 1.279 | 1.009 |
| Wisła K. | 0.75 | 0.594 | 0.305 | – | **0.750** | absoluteFloor | 0.265 | 0.361 | 0.000 | 0.427 | 0.086 | 0.832 | 1.424 | 1.137 |
| Wieczysta | 0.75 | 0.240 | 0.305 | 1.057 | **1.057** | backerSupportFloor | 0.926 | -1.180 | 0.000 | -1.136 | -0.227 | 0.829 | 0.164 | 0.603 |
| GKS | 0.75 | 0.358 | 0.599 | – | **0.750** | absoluteFloor | 0.440 | -0.946 | 0.300 | -0.647 | -0.129 | 0.654 | 0.307 | 0.503 |
| Wisła P. | 0.75 | 0.196 | 0.686 | – | **0.750** | absoluteFloor | 0.802 | -1.728 | 0.000 | -1.638 | -0.328 | 0.420 | -0.670 | -0.210 |

#### The four clubs with a backer tier

| club | tier | backer floor | budget | binds |
| --- | --- | --- | --- | --- |
| Widzew | strong | 1.057 | 1.176 | no – exists but does not bind |
| Korona | active | 0.780 | 0.780 | **yes** |
| Motor | restrained | – | 0.750 | no floor |
| Wieczysta | strong | 1.057 | 1.057 | **yes** |

#### The five starting European entrants

Later qualifications are a simulation result and already sit in the median balance; this table singles out only the clubs that enter Europe at the start of the tenure.

| club | budget | median balance without cups | median cup income in S1 | median career cup income | cup money returned to the budget | after S5 | at handover |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lech | 1.365 | 2.438 | 4.000 | 13.900 | 2.780 | 6.632 | 6.613 |
| Raków | 0.812 | 0.626 | 0.300 | 6.100 | 1.220 | 2.678 | 2.618 |
| Jagiellonia | 0.750 | 0.634 | 1.000 | 3.000 | 0.600 | 2.140 | 1.922 |
| Górnik | 0.899 | -0.483 | 2.700 | 7.200 | 1.440 | 1.996 | 1.898 |
| GKS | 0.750 | -0.946 | 0.300 | 1.500 | 0.300 | 0.307 | 0.503 |

### Cross-section “middle” – `share=0.18 delta=1 rate=0.20 strong=0.95 active=0.80`

The median of the front on the same axis: neither the smallest nor the largest change of budgets. **The name is not a recommendation.**

- feasible: yes
- sum of differences from today's budgets: 2.34 million
- clubs out of all eighteen able to afford a representative upgrade: 18/18
- clubs with a negative **median** of cash: after S1 0, after S5 1, at handover 1
- pooled p95 of cash after five seasons of a full career: 8.54 million
- cash at handover: 21.1 pts as a **proxy of the contribution to the legacy at handover** (without S6–S8), 5.4 verdict pts (current multipliers)
- the `MIN_INITIAL_BUDGET` floor binds at 9 clubs: Jagiellonia, Śląsk, Piast, Radomiak, Korona, Motor, Zagłębie, Wisła K., GKS

#### All eighteen clubs

| club | floor | share | upgrade cost | backing | budget | binding | share of revenue | balance without cups | cups / season | balance with cups | reinvestment / season | after S1 | after S5 | at handover |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Legia | 0.75 | 1.680 | 1.343 | – | **1.680** | shareBudget | 0.180 | 6.006 | 0.300 | 6.530 | 1.306 | 2.905 | 8.716 | 8.624 |
| Lech | 0.75 | 1.170 | 1.533 | – | **1.533** | usefulPurchaseCost | 0.236 | 2.438 | 2.700 | 5.030 | 1.006 | 2.802 | 6.800 | 6.782 |
| Raków | 0.75 | 0.696 | 0.899 | – | **0.899** | usefulPurchaseCost | 0.233 | 0.626 | 1.000 | 1.508 | 0.302 | 1.140 | 2.765 | 2.705 |
| Jagiellonia | 0.75 | 0.603 | 0.686 | – | **0.750** | absoluteFloor | 0.224 | 0.634 | 0.800 | 1.362 | 0.272 | 1.093 | 2.140 | 1.922 |
| Pogoń | 0.75 | 0.793 | 0.686 | – | **0.793** | shareBudget | 0.180 | 1.593 | 0.000 | 1.777 | 0.355 | 1.125 | 3.022 | 2.817 |
| Górnik | 0.75 | 0.475 | 1.029 | – | **1.029** | usefulPurchaseCost | 0.390 | -0.483 | 1.400 | 0.777 | 0.155 | 1.502 | 2.125 | 2.028 |
| Cracovia | 0.75 | 0.516 | 1.176 | – | **1.176** | usefulPurchaseCost | 0.411 | -0.218 | 0.000 | -0.005 | -0.001 | 1.151 | 1.575 | 1.442 |
| Widzew | 0.75 | 0.628 | 1.343 | 1.246 | **1.343** | usefulPurchaseCost | 0.385 | 0.107 | 0.800 | 0.836 | 0.167 | 1.392 | 2.644 | 2.567 |
| Śląsk | 0.75 | 0.434 | 0.305 | – | **0.750** | absoluteFloor | 0.311 | 0.141 | 0.000 | 0.184 | 0.037 | 0.788 | 1.115 | 0.813 |
| Piast | 0.75 | 0.362 | 0.349 | – | **0.750** | absoluteFloor | 0.373 | -0.254 | 0.000 | -0.216 | -0.043 | 0.706 | 0.657 | 0.688 |
| Radomiak | 0.75 | 0.251 | 0.267 | – | **0.750** | absoluteFloor | 0.539 | -0.806 | 0.000 | -0.766 | -0.153 | 0.596 | 0.126 | 0.570 |
| Korona | 0.75 | 0.283 | 0.686 | 0.669 | **0.750** | absoluteFloor | 0.476 | -1.103 | 0.000 | -0.996 | -0.199 | 0.545 | 0.082 | 0.232 |
| Motor | 0.75 | 0.431 | 0.523 | – | **0.750** | absoluteFloor | 0.313 | -0.147 | 0.000 | -0.054 | -0.011 | 0.731 | 0.999 | 0.808 |
| Zagłębie | 0.75 | 0.510 | 0.686 | – | **0.750** | absoluteFloor | 0.265 | 0.207 | 0.000 | 0.291 | 0.058 | 0.807 | 1.279 | 1.009 |
| Wisła K. | 0.75 | 0.510 | 0.349 | – | **0.750** | absoluteFloor | 0.265 | 0.361 | 0.000 | 0.427 | 0.086 | 0.832 | 1.424 | 1.137 |
| Wieczysta | 0.75 | 0.205 | 0.349 | 1.246 | **1.246** | backerSupportFloor | 1.092 | -1.180 | 0.000 | -1.136 | -0.227 | 1.018 | 0.353 | 0.793 |
| GKS | 0.75 | 0.307 | 0.686 | – | **0.750** | absoluteFloor | 0.440 | -0.946 | 0.300 | -0.647 | -0.129 | 0.654 | 0.307 | 0.503 |
| Wisła P. | 0.75 | 0.168 | 0.785 | – | **0.785** | usefulPurchaseCost | 0.840 | -1.728 | 0.000 | -1.638 | -0.328 | 0.456 | -0.634 | -0.174 |

#### The four clubs with a backer tier

| club | tier | backer floor | budget | binds |
| --- | --- | --- | --- | --- |
| Widzew | strong | 1.246 | 1.343 | no – exists but does not bind |
| Korona | active | 0.669 | 0.750 | no – exists but does not bind |
| Motor | restrained | – | 0.750 | no floor |
| Wieczysta | strong | 1.246 | 1.246 | **yes** |

#### The five starting European entrants

Later qualifications are a simulation result and already sit in the median balance; this table singles out only the clubs that enter Europe at the start of the tenure.

| club | budget | median balance without cups | median cup income in S1 | median career cup income | cup money returned to the budget | after S5 | at handover |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lech | 1.533 | 2.438 | 4.000 | 13.900 | 2.780 | 6.800 | 6.782 |
| Raków | 0.899 | 0.626 | 0.300 | 6.100 | 1.220 | 2.765 | 2.705 |
| Jagiellonia | 0.750 | 0.634 | 1.000 | 3.000 | 0.600 | 2.140 | 1.922 |
| Górnik | 1.029 | -0.483 | 2.700 | 7.200 | 1.440 | 2.125 | 2.028 |
| GKS | 0.750 | -0.946 | 0.300 | 1.500 | 0.300 | 0.307 | 0.503 |

### Cross-section “generous” – `share=0.20 delta=2 rate=0.20 strong=0.95 active=0.80`

The largest sum of differences on the front – the most money in the first window, and the largest further calibration to carry out. **The name is not a recommendation.**

- feasible: yes
- sum of differences from today's budgets: 3.86 million
- clubs out of all eighteen able to afford a representative upgrade: 18/18
- clubs with a negative **median** of cash: after S1 0, after S5 1, at handover 1
- pooled p95 of cash after five seasons of a full career: 8.73 million
- cash at handover: 21.5 pts as a **proxy of the contribution to the legacy at handover** (without S6–S8), 5.5 verdict pts (current multipliers)
- the `MIN_INITIAL_BUDGET` floor binds at 5 clubs: Śląsk, Piast, Radomiak, Motor, Wisła K.

#### All eighteen clubs

| club | floor | share | upgrade cost | backing | budget | binding | share of revenue | balance without cups | cups / season | balance with cups | reinvestment / season | after S1 | after S5 | at handover |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Legia | 0.75 | 1.867 | 1.533 | – | **1.867** | shareBudget | 0.200 | 6.006 | 0.300 | 6.530 | 1.306 | 3.091 | 8.903 | 8.811 |
| Lech | 0.75 | 1.300 | 1.748 | – | **1.748** | usefulPurchaseCost | 0.269 | 2.438 | 2.700 | 5.030 | 1.006 | 3.017 | 7.015 | 6.996 |
| Raków | 0.75 | 0.773 | 1.029 | – | **1.029** | usefulPurchaseCost | 0.266 | 0.626 | 1.000 | 1.508 | 0.302 | 1.270 | 2.895 | 2.835 |
| Jagiellonia | 0.75 | 0.670 | 0.785 | – | **0.785** | usefulPurchaseCost | 0.234 | 0.634 | 0.800 | 1.362 | 0.272 | 1.128 | 2.176 | 1.957 |
| Pogoń | 0.75 | 0.881 | 0.785 | – | **0.881** | shareBudget | 0.200 | 1.593 | 0.000 | 1.777 | 0.355 | 1.214 | 3.110 | 2.905 |
| Górnik | 0.75 | 0.528 | 1.176 | – | **1.176** | usefulPurchaseCost | 0.446 | -0.483 | 1.400 | 0.777 | 0.155 | 1.649 | 2.273 | 2.175 |
| Cracovia | 0.75 | 0.573 | 1.343 | – | **1.343** | usefulPurchaseCost | 0.469 | -0.218 | 0.000 | -0.005 | -0.001 | 1.318 | 1.742 | 1.610 |
| Widzew | 0.75 | 0.698 | 1.533 | 1.385 | **1.533** | usefulPurchaseCost | 0.439 | 0.107 | 0.800 | 0.836 | 0.167 | 1.582 | 2.833 | 2.756 |
| Śląsk | 0.75 | 0.482 | 0.349 | – | **0.750** | absoluteFloor | 0.311 | 0.141 | 0.000 | 0.184 | 0.037 | 0.788 | 1.115 | 0.813 |
| Piast | 0.75 | 0.402 | 0.399 | – | **0.750** | absoluteFloor | 0.373 | -0.254 | 0.000 | -0.216 | -0.043 | 0.706 | 0.657 | 0.688 |
| Radomiak | 0.75 | 0.278 | 0.305 | – | **0.750** | absoluteFloor | 0.539 | -0.806 | 0.000 | -0.766 | -0.153 | 0.596 | 0.126 | 0.570 |
| Korona | 0.75 | 0.315 | 0.785 | 0.743 | **0.785** | usefulPurchaseCost | 0.499 | -1.103 | 0.000 | -0.996 | -0.199 | 0.580 | 0.118 | 0.267 |
| Motor | 0.75 | 0.479 | 0.599 | – | **0.750** | absoluteFloor | 0.313 | -0.147 | 0.000 | -0.054 | -0.011 | 0.731 | 0.999 | 0.808 |
| Zagłębie | 0.75 | 0.567 | 0.785 | – | **0.785** | usefulPurchaseCost | 0.277 | 0.207 | 0.000 | 0.291 | 0.058 | 0.842 | 1.314 | 1.045 |
| Wisła K. | 0.75 | 0.566 | 0.399 | – | **0.750** | absoluteFloor | 0.265 | 0.361 | 0.000 | 0.427 | 0.086 | 0.832 | 1.424 | 1.137 |
| Wieczysta | 0.75 | 0.228 | 0.399 | 1.385 | **1.385** | backerSupportFloor | 1.213 | -1.180 | 0.000 | -1.136 | -0.227 | 1.157 | 0.491 | 0.931 |
| GKS | 0.75 | 0.341 | 0.785 | – | **0.785** | usefulPurchaseCost | 0.461 | -0.946 | 0.300 | -0.647 | -0.129 | 0.689 | 0.343 | 0.538 |
| Wisła P. | 0.75 | 0.187 | 0.899 | – | **0.899** | usefulPurchaseCost | 0.961 | -1.728 | 0.000 | -1.638 | -0.328 | 0.569 | -0.521 | -0.061 |

#### The four clubs with a backer tier

| club | tier | backer floor | budget | binds |
| --- | --- | --- | --- | --- |
| Widzew | strong | 1.385 | 1.533 | no – exists but does not bind |
| Korona | active | 0.743 | 0.785 | no – exists but does not bind |
| Motor | restrained | – | 0.750 | no floor |
| Wieczysta | strong | 1.385 | 1.385 | **yes** |

#### The five starting European entrants

Later qualifications are a simulation result and already sit in the median balance; this table singles out only the clubs that enter Europe at the start of the tenure.

| club | budget | median balance without cups | median cup income in S1 | median career cup income | cup money returned to the budget | after S5 | at handover |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lech | 1.748 | 2.438 | 4.000 | 13.900 | 2.780 | 7.015 | 6.996 |
| Raków | 1.029 | 0.626 | 0.300 | 6.100 | 1.220 | 2.895 | 2.835 |
| Jagiellonia | 0.785 | 0.634 | 1.000 | 3.000 | 0.600 | 2.176 | 1.957 |
| Górnik | 1.176 | -0.483 | 2.700 | 7.200 | 1.440 | 2.273 | 2.175 |
| GKS | 0.785 | -0.946 | 0.300 | 1.500 | 0.300 | 0.343 | 0.538 |

## What this report does not prove

- **It does not measure the four cards of the reactive market.** The four-offer gate comes after spec 5 and is not faked here by the current generator.
- **It does not measure a change in the player's decisions.** The whole cash layer is an approximation by the passive `alwaysPass` policy; an active policy would spend differently, and its squad would be different.
- **It does not measure the target distribution of verdict titles.** Handicaps, legacy thresholds and difficulty calibration stay untouched; new budgets will move them and require a separate calibration.
- **It does not measure the final cash after the epilogue.** `LEGACY_KASA` scores the state after S8, and the dump ends at the handover of the club. The legacy number shown is only a conversion of the S5 cash into the same unit; activation requires a measurement of full careers.

An omission of the cups **is not on this list and should not be**: since schema 4 of the season dump `creditedCupIncome` enters the approximation and is measured, not omitted.

## Five questions to the product owner

1. **`budgetShare`** – what share of the scaled recurring revenue does a club give to the first window?
2. **`usefulUpgradeOvrDelta`** – by how much OVR above the target level of the position is a purchase to be a “useful upgrade”: 0, 1 or 2?
3. **`boardReinvestmentRate`** – what part of the season's operating result returns to the transfer budget?
4. **the `strong` percentile** – 0.90 or 0.95, for Widzew and Wieczysta?
5. **the `active` percentile** – 0.75 or 0.80, for Korona?

There is no sixth knob and there are no separate values per club. Motor stays `restrained` – a deliberate absence of a floor – and the other fourteen clubs `none`.

After the decision a separate plan of **atomic activation** is written. Carrying it out requires migrating the historical `ownerBudgetPercentile` field to `backerBudgetPercentile` together with all types, tests and consumers: the two fields must not coexist after activation.

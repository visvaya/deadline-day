# Money and wage scale – measurement

**Status: BLOCKED.**

This is a **measurement**, not consent to activation. All the numbers below are
**candidates**, not constants ready to be entered. None of them changes
`src/`; activation requires a decision of the product owner and a measurement of full careers
in step 4.

Tool version: **1.0.0**. Reference model: `generator-expectation`.

## What blocks activation

- screen-projection: no slope in [2, 20] meets both wage criteria at any level
- generator-expectation: no slope in [2, 20] meets both wage criteria at any level
- 15 of 18 clubs cannot afford one median KUPNO card and its first-year wage

## Method

Fit target: `totalRevenuePln × wageToRevenueRatio × 0.764 × 0.85`. The first share is **reported**
(the wage split in the GT report), the second is **estimated** (the share of the players alone in the
first-team wages). The two must not both be called reported.

`WAGE_PIVOT` is pinned at **70** and is not fitted.
The reference loss is the **sum of squared logarithms of the residuals**, each club with equal weight.
It **is not** a minimization of the median APE or of the maximum APE – the acceptance criteria of the spec
are checked separately, at a **free level**, and not at the point of this loss.

The wage error `predicted − reportedTarget` **is not the club's financial balance**
and must not be called a deficit.

## Population

Main (reported, playable, comparable): **13** clubs.

| club | total revenue (PLN million) | wage ratio | wage target (PLN million) |
| --- | ---: | ---: | ---: |
| Legia | 230.87 | 0.48 | 71.96 |
| Lech | 145.32 | 0.52 | 49.07 |
| Raków | 142.92 | 0.50 | 46.41 |
| Jagiellonia | 129.17 | 0.37 | 31.04 |
| Pogoń | 78.41 | 0.55 | 28.01 |
| Górnik | 57.51 | 0.47 | 17.55 |
| Cracovia | 64.30 | 0.59 | 24.64 |
| Widzew | 64.10 | 0.47 | 19.56 |
| Śląsk | 60.42 | 0.75 | 29.43 |
| Piast | 41.89 | 0.73 | 19.86 |
| Radomiak | 26.60 | 0.93 | 16.06 |
| Korona | 33.92 | 0.65 | 14.32 |
| Zagłębie | 48.07 | 0.99 | 30.90 |

Sensitivity (reported and playable, left out of the reference fit):

| club | reason |
| --- | --- |
| Motor | promoted for 2024/25: wage bill assembled in the division below, held out by default |
| Wisła K. | first-division report: a different cohort and central package |
| GKS | promoted for 2024/25: wage bill assembled in the division below, held out by default |
| Wisła P. | first-division report: a different cohort and central package |

Excluded:

| club | reason |
| --- | --- |
| Wieczysta | constructed finance record: its wage ratio is an assumption, not a measurement |
| lechia-gdansk | reported but not playable: no career starts at this club |
| stal-mielec | reported but not playable: no career starts at this club |
| puszcza-niepolomice | reported but not playable: no career starts at this club |
| miedz-legnica | reported but not playable: no career starts at this club |
| stal-rzeszow | reported but not playable: no career starts at this club |
| lks-lodz | reported but not playable: no career starts at this club |
| ruch-chorzow | reported but not playable: no career starts at this club |
| arka-gdynia | reported but not playable: no career starts at this club |
| gks-tychy | reported but not playable: no career starts at this club |
| odra-opole | reported but not playable: no career starts at this club |
| warta-poznan | reported but not playable: no career starts at this club |
| gornik-leczna | reported but not playable: no career starts at this club |
| polonia-warszawa | reported but not playable: no career starts at this club |
| chrobry-glogow | reported but not playable: no career starts at this club |
| pogon-siedlce | reported but not playable: no career starts at this club |
| znicz-pruszkow | reported but not playable: no career starts at this club |
| stal-stalowa-wola | reported but not playable: no career starts at this club |

**The GT-EKS asterisk next to Motor, Lechia and GKS refers to the 2023/2024 column**, not
2024/2025 – checked against the legend of the wage chart (p. 19) and the club pages.
Their current ratios are therefore comparable; Motor and GKS go into sensitivity
as a precaution, as clubs in their first season after promotion, and not because the data is bad.
Lechia drops out earlier – it cannot be played.

## Wage fit and feasibility

### Model `screen-projection`

Slope: **14.5838**, level: **1.83 million PLN**.
Grid minimum: 14.58; inside the range.
Local minima on the grid: **1** (consistent with unimodality), ties: 0.
Refinement: 21 iterations, converged to 1e-6.

Median APE: **22.12%** (criterion ≤ 15%), maximum: **79.33%** (criterion ≤ 30%).
Target sum: 398.81 million PLN, predicted sum: 367.09 million PLN, **relative error of the fit population sum**: −7.95%.

Feasibility checked at a **free level**, separately for each slope
in the range [2, 20] with a step of 0.01:

- slopes meeting **both** criteria at once: **0** of 1801
- witness of the maximum criterion at the optimum: **Legia** versus **Górnik**, spread 3.835 against an allowed 1.857
- smallest spread in the whole range: **3.779**

The pair of clubs named above is a **certificate for this slope**: no level
lies within the band of both at once while their spread exceeds `(1+t)/(1−t)`. The witness
does change with the slope, however, so **this is not a proof independent of `s`** –
the probe below checks additional slopes and does not prove infeasibility for the continuum.

Log-uniform probe over `[0.05; 10000]`, 600 points, beyond the scan range:

- smallest spread in the whole probe: **3.779** at slope 12.51
- spread for a flat curve (`s → ∞`): **5.026** = `max(target)/min(target)`
- allowed: 1.857
- feasible anywhere: **no**

The limit at `s → ∞` describes the flat curve only:
with a flat curve the shape of every club tends to the size of the squad, the same for
all, so the quotients depend on the targets alone. The spread of the targets themselves exceeds
the allowed one for the current data; the probe additionally checks selected finite slopes.

The numerical verdict covers the points examined, also outside `[2, 20]`, and the flat limit.
It does not mathematically rule out a solution between the samples or beyond the probe.

| club | target (PLN million) | predicted (PLN million) | signed error | absolute error |
| --- | ---: | ---: | ---: | ---: |
| Górnik | 17.55 | 31.48 | 79.33% | 79.33% |
| Korona | 14.32 | 25.47 | 77.86% | 77.86% |
| Widzew | 19.56 | 34.52 | 76.45% | 76.45% |
| Legia | 71.96 | 33.66 | −53.23% | 53.23% |
| Śląsk | 29.43 | 19.69 | −33.08% | 33.08% |
| Raków | 46.41 | 33.25 | −28.34% | 28.34% |
| Cracovia | 24.64 | 30.09 | 22.12% | 22.12% |
| Zagłębie | 30.90 | 24.15 | −21.85% | 21.85% |
| Radomiak | 16.06 | 18.52 | 15.30% | 15.30% |
| Jagiellonia | 31.04 | 26.35 | −15.08% | 15.08% |
| Lech | 49.07 | 42.70 | −12.98% | 12.98% |
| Pogoń | 28.01 | 27.49 | −1.83% | 1.83% |
| Piast | 19.86 | 19.71 | −0.74% | 0.74% |

Diagnostic A (normalization to the sum): level 1.99 million PLN, median APE 25.26%, maximum 94.83%, sum error −0.00%.
**Matching the sum alone does not identify the slope** – for every slope there is a level
that hits the sum exactly.

### Model `generator-expectation`

Slope: **14.5253**, level: **2.20 million PLN**.
Grid minimum: 14.53; inside the range.
Local minima on the grid: **1** (consistent with unimodality), ties: 0.
Refinement: 21 iterations, converged to 1e-6.

Median APE: **22.58%** (criterion ≤ 15%), maximum: **79.08%** (criterion ≤ 30%).
Target sum: 398.81 million PLN, predicted sum: 367.02 million PLN, **relative error of the fit population sum**: −7.97%.

Feasibility checked at a **free level**, separately for each slope
in the range [2, 20] with a step of 0.01:

- slopes meeting **both** criteria at once: **0** of 1801
- witness of the maximum criterion at the optimum: **Legia** versus **Górnik**, spread 3.822 against an allowed 1.857
- smallest spread in the whole range: **3.764**

The pair of clubs named above is a **certificate for this slope**: no level
lies within the band of both at once while their spread exceeds `(1+t)/(1−t)`. The witness
does change with the slope, however, so **this is not a proof independent of `s`** –
the probe below checks additional slopes and does not prove infeasibility for the continuum.

Log-uniform probe over `[0.05; 10000]`, 600 points, beyond the scan range:

- smallest spread in the whole probe: **3.764** at slope 8.85
- spread for a flat curve (`s → ∞`): **5.026** = `max(target)/min(target)`
- allowed: 1.857
- feasible anywhere: **no**

The limit at `s → ∞` describes the flat curve only:
with a flat curve the shape of every club tends to the size of the squad, the same for
all, so the quotients depend on the targets alone. The spread of the targets themselves exceeds
the allowed one for the current data; the probe additionally checks selected finite slopes.

The numerical verdict covers the points examined, also outside `[2, 20]`, and the flat limit.
It does not mathematically rule out a solution between the samples or beyond the probe.

| club | target (PLN million) | predicted (PLN million) | signed error | absolute error |
| --- | ---: | ---: | ---: | ---: |
| Górnik | 17.55 | 31.43 | 79.08% | 79.08% |
| Korona | 14.32 | 25.44 | 77.70% | 77.70% |
| Widzew | 19.56 | 34.54 | 76.52% | 76.52% |
| Legia | 71.96 | 33.72 | −53.15% | 53.15% |
| Śląsk | 29.43 | 19.70 | −33.07% | 33.07% |
| Raków | 46.41 | 33.12 | −28.64% | 28.64% |
| Cracovia | 24.64 | 30.20 | 22.58% | 22.58% |
| Zagłębie | 30.90 | 24.28 | −21.45% | 21.45% |
| Radomiak | 16.06 | 18.60 | 15.77% | 15.77% |
| Jagiellonia | 31.04 | 26.28 | −15.33% | 15.33% |
| Lech | 49.07 | 42.63 | −13.14% | 13.14% |
| Pogoń | 28.01 | 27.43 | −2.07% | 2.07% |
| Piast | 19.86 | 19.67 | −0.93% | 0.93% |

Diagnostic A (normalization to the sum): level 2.39 million PLN, median APE 25.80%, maximum 94.59%, sum error 0.00%.
**Matching the sum alone does not identify the slope** – for every slope there is a level
that hits the sum exactly.

### Option A across slopes: what selects the slope

The level is set here by **condition A** – it hits the sum of the fit population exactly,
at every slope. So the sum cannot be the only criterion: all the rows
below meet it perfectly and differ only in the **individual wage**. This is the table
to use when choosing the accompanying condition.

`D` is **derived anew** in every row, because the scale follows the fitted wage bill.
For the same reason **the cost of the median card and playability are also counted per row**:
the fee is anchored in real euro and does not move, but the wage rides on the curve of
the given row, so the threshold a club has to cover is not the one measured at the
reference slope. The budget policy table below stands on the reference row.

| slope | D (PLN million) | OVR 60 | OVR 70 | OVR 80 | OVR 90 | OVR 90 / richest revenue | OVR 90 / poorest revenue | median APE | max APE | 1st-year cost | playable | floor for 18/18 | `WOLNY_WAGE_PREMIUM` |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 4.00 | 16.42 | 0.018 | 0.214 | 2.610 | 31.797 | 354.6% | 3540.0% | 55.78% | 138.44% | 0.669 | 3 / 18 | 0.669 | 1.3527 |
| 6.00 | 19.97 | 0.032 | 0.168 | 0.887 | 4.697 | 63.7% | 635.8% | 43.21% | 127.36% | 0.684 | 2 / 18 | 0.684 | 1.6551 |
| 8.00 | 16.92 | 0.051 | 0.178 | 0.622 | 2.172 | 25.0% | 249.1% | 25.62% | 114.91% | 0.706 | 3 / 18 | 0.706 | 1.7314 |
| 10.00 | 16.81 | 0.060 | 0.164 | 0.446 | 1.211 | 13.8% | 138.1% | 20.68% | 105.43% | 0.714 | 3 / 18 | 0.714 | 1.8732 |
| 12.00 | 15.77 | 0.071 | 0.162 | 0.374 | 0.860 | 9.2% | 92.0% | 20.19% | 98.37% | 0.724 | 3 / 18 | 0.724 | 1.9350 |
| 14.58 | 15.21 | 0.079 | 0.157 | 0.311 | 0.617 | 6.4% | 63.7% | 26.01% | 94.54% | 0.731 | 3 / 18 | 0.731 | 2.0445 |
| 16.00 | 14.97 | 0.082 | 0.154 | 0.288 | 0.538 | 5.5% | 54.6% | 24.63% | 95.53% | 0.734 | 3 / 18 | 0.734 | 2.0766 |
| 18.00 | 14.68 | 0.087 | 0.151 | 0.264 | 0.459 | 4.6% | 45.7% | 24.58% | 98.10% | 0.737 | 4 / 18 | 0.737 | 2.1220 |
| 20.00 | 14.44 | 0.090 | 0.149 | 0.245 | 0.405 | 4.0% | 39.6% | 25.49% | 100.07% | 0.740 | 4 / 18 | 0.740 | 2.1561 |

**The last four columns tie the slope decision to the rest of the constants.** The decisions
on the slope and on the budgets were made 2026-09-09, but the coupling remains and applies
to every revision of them: the choice of slope moves
`D`, and through `D` the budgets and the first-year cost – so a floor read from the reference
row would be a floor for a slope that nobody chose. The floor
that guarantees the playability of all clubs is exactly the cost of the median card **at the
same slope**.

Wage amounts in **million game EUR**, per year. The two share columns say how much one OVR 90 player
eats of the whole annual revenue of the richest and of the poorest club – this is a quantity that
can be judged **without a model**, and the only independent information the aggregate does not contain.

The APE columns are here a **consequence, not a target**: they show what a given slope costs on
the club side, since the criteria of §4 are unreachable anyway (section above).

**The tool does not pick a row.**

### Divergence from the earlier recipe for the wage curve

This document says outright: “The exponent 8.5 must be **lowered** (a steeper curve), and the base
**raised**”. The fit did **the opposite in both parameters** and that is a result, not
a fault – but a reader of the spec expects a steeper curve, so the divergence has to be stated here.

Slope: **8.5 → 14.53** (higher means **flatter**).

| OVR | today | candidate |
| ---: | ---: | ---: |
| 60 | 0.084 | 0.064 |
| 70 | 0.271 | 0.128 |
| 80 | 0.878 | 0.254 |
| 90 | 2.848 | 0.506 |

The wage range OVR 60→90 falls from **34.1×** to **7.9×**.

Two causes, both verifiable, neither invalidates the fit:

1. **The “3× too flat” diagnosis mixed units.** Legia's target of 16.74 million € in that table
   is `71.96 million PLN / 4.30`, that is **real** euro; the column “in the game today” was in **old
   game euro**. A common unit error does not, however, explain the growing multiple (Legia 2.9×,
   Puszcza 1.8×, Stal 1.1×), so the direction of that diagnosis is not itself refuted by this.
2. **The diagnosis is older than today's squad generator.** It was made with `sila` (the old club strength rating),
   and `formationTargetOvr` today squeezes the designed squads into a narrow OVR band. It is the same
   compression that stands behind the infeasibility of the criteria: a steeper curve would pull apart
   clubs with similar ratings and different revenues even more, not less.

**The earlier recipe was withdrawn 2026-09-09** – with an explicit annotation in that
document, not silently. The table of multiples stays there as a record of the observation from that
moment; the result from this report applies.

### Both models side by side

Difference in levels: **16.70%** – **material: the models must not be mixed**.

Spec §6 has since 2026-09-09 named the **generator model** as the contract of forecast and wages.
The screen projection remains a diagnostic of the historical simplification.

## Money scale and prize ladder

Candidate derived from the identity: `surplus = recurring − fittedPayroll +
pool × (19 − forecastPlace) / 171`, `D = median(surplus) / KOSZTY_STALE`.

Manifest pool: **55.13 million PLN**. `KOSZTY_STALE` (fixed costs) = **1.10** – an input, not a knob.

| quantity | candidate |
| --- | ---: |
| D (PLN per 1 million game EUR) | 17.19 million |
| `LEAGUE_PRIZE_RATE` | 0.0188 |
| `WAGE_AT_PIVOT` | 0.1278 |
| `wageSlope` | 14.5253 |
| median surplus | 18.91 million PLN |

D **is not an exchange rate**: transfer prices are anchored in real millions of EUR
and cross into the game's unit 1:1.

**This is a starting approximation, not proof that §12.2 is met.** There the criterion reads:
the median of the club medians of the balances of full `finance-control` careers within 0.25 million
of zero. Development, relegations and changes of the league line-up do not vanish from solving this identity.

| club | revenue | wages | prize ladder | balance after fixed costs |
| --- | ---: | ---: | ---: | ---: |
| Legia | 8.57 | 1.96 | 0.28 | 5.79 |
| Lech | 5.96 | 2.48 | 0.34 | 2.72 |
| Pogoń | 4.04 | 1.60 | 0.24 | 1.59 |
| Raków | 3.55 | 1.93 | 0.32 | 0.84 |
| Jagiellonia | 3.08 | 1.53 | 0.21 | 0.65 |
| Widzew | 3.20 | 2.01 | 0.30 | 0.39 |
| Wisła K. | 2.60 | 1.32 | 0.11 | 0.29 |
| Zagłębie | 2.60 | 1.41 | 0.09 | 0.18 |
| Śląsk | 2.21 | 1.15 | 0.04 | 0.00 |
| Cracovia | 2.63 | 1.76 | 0.23 | −0.00 |
| Motor | 2.20 | 1.39 | 0.15 | −0.14 |
| Górnik | 2.42 | 1.83 | 0.26 | −0.24 |
| Piast | 1.85 | 1.14 | 0.06 | −0.34 |
| GKS | 1.56 | 1.45 | 0.17 | −0.82 |
| Radomiak | 1.28 | 1.08 | 0.02 | −0.89 |
| Korona | 1.45 | 1.48 | 0.19 | −0.95 |
| Wieczysta | 1.05 | 1.20 | 0.08 | −1.17 |
| Wisła P. | 0.86 | 1.45 | 0.13 | −1.56 |

Amounts in this table are in **million game EUR**. The signed residuals of structurally
deficit and surplus clubs **are to stay visible**, not be erased by a correction.

Forecast places (from `expectedPlace`, engine semantics – ties give the same place,
so the set need not be a permutation of 1–18):

Legia: 4 · Lech: 1 · Raków: 2 · Jagiellonia: 8 · Pogoń: 6 · Górnik: 5 · Cracovia: 7 · Widzew: 3 · Śląsk: 17 · Piast: 16 · Radomiak: 18 · Korona: 9 · Motor: 11 · Zagłębie: 14 · Wisła K.: 13 · Wieczysta: 15 · GKS: 10 · Wisła P.: 12

## Budgets and playability

Base share **0.18**, maximum **0.30** – both are **assumptions of the spec**.
The manifest has no `sourceBudgetShare` field; a local adapter handles the missing shares,
not a new field in the manifest.

Owner exception: percentile **0.80** of the base budgets of the playable
eighteen, computed **before** substitution, so that the exception does not loop through its own result.

| club | revenue | base budget | budget | exception |
| --- | ---: | ---: | ---: | --- |
| Legia | 8.57 | 1.54 | 1.54 | – |
| Lech | 5.96 | 1.07 | 1.07 | – |
| Raków | 3.55 | 0.64 | 0.64 | – |
| Jagiellonia | 3.08 | 0.55 | 0.55 | – |
| Pogoń | 4.04 | 0.73 | 0.73 | – |
| Górnik | 2.42 | 0.44 | 0.44 | – |
| Cracovia | 2.63 | 0.47 | 0.47 | – |
| Widzew | 3.20 | 0.58 | 0.58 | – |
| Śląsk | 2.21 | 0.40 | 0.40 | – |
| Piast | 1.85 | 0.33 | 0.33 | – |
| Radomiak | 1.28 | 0.23 | 0.23 | – |
| Korona | 1.45 | 0.26 | 0.26 | – |
| Motor | 2.20 | 0.40 | 0.40 | – |
| Zagłębie | 2.60 | 0.47 | 0.47 | – |
| Wisła K. | 2.60 | 0.47 | 0.47 | – |
| Wieczysta | 1.05 | 0.19 | 0.61 | yes |
| GKS | 1.56 | 0.28 | 0.28 | – |
| Wisła P. | 0.86 | 0.15 | 0.15 | – |

Cohort priced with the 3a curve and the new wage: **896782** observations, from `scripts/data/finance-baseline-2026-09-07/signings.csv.gz` (sha256 of the unpacked bytes 6d7bc82be672039a3af5ee1d7d3c7f66612e0f4274acc0d82fe4099bded1ba05).
Median fee: **0.640**, median annual wage: **0.085**,
**median first-year cost: 0.714** – computed as the median of the sums
`fee + annualWage` per player, not as the sum of two medians (that one is 0.725).

The cohort comes from **signed `KUPNO` (purchase) cards**, not from the full set of offers. A card
rejected by the policy or by the roster limit leaves no row, so the distribution
is conditioned on two filters. The results are **conditional** in that sense.

OVR quartiles of the `KUPNO` cohort: 59 / 64 / 68, age quartiles: 18 / 20 / 25. Policies without a single purchase: 2 (veteranOnly, veteranOnlyBuy).

The historical `KUPNO` medians 0.32 / 0.134 from the baseline note are a **historical column**
of the old economy, not a target or a point of reference for the numbers above.

**Unaffordability has two sources, not one.** The comparison with the old economy shows that
the price of a card and the budget of a club moved in opposite directions:

| quantity | old economy | candidate | change |
| --- | ---: | ---: | ---: |
| median `KUPNO` fee | 0.320 | 0.640 | **×2.00** |
| median annual wage | 0.134 | 0.085 | ×0.63 |
| first-year cost | 0.454 | 0.714 | **×1.57** |

The fee rises through the **value curve of step 3a**, and the budgets fall through the **money
scale of this step**. Both changes act in the same direction, and all three repair variants
below (share, absolute floor, fixed costs) sit solely on the budget side.
**The other half of the problem is in the price**, and a repair on one side tuned to
today's median fee is tuned to a number that step 3a produced.

The comparison is **indicative**: it is based on the same cohort of signings, but the new prices
are counterfactual, with a median modifier and a neutral market. The old first-year cost
is a sum of separate medians, not a median of sums. This is not a paired cost measurement.

| club | budget | playable | required share | shortfall |
| --- | ---: | --- | ---: | ---: |
| Legia | 1.54 | yes | 0.083 | 0.00 |
| Lech | 1.07 | yes | 0.120 | 0.00 |
| Raków | 0.64 | **no** | 0.201 | 0.08 |
| Jagiellonia | 0.55 | **no** | 0.232 | 0.16 |
| Pogoń | 0.73 | yes | 0.177 | 0.00 |
| Górnik | 0.44 | **no** | 0.295 | 0.28 |
| Cracovia | 0.47 | **no** | 0.272 | 0.24 |
| Widzew | 0.58 | **no** | 0.223 | 0.14 |
| Śląsk | 0.40 | **no** | 0.323 | 0.32 |
| Piast | 0.33 | **no** | 0.387 | 0.38 |
| Radomiak | 0.23 | **no** | 0.559 | 0.48 |
| Korona | 0.26 | **no** | 0.494 | 0.45 |
| Motor | 0.40 | **no** | 0.324 | 0.32 |
| Zagłębie | 0.47 | **no** | 0.274 | 0.25 |
| Wisła K. | 0.47 | **no** | 0.275 | 0.25 |
| Wieczysta | 0.61 | **no** | 0.682 | 0.10 |
| GKS | 0.28 | **no** | 0.457 | 0.43 |
| Wisła P. | 0.15 | **no** | 0.832 | 0.56 |

Budget policy variants. The share and the floor fail **differently**, and that is the reason
for them to stand side by side: the share lifts everyone proportionally and leaves the poorest
poorest, while an absolute floor lifts only those below it – at the price of a share
exceeding `MAX_BUDGET_SHARE`, which the spec set as a ceiling.

**None of these variants touches revenue or `D`.** They change only the starting budget
rule, so they do not invalidate the scale or the prize ladder.

| variant | min. share | floor | playable | lifted | max. share | above ceiling | added budget |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| today: share 0.18, no floor | 0.18 | 0.000 | 3 / 18 | 0 | 18.0% | no | 0.00 |
| share raised to the maximum of the spec | 0.30 | 0.000 | 11 / 18 | 18 | 30.0% | no | 6.42 |
| floor = median first-year cost | 0.18 | 0.714 | 18 / 18 | 15 | 83.2% | **yes** | 4.43 |
| floor = median fee | 0.18 | 0.640 | 3 / 18 | 15 | 74.6% | **yes** | 3.32 |

“Added budget” is the sum over the whole eighteen, in million game EUR. “Max. share” is counted
from the club's revenue **after** applying the floor and **leaving out the owner exception**,
which stands above the ceiling by definition (Wieczysta, percentile 0.8). The column
“above ceiling” therefore says whether the **variant alone** breaks `MAX_BUDGET_SHARE = 0.3`,
not whether it is broken by the exception that the spec has already allowed.

Fixed-cost variants (each **derives D anew**, not merely lowering the expense):

| KOSZTY_STALE | D (PLN million) | WAGE_AT_PIVOT | LEAGUE_PRIZE_RATE | playable clubs |
| ---: | ---: | ---: | ---: | ---: |
| 1.10 | 17.19 | 0.1278 | 0.0188 | 3 / 18 |
| 0.90 | 21.01 | 0.1045 | 0.0153 | 2 / 18 |
| 0.75 | 25.21 | 0.0871 | 0.0128 | 2 / 18 |
| 0.60 | 31.51 | 0.0697 | 0.0102 | 1 / 18 |

**The tool does not pick a variant and does not change the spec.**

Domestic buying capacity: `min(5.50, recurring / D × 0.20)`, offer before haggling
= capacity / 1.20. Clubs for which the 5.50 limit actually binds: **0** of 36.
An inactive limit is a **diagnostic**, not an error that calls for raising revenue.

| club | capacity | offer before haggling | limit binds |
| --- | ---: | ---: | --- |
| Legia | 1.714 | 1.428 | – |
| Lech | 1.193 | 0.994 | – |
| Pogoń | 0.809 | 0.674 | – |
| Raków | 0.709 | 0.591 | – |
| Widzew | 0.641 | 0.534 | – |
| Jagiellonia | 0.615 | 0.513 | – |
| Cracovia | 0.526 | 0.438 | – |
| Zagłębie | 0.520 | 0.433 | – |
| Wisła K. | 0.520 | 0.433 | – |
| Górnik | 0.484 | 0.404 | – |
| Śląsk | 0.442 | 0.369 | – |
| Motor | 0.440 | 0.367 | – |
| Piast | 0.369 | 0.308 | – |
| Lechia | 0.363 | 0.303 | – |
| GKS | 0.313 | 0.261 | – |
| Stal R. | 0.301 | 0.251 | – |
| Korona | 0.289 | 0.241 | – |
| Miedź | 0.280 | 0.233 | – |
| Ruch | 0.274 | 0.228 | – |
| ŁKS | 0.261 | 0.217 | – |
| Radomiak | 0.255 | 0.213 | – |
| Stal M. | 0.241 | 0.201 | – |
| Wieczysta | 0.209 | 0.175 | – |
| Puszcza | 0.173 | 0.145 | – |
| Wisła P. | 0.172 | 0.143 | – |
| Arka | 0.166 | 0.138 | – |
| Odra | 0.161 | 0.134 | – |
| Nieciecza | 0.160 | 0.134 | – |
| Warta | 0.154 | 0.129 | – |
| Podbeskidzie | 0.119 | 0.099 | – |
| Pogoń S. | 0.117 | 0.097 | – |
| Chrobry | 0.115 | 0.096 | – |
| Polonia W. | 0.113 | 0.094 | – |
| Polonia B. | 0.105 | 0.087 | – |
| Pogoń G. | 0.058 | 0.048 | – |
| Unia | 0.029 | 0.024 | – |

## Value curve (step 3a)

Parameters obtained again from `bestFit(feasibleJointSets(SEARCH_RANGE))`, not copied.
Agreement with the pinned report: **yes**.
Version of the 3a tool: 1.0.0.

## Signing premium (`WOLNY`, free agent)

Dump: `scripts/data/finance-baseline-2026-09-07/signings.csv.gz`, sha256 of the unpacked bytes **6d7bc82be672039a3af5ee1d7d3c7f66612e0f4274acc0d82fe4099bded1ba05**,
rows in the dump: 1356714, `WOLNY` observations: **320597**.

**These are signings, not offers.** The selection is visible and significant:

- policies that did not sign a single free agent: **5** (youngOnly, primeOnly, youngOnlyBuy, primeOnlyBuy, youngBuySellAlways)
- distribution by season: 1: 95217, 2: 68198, 3: 58716, 4: 51472, 5: 46994 – decreasing, because shorter careers end earlier
- OVR quartiles: 71 / 74 / 77, age quartiles: 31 / 32 / 33

Cards rejected by the roster limit leave no row, so the distribution is
conditioned on **two** filters: the policy and the squad capacity. The count 320597 and the medians
74/32 from the baseline note are the same measurement, not proof of no selection.

| policy | signings |
| --- | ---: |
| veteranOnly | 58647 |
| veteranOnlyBuy | 58370 |
| alwaysTake | 53045 |
| stallThenTake | 46603 |
| alwaysHaggle | 35644 |
| depthFirst | 30236 |
| mixed | 28334 |
| analystEdgeBuy | 9718 |

Reference: **the median fee for a player of the same OVR, age and position**,
computed with the 3a curve times the median `KUPNO` price modifier (**1.20**, the median
of `U(0.9; 1.5)`) and a neutral market state. `marketValue` **is not** the median fee –
it becomes one only after multiplying by this modifier.

| quantity | value |
| --- | ---: |
| median reference fee | 0.848 |
| median base wage | 0.168 |
| median `unitShare` = 2×wage/fee | 0.3906 |
| candidate at the **reference** fit | 2.2799 |
| the same fit with equal club weight | 2.2799 |
| overpayment over two seasons / fee | 0.500 |
| within the 0.40–0.60 band of the spec | yes |

Diagnostic without a threshold: over five seasons the overpayment is 1.250
of the fee. The fit horizon is **two seasons**, not the end of the tenure.

**A premium < 2 does not follow from this criterion.** A double wage does not mean an overpayment equal
to the fee, so no limit is imposed here and the result is not clipped.

**The number above is fitted at the reference slope and must not be taken
to activation together with a different slope.** `unitShare` is two seasons of wage against
a fee anchored in real euro – the fee does not move, the wage rides on
the curve, so the premium belongs to the curve it was fitted on. The value for
each slope considered stands in the last column of the option A table;
**the constant for activation is taken from there, not from here.**

## Legacy unit

Aggregation: `pooledMedian` – step 4 must use **the same** definition.

| dump | file | sha256 of the unpacked bytes | rows | income mode |
| --- | --- | --- | ---: | --- |
| control | `scripts/data/finance-baseline-2026-09-07/control.csv` | `ee250dc96a44229eb5a8b032ceb64be0dba107c6571cd74a9badfdf987151efd` | 18000 | finance-control |
| active | `scripts/data/finance-baseline-2026-09-07/active.csv` | `69e7cc611394c4cb52467735ce8b17c117aec91dbfeff4f378f51ddd501085ec` | 234000 | normal |

| component | run | raw median | × historical constant | product |
| --- | --- | ---: | ---: | ---: |
| `kasa` (cash) | finance-control | 3.31 | 5 | 16.55 |
| `wartoscKadryMoj` (value of the squad players signed by the user) | active | 1.9932376574242872 | 2 | 3.9864753148485743 |

The squad value product is **twice the raw median**, not `2 × 1.99`. 1.99 is
a presentational rounding; rebuilding the product from it would give 3.98 and would change
the unit that step 4 is to preserve.

Procedure of step 4: pair a run **of the same type and the same seeds**, compute
the new median and take `new constant = historical product / new median`. With a median
that is zero, negative or unstable **do not divide mechanically** – report that there is no
meaningful conversion. The tolerance thresholds are read from the spec (§5.2: ±5% for the league median,
plus an absolute tolerance in points for clubs close to zero).

## Sensitivity

European corrections marked `estimated`. They change only the **recurring base**;
the wage-fit target reads **total** revenue and stays untouched.

| club | low correction | high correction | base at low | base at high | D at low | D at high |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Śląsk | 6.80 | 7.70 | 38.92 | 38.02 | 17.60 | 17.19 |
| Wisła K. | 5.30 | 6.60 | 44.65 | 43.35 | 17.19 | 17.19 |

Historical places from different tiers were not merged into one artificial table.

## Decisions required before step 4

- **Settled 2026-09-09** by a decision of the product owner: the wage criteria of §4 are replaced by option A with slope 12.00. The tool still reports feasibility alone and does not pick a row – the option A table above is the evidence on which that decision was based.
- **Settled 2026-09-09** (the same document): budget playability is fixed by an absolute floor of 0.75 million game EUR, as an explicit exception to `MAX_BUDGET_SHARE`. The fixed-cost variant is rejected – it is the only one that derives `D` anew and shifts the whole scale.
- **Open:** step 4 must re-measure the money scale on full `finance-control` careers. The identity solved here centres the median of the one-year surplus and is a starting approximation, not the criterion of §12.2.
- **Open:** the criteria of §4 have to be rewritten in the spec together with the activation. Today the spec still states median ≤ 15% and maximum ≤ 30%, marked as unreachable.

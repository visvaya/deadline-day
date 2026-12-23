# The ρ estimator – method, convergence and time budget (2026-08-31)

Task 2 of the ρ study protocol. It decides **what** ρ will be computed with and **how long it will take**, before the estimator is written. All the numbers below come from a benchmark spike allowed by the plan, which reported neither ρ, nor `p`, nor an interval, and did not enter the repository.

The reason why this document exists before the code: the plan demands tens of thousands of full optimisations of a model with ~350 parameters. If one fit cost a minute, chapter 3 of the plan would be unworkable and would have to be redesigned, not discovered after the estimator was written.

## 1. Method: profiling ρ, L-BFGS inside

**An outer loop over ρ, an inner one over the club parameters and `home`.** With ρ fixed the objective function is smooth and unconstrained, and ρ is one-dimensional – so the likelihood profile, which the plan requires anyway for the confidence interval (2.2 point 2), **is a by-product of the fit itself**, not a separate run. This decides the choice: optimising all 347 parameters at once would give the same estimate and would not give a profile curve.

- **inside: L-BFGS** (memory 10) with an **analytical gradient** and **strong Wolfe conditions** in the line search (`c1 = 10⁻⁴`, `c2 = 0,9`, bracketing plus zoom by bisection);
- **outside: golden section** over the interval `ρ ∈ [−0,20; 0,15]` down to a width of `10⁻⁵`, warm-started from the previous point.

**Armijo alone is not enough, and this is a result of measurement, not foresight.** The first version of the spike had backtracking with only the decrease condition. It ended with "convergence" after 29 iterations with a gradient norm of **6,5·10⁻³**, because it exited on the improvement-of-objective criterion, not on the gradient; an attempt to tighten the criterion to `10⁻⁴` did not finish in ten minutes. Without the curvature condition the `(s, y)` pairs are of poor quality, the Hessian approximation breaks down and the tail of convergence stands still. After Wolfe was added, the same fit descends to `3,4·10⁻⁶` in 48 iterations and **97 ms**.

### Constraints

- **`Σ_i atk_{i,s} = 0` per season is built into the objective function, not added as a multiplier.** The parameter vector is free, and the objective function centres attack within a season before it computes λ and μ. The gradient passes through this mapping (`∂/∂raw_k = ∂/∂cent_k − mean`), so the null direction carries no gradient and the optimiser does not wander along it. This corresponds exactly to the requirement in chapter 3 of the plan and is cheaper than a Lagrange multiplier.
- **`τ > 0` for all four low results in every match** is checked in the loop over matches, not only for the observed result. A violation returns `+∞`, which the Wolfe line search treats like any other step that is too large and halves. There is no `NaN` to catch after the fact.

  **That sentence described an intention, not the code, until 2026-08-31.** The likelihood function checked only the actually observed cell, so it accepted points assigning a negative probability to a result that simply did not occur: at `λ = μ = 3` and `ρ = 0,2` we have `τ(0,0) = −0,8`, and a match that ended 2:2 came back with a finite value. An external review caught this, not a test – the test fixture contained low results on which the constraint worked by accident. The consequence of tightening it is that the profile can hit a `ρ` at which the model cannot be fitted; such a `ρ` is reported as infinity, that is **outside the interval**, and counted in the `searchFailures` field. `feasibleRhoRange` does not replace this check, because it is computed once, at one set of parameters, while λ and μ change during the fit.
- **The domain of ρ is limited by the data, not by agreement.** The conditions `1 − λμρ > 0`, `1 + λρ > 0`, `1 + μρ > 0`, `1 − ρ > 0` give `ρ ∈ (max_m(−1/λ_m, −1/μ_m), min_m(1/(λ_mμ_m), 1))`. The starting interval `[−0,20; 0,15]` lies in the middle of what the data allows – 24 inner fits of the golden section passed without a single hit on `+∞`. **The estimator allows both signs of ρ**, in line with chapter 3 of the plan; the restriction to `ρ ≤ 0` belongs to the game's sampler, not to the measurement.

### Convergence criterion and behaviour when it is not met

**`‖∇‖_∞ < 10⁻⁵`, and this is the tightest achievable criterion.** Measured: `10⁻³` → 34 iterations, `10⁻⁴` → 39, `10⁻⁵` → 48 iterations and norm `3,4·10⁻⁶`. At `10⁻⁶` the optimiser **does not converge** – it stops at `3,0·10⁻⁶` and goes no lower. This is the floor of floating-point arithmetic on a sum of 2944 terms, not a defect. A criterion of `10⁻⁶` would be a condition that can never be met, so demanding it would only produce false alarms.

**The criterion scales with the number of matches, because the gradient scales with it.** The above `10⁻⁵` was measured on the pinned window (2944 matches). Each component of the gradient is a sum over matches and its rounding error adds up the same way, so an absolute threshold measured at one data size **is not a threshold** – the estimator was failing on a league four times larger while having the correct answer. So `10⁻⁵ · max(1, matches/2944)` applies.

**Lack of convergence is an error, not a silent value** – but the optimiser's flags must not be confused with the quality of the result. Two of five random starting points reported a line search failure **after** reaching the same objective value as the other three to within `2·10⁻¹¹`. So the rule has two stages. A curvature history built close to the optimum can point in a direction along which the line search cannot go; **the first failure clears the history and repeats the step as steepest descent**. Only a failure with an empty history is a failure: the estimator accepts the result when the gradient norm is below ten times the convergence threshold, and otherwise **throws an exception stating ρ and the norm**. The restart removed all the borderline crashes that had earlier depended on how far the acceptance threshold missed the dataset size. A bootstrap replication that throws is counted and reported, never silently skipped – skipping would shift the distribution of the test statistic.

### Multiple starting points

**Five starts where something is being decided, and the discrepancy recorded.** The measured discrepancy of objective values between five random starting points at `ρ = −0,05` is **at most `2,0·10⁻¹¹`** on a negative log-likelihood of the order of `5·10³`. That is eleven orders of magnitude below the scale at which the likelihood ratio test decides (χ² at `p = 0,01` is 6,63), so the repeatability of the optimum is settled, not assumed. The estimator computes all five, takes the best and **reports the spread**; a spread above `10⁻⁶` is an error, not a curiosity.

**Bootstrap replications and the synthetic datasets of the power analysis get one start, and this is not a deviation.** They warm-start from a fit that has already converged on data of the same shape, which is a stronger start than any of the five random ones. The five starts belong to **that one fit that decides something** – multiplying them over 3500 datasets would only buy a bill five times larger.

The analytical gradient was checked against central differences in six coordinates: the largest relative error is **`2,5·10⁻⁷`**. This test enters `pnpm verify` in task 3.

## 2. External dependency: none

**The optimiser is our own, ~150 lines in `scripts/rho/`.** Reasons, in order of weight:

1. All the subtlety of this problem sits in the curvature condition of the line search – exactly the place a library would hide. Since the first version of the spike fell over precisely there, this part is to be visible and tested, not taken on faith.
2. The analytical gradient is derived from the model anyway; a gradient-free library would be an order of magnitude slower, and a gradient-based one needs the same function anyway.
3. The repo today has not a single runtime dependency in `scripts/`. Adding one for a one-off audit costs an entry in `knip.config.ts`, supply chain surface and a decision to document – for 150 lines that must be tested anyway.

If this decision is ever reversed, it is documented here.

## 3. Wall time budget

Measured on this machine, single-threaded, through `tsx`:

| operation | time |
| --- | ---: |
| one inner fit, cold start, `gtol = 10⁻⁵` | **97 ms** |
| one inner fit, warm start | **62 ms** |
| **one full fit** (ρ profile by golden section, 24 inner fits) | **0,9 s** |
| **one parametric bootstrap replication** (fit under H₀ + full profile) | **1,75 s** |
| **the whole block bootstrap, 2000 replications** (2026-09-01, after separation) | **≈ 2,7 s** |

Hence the whole plan:

| run | replications | time |
| --- | ---: | ---: |
| point estimate + profile curve, ten-season window | – | < 10 s |
| the same, nine-season window | – | < 10 s |
| parametric bootstrap LRT, main window | 5 000 | **146 min** |
| block bootstrap by season, main window | 2 000 | **≈ 3 s** |
| type I error calibration (`ρ = 0`) | 2 000 | 40 min |
| power for `ρ = −0,04 / −0,08 / −0,12` | 3 × 500 | 30 min |
| repeat of LRT and block bootstrap on the nine-season window | 2 000 + 2 000 | 40 min |
| **total** | | **≈ 4,3 h** |

**The block bootstrap stopped being an item in this budget on 2026-09-01.** Its season blocks share no parameter except ρ, so the profile likelihood splits over them and one curve per season serves all replications as weighted sums (`scripts/rho/dixon-coles-blocks.ts`). From 30 minutes it went down to 2,7 s – two orders of magnitude, measured, not estimated.

This has one consequence more important than the time itself. **Measuring the coverage of the block interval, so far unworkable**, now costs about 40 minutes (200 datasets × 4 ρ × 2000 draws). As long as it was unworkable, the choice between the percentile interval, BCa and dropping to 95% had to be made on theory; now it can be made on a number, as the coverage of the profile interval was. So this budget change is a change in what the study can decide, not only in how long it waits.

**The rate of 1,20 s was a measurement from before two changes that raised it** – checking τ for all four low results and retrying from fresh random starts. Both were right, neither was re-measured, and so the estimate of the whole run missed by 46%. Re-measured 2026-09-01 by difference: a hundred extra replications lengthened the run from 35 s to 367 s, that is **1,75 s per replication**. This document itself demands measuring instead of estimating; the rule applies to the document itself too.

Four hours once are acceptable and **do not require parallelisation**. If they did, `node:worker_threads` is the obvious way – the objective function has no shared state beyond the array of matches – but adding it now would be optimisation without need.

**`pnpm audit:rho-power` and `pnpm audit:rho` stand outside `pnpm verify`**, like `pnpm balance` and `pnpm test:e2e`. Only the second-long tests from task 3 sit in the gate.

## 4. Replications, seeds and stopping rule

The plan (2.2) requires stating them **before** running, because "I'll draw another hundred" is a silent degree of freedom. So:

- **The parametric bootstrap draws from the constrained MLE, not from the alternative with ρ set to zero.** Until 2026-08-31 it drew from `params` with ρ set to zero, which is a different model: on the pinned window the constrained fit has a negative log-likelihood smaller by 0,150, and individual λ differ by as much as 0,039. The likelihood ratio test simulates under the null hypothesis **fitted under the null hypothesis** – using nuisance parameters from the alternative shifts the distribution from which `p` is read, and with a statistic lying at the 0,01 threshold that shifts the verdict. So `ProfileFit` carries separate `nullParams`. The same fix applies to the "fit without τ" row in the report.

**A replication that failed is not a replication that came out low.** A failed fit is first **retried from three fresh random starts**; only then does it count as a failure. Quantiles and `p` are then computed against the number **ordered**, not the number surviving, and `p` is reported as an **interval**: the lower end assumes that all failures would have fallen below the observed statistic, the upper end that above. An interval crossing the 0,01 threshold means that the run **decided nothing** and must be repeated. Until 2026-08-31 the code computed from the shorter array, that is it did exactly the omission that this document forbids one paragraph above.

**The replication numbers are those in the table above and are binding.**

- **Seeds are explicit and deterministic**: replication `r` of run `X` gets the seed `BASE_X + r`, where `BASE_LRT = 0x1d3c0de`, `BASE_BLOCK = 0x1d3c0de + 1_000_000`, `BASE_POWER = 0x1d3c0de + 2_000_000`. The same base as in the cost measurement of 2026-08-28, so that the seeds of the whole study can be reproduced from one number. The generator is `src/logic/rng.ts` (Mulberry32), never `Math.random()`.
- **Stopping rule – changed on 2026-09-01 by a decision of the product owner. The original wording stays below, because a protocol whose history cannot be seen is not a protocol.**

  **Original wording (2026-08-31), in force until the change:** `B = 5000` gives the smallest achievable `p` equal to `1/5001` and a Monte Carlo error of `p` near 0,01 equal to 0,0014. If – and only if – `|p̂ − 0,01| < 3 · MC-SE` comes out, that is p̂ falls in the band `0,0058–0,0142`, the LRT run is repeated **once** at `B = 20000` and that second result decides. There is no third attempt, and outside that band there is no first repeat.

  **Wording in force (2026-09-01):** `B = 20000` at once, in one run, without an intermediate stage. The threshold `p < 0,01` and **all other criteria remain unchanged**; only the number of replications changes, and the fact that there is no stage that could raise it.

  **Why.** A fixed `B = 20000` gives higher precision regardless of where `p` falls, and removes the likely repetition of the same first 5000 seeds. At the measured rate of 1,75 s per replication the literal path costs 14,1 h, of which 3,4 h would go to waste in the branch in which escalation happens anyway.

  **What this change is NOT.** It is not equivalent to the original rule: both paths give the same number **only in the branch in which the 5000 run would actually trigger the escalation**. If `p̂` at 5000 fell outside the band, the original rule would stop there and that less precise result would apply. The difference between the paths is therefore real, not only one of time – and goes towards higher precision.

  **When it was made.** Not "before knowing `p`". The statistic `LRT = 6,726` had already been computed for good (it does not depend on the number of replications), and the power run had given an approximate null distribution with a calibrated 99% quantile equal to 6,354 – that is **a strong premise that `p` would fall in the escalation band**. The decision was made before the actual bootstrap, but **after seeing that premise**, and that is how it must be read. It introduces no new degree of freedom, because it does not depend on which side of the threshold `p` eventually falls – but it must not be described as made in ignorance.

  **No third run, in either direction.** If replication failures give an interval `p` crossing 0,01, the result is **unresolved** and there is no further attempt. The tool itself states this (`reportStatus` → `inconclusive`), instead of leaving the judgement to the reader.

## 5. What this document does not decide

It does not decide ρ, its sign, interval or `p` – the spike did not compute them and had no right to. It also does not decide the verdict A–F: that requires the simulation from task 6, not the fit itself.

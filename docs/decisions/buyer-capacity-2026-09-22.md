# Buyer capacity (step 7 of spec 4) – activation measurement

Step 7 of spec 4 connects a buyer to the
`SPRZEDAZ` card: `buyerCapacity` computed in real euros (NBP rate, not the money scale of the game), a domestic buyer capped at
`MAX_INTRA_LEAGUE_FEE = 2,0 mln`, foreign buyers from the tiers of spec 4, and the card price follows from `buyerFactor` instead of from
a random `1,0–1,6` multiplier. This document is the control measurement of the activation – it compares the run from before the change
(baseline run) with the run after it (activation run) on the same 252 000 seed pairs.

## Runs

**Baseline run** – the engine from Task 2 (fixture order by `clubId`), the sales observer from Task 5, the buyer not yet
connected:

```sh
pnpm balance --clubs all --runs 1000 --seed 0x5eed0001 --dump-raw baseline-raw.csv --dump-sales baseline-sales.csv --md baseline.md
```

- commit: `184fc2ada3fb45eaa43ca85b3ed0a3f8cc5c2019` (Task 5: `b1039f0` sales observer without touching state +
  `184fc2a` silencing unused names in the observer type)
- result: 252 000 games, 0 errors, 2420,4 s
- sha256 `baseline-raw.csv`: `410a40b982116668289400dce4102cbcbac7ec3ca9e09a188d3fbd56d50297fb`
- sha256 `baseline-sales.csv`: `be5c8daba8573264700b4ff97865fc1a43ad85f406d46a95c3a363c344ad685b`

**Run after activation** – the same command, on the then uncommitted activation of Task 7, later tied into
commits `85d68a5` (choosing the buyer by what it can afford), `3b5b5a0` (deduplication of the `buyerOrigin` union) and `4a31ace`
(sales fixtures with a buyer):

- result: 252 000 games, 0 errors, 2601,2 s
- sha256 `activation-raw.csv`: `16f12ba4ce148ef1ca0286791ac42d53c5ee1f20079a593e40e0555a0449625f`
- sha256 `activation-sales.csv`: `7e12cf8318040ff953197f1fa7de77adbfce8f8ccafdf4ba81df75767a39cd40`

`pnpm balance:compare` pairing: every `club × policy` cell has the full 1000 pairs, zero dropped seeds.

## Safety brake (threshold: |Δ| > 5 p.p. of title share at the four anchors)

The safety brake of the buyer capacity spec applies only at the four
anchors (Legia, Zagłębie, Wisła Kraków, Wieczysta), in any active policy, for **any** legacy
title.

**Result: the brake passes, at the boundary.** The largest shifts at the anchors:

| club | policy | title | Δ | threshold | result |
| --- | --- | --- | ---: | ---: | --- |
| Legia | alwaysTake | LEGENDA GABINETU | −5,0 p.p. ± 1,08 | 5,0 p.p. | **equal to the threshold, not larger → passes** |
| Wisła K. | stallThenTake | UCZCIWY WYROBNIK | +4,5 p.p. ± 1,38 | 5,0 p.p. | passes |
| Legia | stallThenTake | LEGENDA GABINETU | −4,2 p.p. ± 1,22 | 5,0 p.p. | passes |
| Wieczysta | stallThenTake | CZŁOWIEK, KTÓRY ZRUJNOWAŁ KLUB | +3,2 p.p. ± 0,99 | 5,0 p.p. | passes |
| Zagłębie | alwaysTake | SOLIDNA ROBOTA | −3,1 p.p. ± 1,49 | 5,0 p.p. | passes |

The rule reads: “more than 5 p.p.” stops the work; `−5,0` is exactly the threshold, not above it, so it passes at the
boundary. Do not read this as a comfortable margin – the next closest cell (Wisła K., `stallThenTake`,
`+4,5`) is half a point away from the same threshold.

**Observation outside the anchors, for step 9 (not a gate):** Raków, `youngBuySellAlways`, LEGENDA GABINETU: `−6,5 p.p. ±
0,84` – the only cell in the whole league above 5 p.p. Raków is not an anchor, so the brake does not stop it, but
the joint calibration in step 9 should know it is there.

### Range of legacy shifts at the anchors (`Δ dziedzictwo`, points)

For orientation at step 9 – the full range, not only the extreme cells, over the active policies (without the rows
`alwaysPass`/`analystEdgeBuy`/`depthFirst`/`primeOnlyBuy`/`veteranOnlyBuy`/`youngOnlyBuy`, where the `SPRZEDAZ` card
does appear, but the policy never accepts it, so Δ is a structural zero):

| club | range of Δ legacy |
| --- | --- |
| Legia | −17,93 to −3,47 |
| Wisła K. | −10,22 to −1,18 |
| Wieczysta | −7,82 to −1,60 |
| Zagłębie | −6,50 to −1,44 |

Legacy falls everywhere – the activation moves the realised sale amounts down (see the section on sales below),
so less cash and a weaker `wartoscKadryMoj` go into the legacy formula. This is consistent with §9.2 of spec 4: the activation
was meant to reduce the unexplainable part of the price, not raise its level.

### Distribution of the change in cash and legacy (§8 of the spec: the distribution, not only the median)

The range above is a range of *per-policy medians*; below is a different quantity: the distribution of the difference **on a single
career**, paired `clubId × policy × seed` between `activation-raw.csv` and `baseline-raw.csv` (the dumps pinned
in `scripts/data/buyer-capacity-2026-09-22/`, sha256 in the “Runs” section above). Δ = value after activation minus value
before, on the same seed pair; cash is the `kasa` column, legacy is the `dziedzictwo` column of the raw
`--dump-raw` dump (schema 5). The pool excludes the same six structural-zero policies as the table above – 144 000 paired
careers in total (18 clubs × 8 active policies × 1000 seeds), 8000 for each of the four anchors.

Computed with a one-off script `node delta-quantiles.mjs`, run outside the repo and removed after
the measurement: it loads both CSVs into a map
keyed by `clubId|policy|seed`, drops the rows of the six excluded policies, for every remaining pair computes
`Δ kasa` and `Δ dziedzictwo`, and reports p10/p50/p90 with linear interpolation (R-7) – separately for each anchor and
jointly for the whole league. The table was independently recomputed a second time (Python, the same method) after an error was found in
the cash columns of the first version; the legacy columns agreed.

| pool | n | Δ cash p10 | Δ cash p50 | Δ cash p90 | Δ legacy p10 | Δ legacy p50 | Δ legacy p90 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Legia | 8000 | −1,48 | −0,49 | 0,00 | −28 | −9 | 0 |
| Zagłębie | 8000 | −0,83 | −0,10 | 0,35 | −21 | −2 | 7,1 |
| Wisła K. | 8000 | −0,73 | −0,10 | 0,26 | −18 | −2 | 3 |
| Wieczysta | 8000 | −0,49 | −0,07 | 0,05 | −14 | −1 | 0 |
| league (pool) | 144 000 | −1,12 | −0,15 | 0,30 | −28 | −3 | 4 |

The cash median is negative everywhere (from −0,07 to −0,49 mln per anchor; −0,15 in the league pool) – the activation shifts
the typical career, not only the tail: p10 is negative everywhere (cash falls when a sale actually happens and
the realised amount is lower than before the activation), and p90 is zero only for Legia; for the other anchors and in
the league pool it is slightly positive (Wieczysta 0,05, Wisła K. 0,26, Zagłębie 0,35, league 0,30). The zero p90 (Legia) means
that in at least a tenth of careers Δ is exactly zero – the sale in that career either did not happen, or
the activation did not change its realised amount; a positive p90 for the others means that at those clubs the top decile
of careers actually gains. Legacy repeats the same shape in units of points, in line with the formula, which
reads `kasa` and `wartoscKadryMoj`.

## Sales (the `--dump-sales` observer, all clubs and policies)

- **offers**: median `0,46 → 0,38 mln` (−17%), mean `0,753 → 0,643 mln` (−15%)
- **transactions**: median `0,44 → 0,36 mln`, mean `0,736 → 0,627 mln`
- **foreign share**: offers `0% → 7,7%`, transactions `0% → 7,8%` – before the activation the buyer was always domestic
  (the observer existed, but the buyer did not yet), after the activation a foreign buyer appears where no domestic
  club qualifies for `maxOffer`. The distribution of the foreign share in offers over the active policies (without the six
  excluded above, where the `SPRZEDAZ` card is never accepted), from the local, untracked `scratch/buyer-capacity/sales.md`: Legia
  13,7–15,3%, Zagłębie 3,9–5,5%, Wisła K. 3,1–4,3%, Wieczysta 0,8–2,0% – the richer the player's club, the more expensive its
  squad for sale and the more often the price exceeds the domestic `maxOffer`.

**Sample selection.** The medians of realised amounts are computed on samples selected by the policy and by
rejections (haggling, stalling in negotiations) – single cards are not compared by index between runs,
only distributions of the same quantity in the same seed cohort.

## Shifts as observations for step 9

The joint calibration of handicaps and legacy thresholds (step 9 of spec 4, only after spec 5) should take into account:

- legacy falls at all four anchors after the activation (ranges above) – consistent with the intended drop in sale
  prices, not with a bug;
- Raków, `youngBuySellAlways`, `−6,5 p.p.` on LEGENDA GABINETU is the only cell in the league above the threshold of the
  safety brake, even though Raków is not an anchor – the joint calibration should measure it again on the full model after
  spec 5, not ignore it as noise;
- the median sale offer price fell by approx. 17% and the median realised amount by approx. 18% – these two numbers go into
  the same legacy formula (`wartoscKadryMoj`, `kasa`) as the handicaps, so the calibration of step 9 starts from a lower
  reference point than before this step.

## Artefacts

The compressed `--dump-raw` and `--dump-sales` dumps of both runs are in
`scripts/data/buyer-capacity-2026-09-22/` (under 20 MB each, so all four are committed):

| file | sha256 (gzip) |
| --- | --- |
| `baseline-raw.csv.gz` | `565716486d9ce288b3d80a083adc12a3edf0d0b457b00944fd5bc638c38e3a12` |
| `baseline-sales.csv.gz` | `fbc1af41f41ef6bb5ef8734f9062e8d0bebf0cd0aeec4888f95e380aaa652b4f` |
| `activation-raw.csv.gz` | `cae2d65a02a77bed1165ad7c3cd16012290dedab7c5e95af119d46d0b3eb7bef` |
| `activation-sales.csv.gz` | `2ebf6b587c0fc66ad85ab11f89d9f5847f0a593d2f6f750064875da24e112895` |

Reproduction (unpacks to `<file>.csv` alongside, the sha256 of the uncompressed files is given in the “Runs” section above):

```sh
gunzip -k scripts/data/buyer-capacity-2026-09-22/baseline-raw.csv.gz
gunzip -k scripts/data/buyer-capacity-2026-09-22/baseline-sales.csv.gz
gunzip -k scripts/data/buyer-capacity-2026-09-22/activation-raw.csv.gz
gunzip -k scripts/data/buyer-capacity-2026-09-22/activation-sales.csv.gz
```

Or from scratch, on the indicated commits, with the commands from the “Runs” section. Paired comparison:
`pnpm balance:compare --before baseline-raw.csv --after activation-raw.csv --md compare.md` and
`pnpm balance:sales --before baseline-sales.csv --after activation-sales.csv --md sales.md`.

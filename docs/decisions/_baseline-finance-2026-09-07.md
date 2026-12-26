# Finance baseline before the economy change

A measurement of the old economy, kept so that there is something to compare with after the change.
Nothing here is recalculated – the numbers come solely from the saved dumps.

## What was run

- code commit: `81d611a6c50e2e7c718e7c949aba2339ea4a8d15`
- `ENGINE_REVISION`: `2026-09-07.1`
- dump schema version: `2`
- base seed: `0x5eed0001`, `--runs 1000`
- clubs (18): Legia, Lech, Raków, Jagiellonia, Pogoń, Górnik, Cracovia, Widzew, Śląsk, Piast, Radomiak, Korona, Motor, Zagłębie, Wisła K., Wieczysta, GKS, Wisła P.
- control run (`--finance-control`): alwaysPass
- active run (13 policies): youngOnly, primeOnly, veteranOnly, youngOnlyBuy, primeOnlyBuy, veteranOnlyBuy, youngBuySellAlways, alwaysTake, alwaysHaggle, stallThenTake, depthFirst, analystEdgeBuy, mixed

## Kept artefacts

| file | bytes | sha256 |
| --- | ---: | --- |
| `scripts/data/finance-baseline-2026-09-07/control.csv` | 3344461 | `ee250dc96a44229eb5a8b032ceb64be0dba107c6571cd74a9badfdf987151efd` |
| `scripts/data/finance-baseline-2026-09-07/active.csv` | 48519548 | `69e7cc611394c4cb52467735ce8b17c117aec91dbfeff4f378f51ddd501085ec` |
| `scripts/data/finance-baseline-2026-09-07/signings.csv` | 163409967 | `6d7bc82be672039a3af5ee1d7d3c7f66612e0f4274acc0d82fe4099bded1ba05` |

The repository history holds **only `control.csv.gz`** (0.66 MB) – the dump on which
the cash invariant of spec 4 §5.2 stands. The two large ones (`active.csv.gz` 13.1 MB,
`signings.csv.gz` 23.6 MB) and all the unpacked CSVs are **ignored and kept
locally**: 37 MB in the git history is a permanent cost, paid by every clone, and these
two files are fully reproducible. They thereby follow the precedent of the Grant Thornton reports
(`docs/finance/*.pdf`, 14 MB), which for the same reason never entered the repo.

The hashes in the table above are hashes of the **unpacked** files – `gzip -dc <file>.csv.gz | sha256sum`
reproduces exactly these three checksums. They, and not the presence of a file in the history, are the identity
of this measurement.

### How to reproduce the two large dumps

Required if someone works on a fresh clone and needs the raw rows – for
example for `pnpm balance:scan` or for fitting `WOLNY_WAGE_PREMIUM` (free-agent premium) in step 3 of the spec.

```bash
git checkout 81d611a6c50e2e7c718e7c949aba2339ea4a8d15   # ENGINE_REVISION 2026-09-07.1

pnpm balance -- --runs 1000 --seed 0x5eed0001 --clubs all --policies alwaysPass   --finance-control --dump-raw scripts/data/finance-baseline-2026-09-07/control.csv

pnpm balance -- --runs 1000 --seed 0x5eed0001 --clubs all   --policies youngOnly,primeOnly,veteranOnly,youngOnlyBuy,primeOnlyBuy,veteranOnlyBuy,youngBuySellAlways,alwaysTake,alwaysHaggle,stallThenTake,depthFirst,analystEdgeBuy,mixed   --dump-raw scripts/data/finance-baseline-2026-09-07/active.csv   --dump-signings scripts/data/finance-baseline-2026-09-07/signings.csv

sha256sum scripts/data/finance-baseline-2026-09-07/*.csv   # must match the table above
```

**Reproduction requires that commit**, because step 4 of the spec will change `ENGINE_REVISION`, and with
it the results. The SHA given is the code commit on which the measurement actually ran, and it does not
change with later tidying of the branch. If any checksum does not match,
**the dump is not this baseline** and must not be used for comparison.

Careers: control 18000, active 234000.
Signing observations: 1356714.

## Two scoring invariants

The unit of both is **EUR million**. The product is the component's contribution to the legacy at
today's constants `LEGACY_KASA = 5` and `LEGACY_WARTOSC_KADRY = 2`.

| quantity | run | median | × constant |
| --- | --- | ---: | ---: |
| `kasa` (cash) | control | 3.31 | 16.55 |
| `kasa` | active | 2.49 | 12.45 |
| `wartoscKadryMoj` (value of the squad players signed by the user) | control | 0.00 | 0.00 |
| `wartoscKadryMoj` | active | 1.99 | 3.99 |

The zero in the control row is not missing data: the control run plays only
`alwaysPass`, so it signs nobody and `wartoscKadryMoj` is zero by definition.
The control `kasa` row is what this run exists for – it shows how much a club has
at the end when it has earned neither from a cup nor from a sale.

## Medians per club

Difficulty values: `latwy` = easy, `sredni` = medium, `trudny` = hard.

| club | difficulty | `kasa` control | `kasa` active | `wartoscKadryMoj` control | `wartoscKadryMoj` active |
| --- | --- | ---: | ---: | ---: | ---: |
| Legia | latwy | 4.84 | 4.54 | 0.00 | 2.95 |
| Lech | latwy | -3.39 | 5.30 | 0.00 | 2.95 |
| Raków | latwy | 5.99 | 6.75 | 0.00 | 3.18 |
| Jagiellonia | latwy | 8.02 | 4.70 | 0.00 | 2.66 |
| Pogoń | sredni | 6.88 | 4.60 | 0.00 | 2.59 |
| Górnik | sredni | 4.50 | 5.00 | 0.00 | 2.68 |
| Cracovia | sredni | 1.25 | 1.40 | 0.00 | 1.95 |
| Widzew | sredni | 0.77 | 3.84 | 0.00 | 2.35 |
| Śląsk | sredni | 3.09 | 1.97 | 0.00 | 1.62 |
| Piast | sredni | 2.99 | 1.85 | 0.00 | 1.57 |
| Radomiak | trudny | 2.19 | 1.48 | 0.00 | 1.35 |
| Korona | trudny | 4.05 | 2.38 | 0.00 | 1.95 |
| Motor | trudny | 4.38 | 2.21 | 0.00 | 1.82 |
| Zagłębie | trudny | 1.79 | 0.94 | 0.00 | 1.51 |
| Wisła K. | trudny | 4.03 | 2.09 | 0.00 | 1.81 |
| Wieczysta | trudny | 2.83 | 1.50 | 0.00 | 1.51 |
| GKS | trudny | 3.25 | 2.00 | 0.00 | 1.86 |
| Wisła P. | trudny | 1.73 | 0.77 | 0.00 | 1.48 |

## Fees and wages of signed players, per offer type

From raw observations, not from a quotient of sums. The `KUPNO` (purchase) median covers the whole cross-section
of age, position and OVR – it **is not** the equivalent of a specific free-agent veteran (`WOLNY`, free agent) and must
not be used as a reference for fitting the overpayment. Such a reference, with a fixed
OVR, age and position, is determined only by the next stage.

| type | n | fee | wage | base wage | age | OVR |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| KUPNO | 896782 | 0.32 | 0.134 | 0.134 | 20.0 | 64.0 |
| PANIC | 139335 | 0.62 | 0.106 | 0.106 | 20.0 | 62.0 |
| WOLNY | 320597 | 0.00 | 0.434 | 0.434 | 32.0 | 74.0 |

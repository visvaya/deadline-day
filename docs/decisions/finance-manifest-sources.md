# Financial manifest – source evidence

Evidence behind every number in `src/data/club-finance-profiles.ts` and `src/data/club-finance-sources.ts`.
The manifest is the executable source of truth; this file says **where** each item came from,
from which document and page, and what was rejected and why.

Read before changing any financial number. Do not read it pre-emptively.

**Status: data gate closed 2026-09-08.** The research went in four passes; this document
is organised **around numbers, not around passes**. The chronology and the history of corrections are
in the appendix at the end – where they do not hide the current verdict.

No clubs, league or PZPN were contacted. Obtaining documents directly from them is
a separate step.

## 1. Sources

| Label | Document | Period | Access |
| --- | --- | --- | --- |
| **GT-EKS** | Grant Thornton, „Finansowa Ekstraklasa – kluby PKO BP Ekstraklasy za sezon 2024/2025", 80 pages | 1.07.2024 – 30.06.2025 | [grantthornton.pl](https://grantthornton.pl/wp-content/uploads/2025/09/Finansowa-Ekstraklasa-sezon-2024-2025-Grant-Thornton.pdf), local, outside the repository |
| **GT-1L** | Grant Thornton, „Finansowa pierwsza liga – kluby Betclic 1 Ligi za sezon 2024/2025", 68 pages | 1.07.2024 – 30.06.2025 | [grantthornton.pl](https://grantthornton.pl/wp-content/uploads/2025/10/Fiannsowa-pierwsza-liga-2024-2025-Grant-Thornton.pdf), local, outside the repository |
| **KSW-2025** | Financial statements of KS Wieczysta for 2025 | calendar year 2025 | [kswieczysta.com](https://www.kswieczysta.com/storage/uploaded/sprawozdanie_2025.pdf) |
| **TSP-2025** | Financial statements of TS Podbeskidzie | 1.07.2024 – 30.06.2025 | [tspodbeskidzie.pl](https://tspodbeskidzie.pl/static/upload/store/Sprawozdania2025/SF_TSP_06_2025.pdf) |
| **UEFA-FR** | UEFA financial report 2024/25, printed pages 36–37 | 2024/25 | [editorial.uefa.com](https://editorial.uefa.com/resources/02a1-1fcc539a26d9-78ac6793e755-1000/20260113_enclosure_04_financial_report_2024-25_en.pdf) |
| **UEFA-13/2024** | UEFA circular 13/2024, §2, pp. 8–9 – qualifying round rates | 2024/25 | [editorial.uefa.com](https://editorial.uefa.com/resources/028b-1a7880138a24-7a993e2e33d1-1000/20240322_circular_2024_13_en.pdf) |
| **EKS-RAPORT** | Official Ekstraklasa report 2024/25, p. 39 – split of the pool | 2024/25 | [umpire-esa-images…s3](https://umpire-esa-images-production.s3.eu-central-1.amazonaws.com/de5a136b-59d1-40ce-8b51-c043a004751b/documents/RAPORT_EKSTRAKLASA_2024_25.pdf) |
| **EKS-KOMUNIKAT** | Ekstraklasa announcement of 26.06.2025 – approx. 298 mln PLN in payouts | 2024/25 | [ekstraklasa.org](https://ekstraklasa.org/aktualnosci/wyplaty-z-ekstraklasy-za-sezon-2024-25-przekroczyly-300-mln-zl/) |
| **PZPN-III/53** | PZPN resolution III/53 of 28.03.2024, PDF pp. 111–112 – 27 mln PLN for the I liga | 2024/25 | [pzpn.pl](https://www.pzpn.pl/public/system/files/site_content/635/5971-Sprawozdanie%20z%20posiedzenia%20Zarz%C4%85du%20III.2024.pdf) |
| **PZPN-III/49** | PZPN resolution III/49 of 31.03.2025, PDF p. 191 – training solidarity | 2024/25 | [pzpn.pl](https://www.pzpn.pl/public/system/files/site_content/635/6617-Sprawozdanie%20z%20posiedzenia%20Zarz%C4%85du%20III.2025.pdf) |
| **RSSSF** | Karel Stokkermans, Polish tables 2024/25 (secondary source) | 2024/25 | [rsssf.org](https://www.rsssf.org/tablesp/pol2025.html) |

Both GT reports were read with PyMuPDF 1.27.2.3 from the text layer. The GT-EKS address was verified
**by downloading it and comparing the SHA-256** with the local copy (2026-09-08):
`9822ca7ab7a076628c87c9e16db1a221ad8ccf7ef70be24f6a08f937181a2bae`, 8 443 344 bytes.
Matching `Content-Length` alone would be insufficient – the hash is the evidence. Guessing
the month in the path from the sister report returns 404: this one came out a month earlier.

Unit of the GT tables: mln PLN. UEFA amounts are in EUR and marked as such.

## 2. How GT defines revenue, and why this is a problem

GT-EKS p. 5 divides revenue into four categories (names and quotes translated from Polish):

- **Matchday** – tickets, season tickets, boxes, catering.
- **Commercial** – sponsorship, advertising, non-matchday business, city grants.
- **Transfers** – sale of players including conditional bonuses.
- **Centralised media and marketing rights** – “proceeds resulting from the club's participation
  in the PKO Bank Polski Ekstraklasa **and European cups** […] **proceeds from UEFA**
  resulting from solidarity payments, broadcasting, training, the Pro Junior System”.

The four categories add up to “total revenue”; “revenue from core operations”
is total minus transfers – **still with the centralised rights inside**. This is not yet
`recurringRevenuePln`.

**The fourth category merges three things that the model must separate**: league distribution for
sporting result, equal and market distribution, and UEFA proceeds. The report gives the breakdown only
in the narrative, for a few clubs. All the rest of this document follows from that one sentence.

**Matchday is not uniform either.** For three Ekstraklasa clubs the UEFA money
sits in the centralised rights, but **for Wisła Kraków GT places it inside
matchday** (GT-1L p. 9). The formula “matchday minus Europe” applied to Wisła
would subtract the same money twice.

## 3. Ekstraklasa 2024/25 – reading per club

**The source is the club cards** (GT-EKS pp. 44–78, even pages), not the summary charts. A card
prints the numbers; a chart requires reading by position and has two columns per club. League places
come from the pinned `scripts/data/ekstraklasa-results.csv` – the numbering in the report is
a ranking by revenue and says nothing about the finishing place.

| Club | p. | Total | Transfers | Core | Matchday | Wages | Place | Playable |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Legia Warszawa | 44 | 230,87 | 10,10 | 220,77 | 58,51 | 48% | 5 | yes |
| Lech Poznań | 46 | 145,32 | 37,02 | 108,30 | 31,28 | 52% | 1 | yes |
| Raków Częstochowa | 48 | 142,92 | 76,47 | 66,45 | 2,69 | 50% | 2 | yes |
| Jagiellonia Białystok | 50 | 129,17 | 20,16 | 109,01 | 18,24 | 37% | 3 | yes |
| Pogoń Szczecin | 52 | 78,41 | 4,09 | 74,32 | 18,43 | 55% | 4 | yes |
| Cracovia | 54 | 64,30 | 14,93 | 49,37 | 5,80 | 59% | 6 | yes |
| Widzew Łódź | 56 | 64,10 | 7,11 | 57,00 | 19,60 | 47% | 13 | yes |
| Śląsk Wrocław | 58 | 60,42 | 14,06 | 46,36 | 11,19 | 75% | 17 | yes |
| Górnik Zabrze | 60 | 57,51 | 12,67 | 44,84 | 10,65 | 47% | 9 | yes |
| KGHM Zagłębie Lubin | 62 | 48,07 | 2,08 | 45,98 | 2,17 | 99% | 15 | yes |
| Piast Gliwice | 64 | 41,89 | 7,27 | 34,61 | 1,57 | 73% | 10 | yes |
| Motor Lublin | 66 | 41,35 | 0,00 | 41,35 | 11,66 | 53% | 8 | yes |
| Korona Kielce | 68 | 33,92 | 6,50 | 27,41 | 5,27 | 65% | 11 | yes |
| Lechia Gdańsk | 70 | 33,25 | 0,44 | 32,81 | 7,28 | 75% | 14 | **no** |
| GKS Katowice | 72 | 30,99 | 0,25 | 30,74 | 3,18 | 76% | 7 | yes |
| Radomiak Radom | 74 | 26,60 | 2,39 | 24,22 | 5,45 | 93% | 12 | yes |
| Stal Mielec | 76 | 26,08 | 4,40 | 21,68 | 1,60 | 51% | 16 | **no** |
| Puszcza Niepołomice | 78 | 15,23 | 0,00 | 15,23 | 0,92 | 125% | 18 | **no** |

**Sum check.** The “core” column gives **1050,45 mln PLN** against “for the first time
they exceeded a billion, reaching 1 050 mln zł” (p. 12). The “total” column gives 1270,4 against
1 270 mln reported for the league (p. 8). In every row `total − transfers = core`
to within 10 thousand PLN, that is one rounding unit of the report.

**The asterisk on the wage chart on p. 19 concerns the 2023/2024 column**, not 2024/2025. Motor,
Lechia and GKS played that season in the I liga, so **their earlier** ratio is
not comparable – the current one is. The column above is 2024/25 only.

**The source eighteen is not the game's eighteen.** The “Playable” column says whether the club can
be managed in the game – **not** whether the game knows it. Lechia, Stal Mielec and Puszcza played
in the Ekstraklasa then, and in the game they sit in `FIRST_DIVISION` as the promotion pool and **have records
in the manifest**; Wisła Kraków, Wisła Płock and Wieczysta are playable, but are not in this
report. Percentiles and sums must not be computed “over the game's eighteen”.

## 4. First league 2024/25 – reading per club

GT-1L p. 9 (ranking) and club cards pp. 36–66. **Sixteen clubs, not eighteen**:
the report explicitly omits Bruk-Bet Termalica Nieciecza and Kotwica Kołobrzeg (no data
made available, p. 4). Places from RSSSF; the report's ranking confirms them.

| Club | p. | Total | Transfers | Core | Wages | Place | Playable |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Wisła Kraków | 36 | 50,80 | 0,85 | 49,95 | 58% | 4 | yes |
| Miedź Legnica | 38 | 32,65 | 8,59 | 24,06 | 62% | 5 | yes |
| Stal Rzeszów | 40 | 26,52 | 0,68 | 25,84 | 37% | 12 | yes |
| ŁKS Łódź | 42 | 25,55 | 3,16 | 22,39 | 68% | 11 | yes |
| Ruch Chorzów | 44 | 25,11 | 1,55 | 23,56 | 65% | 10 | yes |
| Arka Gdynia | 46 | 19,39 | 5,14 | 14,26 | 83% | 1 | yes |
| Wisła Płock | 48 | 15,34 | 0,59 | 14,75 | 97% | 3 | yes |
| GKS Tychy | 50 | 13,91 | 0,18 | 13,73 | 95% | 7 | **no** |
| Odra Opole | 52 | 13,90 | 0,09 | 13,81 | 63% | 14 | yes |
| Warta Poznań | 54 | 13,58 | 0,31 | 13,27 | 66% | 17 | yes |
| Górnik Łęczna | 56 | 10,76 | 0,29 | 10,48 | 83% | 9 | **no** |
| Polonia Warszawa | 58 | 10,51 | 0,79 | 9,72 | 129% | 6 | yes |
| Chrobry Głogów | 60 | 10,27 | 0,41 | 9,86 | 84% | 13 | yes |
| Pogoń Siedlce | 62 | 10,09 | 0,07 | 10,02 | 71% | 15 | yes |
| Znicz Pruszków | 64 | 4,97 | 0,12 | 4,86 | 90% | 8 | **no** |
| Stal Stalowa Wola | 66 | 4,66 | 0,19 | 4,47 | 123% | 18 | **no** |

**Sum check.** Total **288,01** against 288,02 (p. 11); transfers **23,01** against 23,01 –
exactly. The 288 mln check concerns the **sixteen clubs of the report**, not the league's eighteen nor
the `FIRST_DIVISION` eighteen.

**Four clubs outside the game stay in the source layer of the manifest.** Without them the sum would no longer
reproduce, that is, the strongest available check would turn into a weaker one.

The distribution that the further estimates refer to: floor 4,66, lower quartile 10,27,
median 13,91 total (13,77 core), upper quartile 25,11, maximum 50,80.

## 5. Pool for league place in the Ekstraklasa: 55,13 mln PLN

EKS-KOMUNIKAT gives approx. **298 mln PLN** of cash payouts for 2024/25, split 50%
equally, 33,5% for the sporting result of the current season and 14% for the historical ranking.

EKS-RAPORT p. 39 breaks the **sporting result** down further:

| Purpose | Share | Amount, mln PLN |
| --- | ---: | ---: |
| **Place in the table** | **18,5%** | **55,13** |
| Four cup participants | 14% | 41,72 |
| Solidarity for relegated clubs | 1% | 2,98 |
| Total sporting result | 33,5% | 99,83 |

The same shares are independently given by
[Lech Poznań, 8.06.2025](https://www.lechpoznan.pl/aktualnosci,2,lider-rankingu-historycznego,45836.html);
the article works with the preliminary pool of 280 mln, not the final 298.

**We subtract only the 18,5%.** The game reproduces the ladder for league place and pays `EUROPEAN_PRIZE_MONEY`
modelled on UEFA payouts, but **has no domestic bonus for qualifying for Europe** nor relegation
solidarity. Those two components stay in the base together with the equal part, the market part and the historical
ranking.

**The shape of the ladder is a reconstruction consistent with the source, not proof of the exact weights.**
The weights `(19 − miejsce)/171` give on the preliminary pool of 280 mln a step of **302 924 PLN**, which agrees
with the “approx. 300 thousand” in the Lech article. But an **affine ladder** with a step of exactly 300 000 PLN
and a payout of 327 778 PLN to the last club sums to the same 51,8 mln, so the approximate
step **does not settle the intercept**. After scaling to 298 mln the steps of the two variants are
322 398 and 319 286 PLN, and the payout for first place differs by approx. 26 thousand PLN (0,5%).
These are two scenarios, not a confidence interval. The 18,5% share remains sourced and the pool of 55,13 mln
does not change; only the shape is uncertain, and on a scale immaterial to the manifest.

The denominator 171 is `18 + 17 + … + 1`. Normalisation is necessary, not cosmetic: the weights alone
do not preserve the pool and give more to clubs lower in the table.

## 6. First league: no component for league place

PZPN-III/53 sets **27 mln PLN** from marketing and television rights for the I liga 2024/25,
leaving the detailed split to the Office of the Secretary General and the PLP Board.

Two independent testimonies say that the split was **equal, independent of place**:
[press report of 15.07.2024](https://www.goal.pl/1-liga/dwa-razy-wiecej-pieniedzy-zmiany-na-zapleczu-elity/)
(1,4–1,6 mln PLN per club in four instalments) and
[PLP president Marcin Janicki, 3.07.2026](https://przegladsportowy.onet.pl/pilka-nozna/1-liga/prezes-plp-marcin-janicki-mowi-o-wyzwaniach-betclic-1-ligi/mj4lvt9),
who separates the central package from the Pro Junior System awards. The arithmetic `27 / 18 = 1,5 mln`
fits within that report. None of these sources is a signed execution table.

**Conclusion: `leaguePrizeRevenuePln = 0` for the whole first league in the source season.**
This closes the question left open in §2.2 of the spec – Wisła Płock's base of 14,75 mln goes through without subtraction.

**The justification is the equal split, not the role of the clubs in the game.** There was once a proposal to
justify this zero by saying that the first-league base only feeds `buyerCapacity` – that is not true:
**Wisła Płock and Wisła Kraków are playable clubs**. The Pro Junior System is not a prize for league
place and must not be zeroed under that name.

Lower levels (II, III liga) have no component for league place at all.

## 7. Europe 2024/25 per club

**The participants were Jagiellonia, Legia, Śląsk and Wisła Kraków.** Not Pogoń Szczecin nor Górnik
Zabrze – that pair once appeared in a note and was an error; a test pins them to zero so that
the mistake does not come back. Wisła started in the Europa League, not in the Conference League. Lists:
[LK](https://www.uefa.com/uefaconferenceleague/history/seasons/2025/clubs/),
[LE](https://es.uefa.com/uefaeuropaleague/history/seasons/2025/clubs/),
[LM](https://www.uefa.com/uefachampionsleague/history/seasons/2025/clubs/).

The key to the solution is an aggregate that the report does not hide (GT-EKS p. 12):

> “Of the 215 mln zł generated from matchday in the last season, as much as **28 mln zł
> (13%)** was provided by Legia Warszawa, Jagiellonia Białystok and Śląsk Wrocław **solely
> thanks to participation in European competitions**.”

| club | UEFA / centralised rights | European matchday | total | status |
| --- | ---: | ---: | ---: | --- |
| Legia | approx. 50,0 (p. 11) | approx. 19,0 (p. 11) | **69,0** | `reported` |
| Jagiellonia | approx. 44,0 (p. 11) | approx. 7,0 (remainder) | **51,0** (p. 11) | `reported` |
| Śląsk | 5,7 (p. 58) | approx. 2,0 (remainder) | **7,7** | `estimated` |
| Wisła Kraków | 5,3 (GT-1L p. 9, within matchday) | undisclosed | **≥ 5,3** | `estimated` |

**Closing check:** `19,0 + 7,0 + 2,0 = 28,0`, exactly the aggregate from p. 12. Three numbers
derived from three different places in the report close its own sum.

**Legia.** Matchday 58,51 mln, “of which almost 19 mln zł from tickets for matches in European
competitions”; centralised rights 76,7 mln, “including nearly 50 mln zł from UEFA”. Check
against UEFA-FR: 10,837 mln EUR × 4,30 = 46,60 mln zł, approx. 3,4 mln less than “nearly 50” –
the difference is on the scale of qualifying round fees, which the league phase table does not cover.

**Jagiellonia.** The report gives the sum directly (“nearly 51 mln zł”), of which “almost 44 mln zł from
UEFA” inside 71 mln of centralised rights; the club's matchday is 18,24 mln. The ticket
component is the remainder `51 − 44 ≈ 7`. Independent check from attendance (pp. 27, 29):
`424 923 − 16 473 × 17 = 144 882` spectators outside the league, at 43–51 zł per fan gives
**6,2–7,4 mln**. UEFA-FR check: 9,582 mln EUR × 4,30 = 41,20 against “almost 44”.

**Śląsk.** The club card gives 5,7 mln of “proceeds for taking part in LK qualifying”; the club's
matchday is 11,19 mln. The ticket component is the remainder `28 − 19 − 7 ≈ 2` and **absorbs the whole
rounding of three approximations** (“almost 19”, “nearly 51”, “28”). Independent check:
`363 264 − 18 825 × 17 = 43 239` spectators outside the league (Polish Cup **and** Europe), at 26 zł per
fan that is 1,12 mln, at European prices up to approx. 1,9. **Range 1,1–2,0**; 2,0 was adopted,
because it closes the report's arithmetic.

**Wisła Kraków.** 5,3 mln from UEFA, classified inside matchday (16,49 mln). European
tickets are not broken out; they are bounded by the whole year-on-year growth of matchday, that is 6,6 mln
(67%), of which 5,3 is UEFA money – the remaining 1,3 also covers record league attendance.
**Range 5,3–6,6**, the lower bound was adopted.

**The rate 4,30 zł/€ serves only the cross-checks.** The GT numbers enter the manifest in PLN,
so the European correction does not depend on the rate. The level of the rate is absorbed anyway by the fitting of the money
scale in §3.4 of the spec; only the differences between clubs matter, and they are invariant to
the rate.

## 8. UEFA outside a campaign: solidarity is not prize money

PZPN-III/49 defines the youth training subsidy: **3,835 mln EUR divided into 1/16 shares**,
excluding participants of the league phases – arithmetically 0,2396875 mln EUR per eligible club.
The resolution does not prove the transfer date nor the recognition in any particular financial statement.

This explains why not taking part in the cups does not prove zero proceeds from UEFA.
**We do not subtract this money**: the game does not credit it a second time. `EUROPEAN_PRIZE_MONEY` pays
for a campaign, not for youth training.

## 9. Clubs without a record in the reports

Six clubs of the game have no row in either of the two reports.

**Wieczysta Kraków** (`estimated`). KSW-2025 shows 37,96 mln of revenue from statutory
activity for a **calendar year**, in a categorisation not comparable with the league report
and without separating first-team wages from inflows from the owner. §2.3 of the spec sets
`recurringRevenuePln = 18,00 mln`, `ownerBudgetPercentile = 0,80`, `wageToRevenueRatio = 0,95`.
The difference of 19,96 mln is a **model correction**, not a booked category – the statement does not
show such a transaction, and calling it an owner payment would be inventing it.
Entered in `oneOffRevenuePln`, with a `note` saying so directly. The club did not play in a reported league,
so `sourceTier = "outside-reported-league"` and place `0`.

**Podbeskidzie Bielsko-Biała** (`official-statement`). TSP-2025, p. 10/29 and note 2.1 on
p. 23/29, checked visually after a local download:

| Income statement item | PLN |
| --- | ---: |
| Sales and equivalent revenue | 4 064 239,43 |
| Other operating revenue | 6 775 069,91 |
| – of which grants | 5 998 144,75 |
| – of which revaluation of non-financial assets | 495 630,28 |
| – of which gain on disposal of non-financial assets | 155 678,63 |
| Financial revenue | 13 436,84 |
| Salaries | 6 889 704,72 |
| Social insurance and other benefits | 341 933,99 |

Sum of the three revenue categories: **10 852 746 PLN**. The revaluation
and the gain on disposal of assets go into `oneOffRevenuePln` (together 651 309) – neither recurs, and the gain on disposal **is not
proven to be transfer revenue**, so it is better to remove it than to name it wrongly. Base: 10 201 437.
The wage ratio is salaries plus insurance against total revenue, for the company, not for
the first team. Grants must not be treated like a capital increase. Note 2.1 splits sales
geographically and does not break out transfers – any gross proceeds hidden in “sales”
would inflate the base, and that is a known limit of this record.

**Nieciecza** (`estimated`). It played in the reported league (2nd place), but did not make data available.
Fallback: **the median of the reported league**, 13,77 mln base plus a median transfer line of 0,50.
The reason why this is not a point from a curve is in section 11. Band: the interquartile range
of the league, `10,27–25,11 mln`.

**Polonia Bytom, Pogoń Grodzisk Mazowiecki, Unia Skierniewice** (`estimated`). None has
a verified statement in the registers checked. On 2026-09-08 the product owner allowed
approximate values: “these are not clubs that are key to the game” (translated).

The estimate is **ordinal placement between two measured anchors**, not
a fit. Upper anchor: Podbeskidzie, the only measured II liga club in the same season
(10,85 mln, 7th place), with the reservation that 6,00 mln of that is grants – so it is the **upper
end of the II liga band**, not its middle. Lower anchor: the floor of the reported I liga (4,66).

| club | level | `totalRevenuePln` | range | justification |
| --- | --- | ---: | ---: | --- |
| Polonia Bytom | II liga, 1st | **9,0** | 6–11 | just below Podbeskidzie; a city of 155 thousand, high attendance, strong brand, no grants of that scale |
| Pogoń Grodzisk | II liga, 2nd | **5,0** | 3,5–7 | at the level of the I liga floor; a town of 32 thousand, no comparable municipal base |
| Unia Skierniewice | III liga gr. I, 1st | **2,5** | 1,5–4 | a level lower, approx. half of the Pogoń estimate |

**Why the range does not change the game's behaviour.** None of the three is playable – they enter
only as the promotion pool, so their base feeds `buyerCapacity` and `buyerFactor`, never
the player's `seasonRevenue`. What matters is the **ordinal position**, because `buyerFactor` is
monotonic in it, and every point of the ranges leaves Polonia below the I liga median, Pogoń in the lower
quartile, and Unia below the floor. An error of ±40% does not move any of them into another band.
**This argument does not carry over to a playable club.**

Rejected as source material:
[Polonia's register record, KRS 0000527357](https://rejestr.io/krs/527357/bytomski-sport-polonia-bytom/sprawozdania/s/4143198)
– it presents the year 2025 and does not allow football to be separated from the company's other areas;
[statement by the Pogoń president of 22.05.2025](https://przegladsportowy.onet.pl/pilka-nozna/1-liga/historyczny-wyczyn-pogoni-grodzisk-mazowiecki-marek-finkowski-wzmocnienia-sa/xe51xmf)
– it is a budget forecast, not 2024/25 revenue. Do not use the finances of supporters' associations.

## 10. Source places and levels

| clubId | Level 2024/25 | Place |
| --- | --- | ---: |
| lks-nieciecza | I liga (Bruk-Bet Termalica) | 2 |
| lechia-gdansk | Ekstraklasa | 14 |
| stal-mielec | Ekstraklasa | 16 |
| puszcza-niepolomice | Ekstraklasa | 18 |
| polonia-bytom | II liga | 1 |
| pogon-grodzisk-mazowiecki | II liga | 2 |
| podbeskidzie-bielsko-biala | II liga | 7 |
| unia-skierniewice | III liga, group I | 1 |

Podbeskidzie's seventh place is confirmed by the
[club history](https://tspodbeskidzie.pl/klub/historia-1/lata-2024-2026); Unia's III liga
title by the [club summary](https://uniaskierniewice.pl/blog/123). This matters, because aggregators
can resolve Podbeskidzie's tie on points with KKS Kalisz wrongly.

**That is why a record has `sourceTier`.** `sourceLeaguePlace` alone lies silently: `1` means “champion
of the II liga” for Polonia Bytom and “champion of the I liga” for Arka Gdynia. No consumer may read
the place without first comparing the levels, and the prize subtraction must take the pool proper to
that level. A III liga champion is not the financial equivalent of an I liga champion,
and 16th place in the Ekstraklasa does not mean 16th in the I liga. **Do not use `strength` in place of
finances.**

## 11. What was rejected and why

**A pool of 96,8 mln as the replaced component.** It added the 14% bonus for the four cup participants,
assuming that the game reproduces it too. It does not: the ladder `(19 − miejsce)/171` is a pure
function of place and corresponds only to the 18,5% component. Splitting 96,8 mln linearly between
18 clubs would subtract the European bonus also from clubs that did not receive it. The correct value
is **55,13 mln**.

**A “place → revenue” curve as a fallback.** The spec envisaged a monotonic fit
of revenue to finishing place. On the sixteen reported I liga clubs:

| quantity | value |
| --- | ---: |
| rank correlation of place and core revenue | **−0,40** |
| explained variance | **12,6%** |
| 95% prediction interval for 2nd place | **−0,6 … 45,5 mln PLN** |

The interval contains impossible values and is wider than the whole league. This is visible without statistics:
the champion Arka Gdynia had 14,26 mln of core revenue, and twelfth-placed Stal Rzeszów 25,84.
When the best conditional predictor is indistinguishable from the unconditional one, the latter is the honest
one – hence the median for Nieciecza. **The ban on using `clubOvr` and `strength` in place of finances
stays in force**: the particular curve was rejected, not the principle that guarded it.

**Regulatory qualifying round rates where the report gives a booked amount.** UEFA-13/2024
gives 0,175 mln EUR per round plus an elimination bonus (0,55 in LK Q3, 0,75 in the LK play-off), which for
Śląsk would give 0,900 mln EUR = 3,87 mln zł. The report gives **5,7 mln**, because the circular states
a minimum without the redistribution of the pool remainder. **The report beats the regulatory estimate everywhere
both exist.** The rates remain as auxiliary material for Legia (0,525 mln EUR),
Jagiellonia (0,525) and Wisła (1,450), where they explain differences against UEFA-FR. Do not add
a champions bonus for Jagiellonia: it applies to a champion that reaches none of the league phases.

**The “Qualifying bonus” heading in UEFA-FR as per-round rates.** It is the 3,170 mln bonus for
qualifying for the league phase. Do not count it twice.

**The split key of the 14% bonus.** The question “equally or by place” is irrelevant, because we do not
subtract this bonus at all.

**“Pogoń Szczecin and Górnik Zabrze played in Europe”.** Not true; an earlier version of the note
contained this error and it was propagated further. A test pins them to zero.

## 12. Known limitations of the manifest

None of the following blocks the next stages, but all are stated in the `note` of the respective
records and must be taken into account when the season of the data is changed.

- **Śląsk's matchday is a remainder** and absorbs the rounding of three approximations; range 1,1–2,0.
- **Wisła Kraków's European tickets are not broken out**; range 5,3–6,6, the lower bound adopted.
- **Podbeskidzie has no gross transfers broken out.**
- **Three II/III liga clubs are estimates** without a document.
- **GT-EKS contradicts itself on the matchday sum**: p. 12 gives 215 mln, p. 28 gives
  211 mln for the same category and season. The manifest uses neither of these sums – the 28 mln aggregate
  stands in its own sentence and does not depend on them.
- **The wage ratios of `estimated` and `official-statement` records are design assumptions or
  medians.** Only `reported` records may be used to fit the wage curve of §3.4 of the spec,
  otherwise the model would learn from its own guesses.
- **Zeros in constructed records are not gaps replaced with zero.** The whole record is
  constructed, so `transferRevenuePln = 0` is a component of it, not a hole.
- **The financial data season is older than the rest of the game.** Finances from 2024/25, club ratings from the current
  snapshot, cups from the allocation for 2026/27. Updating the season requires re-checking
  the classification of proceeds, not only swapping the sums. There is no confirmed date of the next edition.

## Appendix: course of the research

Four passes on 2026-09-07 and 2026-09-08. Recorded, because **the history of corrections is part of
the evidence** – it shows which claim was false when and what disproved it.

| # | What it contributed | What it disproved |
| --- | --- | --- |
| 1 | GT tables of both leagues, category definitions, the 298 mln pool, UEFA rates, payouts of Legia and Jagiellonia | – |
| 2 | the 18,5% share, evidence of the equal split in the I liga, the Podbeskidzie statement, visual check of UEFA | **96,8 mln**; “Pogoń and Górnik in Europe” |
| 3 | recognition that web research will not close the remaining gaps; the rate and the 14% key as irrelevant | two parallel web searches found **no** new source |
| 4 | Europe per club from local PDFs, three estimates, the manifest in code | **the place → revenue curve**; the circular rates for Śląsk |

**Two numbers from the first pass were wrong and the manifest does not use them.** The wage ratios
were then read from the chart on GT-EKS p. 19, which has **two columns per club** – the
2023/2024 column was hit for Lech (51% instead of 52%) and Pogoń (52% instead of 55%). The manifest reads
the club cards, which print one number for the current season. Four small
transfer differences went the same way (Pogoń 4,10 → 4,09, Cracovia 14,94 → 14,93, Górnik 12,68 → 12,67,
Korona 6,51 → 6,50): a bar chart read by position versus the number printed on the card.

This is why this document is **one**, ordered around numbers. The previous
layout – two files, four chronological layers, disproved claims marked with cross-references –
required the reader to go through the whole history to learn what holds now.
For a document read “on demand, before a change” this is exactly the failure mode that must be
avoided. The previous wording of both files is in the git history.

# Sources of foreign buyer tiers (2026-09-22)

Source note for `FOREIGN_CLUBS` (`src/data/foreign-clubs.ts`). Each row gives: the URL and name of the source, the access date, season/period, currency, scope of the entity, information about transfers in revenue, the 2026/27 league status with a URL, and separately the reported fact, the conversion and the justification of the tier. Every URL was opened and confirmed on 2026-09-22. All 24 records have `provenance: "estimated"` in the code – the table below distinguishes which numbers rest on a primary financial statement and which are explicit estimates.

Reference point: Legia Warszawa, revenue 230,87 mln zł (manifest season) = 54,15 mln € at the rate `EUR_PLN_SOURCE_SEASON = 4,2637` (`docs/decisions/finance-manifest-sources.md`, `scripts/data/nbp-eur-2024-07-2025-06.json`). A club below this number does not qualify for the pool (spec 4 §8.1).

Column shorthand: **revenue** is the fact reported by the source (currency and period of the source), **scope** is the club company (e.g. SAD, NV, plc) or a consolidated group, **tr.** says whether the number includes the result on transfers.

## legendarny (4)

### `brighton` – Brighton

- Fact: turnover £222,4 mln (financial year to June 2024, club company, without the result on player transfers as a separate line – transfer profits go into `profit`, not into `turnover`).
- Source: [Kinnaird Sports, financial analysis 2023/24](https://kinnairdsports.com/brighton-and-hove-albion-finances-2023-24-season) (accessed 2026-09-22), confirmed by the club's official account: [brightonandhovealbion.com, Albion's annual accounts](https://www.brightonandhovealbion.com/news/3949063/albions-annual-accounts) (accessed 2026-09-22).
- League 2026/27: Premier League (continuation, the club has been in the Premier League without a break since 2017).
- Purchase from the Ekstraklasa: Moder (Lech Poznań → Brighton, 11 mln €, confirmed by [gol24.pl](https://gol24.pl/transfery-rekordowy-transfer-jakuba-modera-do-brighton-lech-dostanie-11-mln-euro-i-roczne-wypozyczenie/ar/c2-15215028), accessed 2026-09-22); Kozłowski (Pogoń Szczecin → Brighton, disputed fee 8–11 mln €, [transfery.info](https://transfery.info/aktualnosci/szesc-milionow-euro-z-transferu-kacpra-kozlowskiego-zniknelo/242495), accessed 2026-09-22).
- Conversion: £222,4 mln × ~1,17 £/€ ≈ 260 mln €.
- Tier justification: revenue many times above the Legia threshold, two documented purchases from the Ekstraklasa above 10 mln €. `legendarny`.

### `borussia-dortmund` – Borussia Dortmund

- Fact: Umsatz 509,1 mln € (financial year 2023/24, club company, without the result on transfers).
- Source: [BVB Dortmund, official annual report 2023/24, “Revenue trend”](https://report.bvb.de/annual-report/2023-2024/group-management-report/position-of-the-company/revenue-trend.html) (accessed 2026-09-22).
- League 2026/27: Bundesliga (permanent participant for decades).
- Purchase from the Ekstraklasa: none documented.
- Conversion: none, the number is already in euros.
- Tier justification: the highest revenue in the whole pool, almost ten times Legia's. `legendarny`.

### `benfica` – Benfica

- Fact: proveitos operacionais (operating revenue) 179 mln € (financial year 2023/24, SAD Benfica, without the result on transfers – transfers counted separately: 58,4 mln €).
- Source: [Observador, „Benfica SAD apresenta resultados negativos de 31,36 milhões de euros em 2023/24"](https://observador.pt/2024/09/08/benfica-sad-apresenta-resultados-negativos-de-3136-milhoes-de-euros-em-2023-24/) (accessed 2026-09-22), referring to the official statement: [slbenfica.pt, Relatório e Contas Exercício 2023/24](https://www.slbenfica.pt/en-us/agora/noticias/2024/09/09/benfica-sad-relatorio-e-contas-exercicio-2023-24-comunicacao-cmvm).
- League 2026/27: Primeira Liga (permanent participant).
- Purchase from the Ekstraklasa: none documented.
- Conversion: none, the number is already in euros.
- Tier justification: a recognisable European giant, revenue >3x Legia's without transfers. `legendarny`.

### `porto` – Porto

- Fact: receitas operacionais sem transações de atletas 174,5 mln € (financial year 2023/24, SAD FC Porto).
- Source: [Observador, „SAD do FC Porto aprova contas da época 2023/24 com prejuízo de 21 milhões de euros"](https://observador.pt/2024/11/22/sad-do-fc-porto-aprova-contas-da-epoca-2023-24-com-prejuizo-de-21-milhoes-de-euros/) (accessed 2026-09-22).
- League 2026/27: Primeira Liga (permanent participant).
- Purchase from the Ekstraklasa: none documented.
- Conversion: none, the number is already in euros.
- Tier justification: by revenue it stands below Salzburg (183 mln €) and Brugge (165–176 mln €), but by the product owner's decision of 2026-09-22 it enters `legendarny` instead of Wolfsburg because of name recognition (spec 4 §8.1) and regular top-shelf transfers. The only place in the table where recognition decides the tier against the order of revenue.

## bardzo wysoki (8)

### `ajax` – Ajax

- Fact: netto-omzet 152 mln € (financial year 2023/24, AFC Ajax NV, without the result on transfers – omzet is the operating revenue of the club company).
- Source: [AjaxShowtime, „Ajax draait netto-omzet van 152 miljoen euro; daling van 23 procent"](https://www.ajaxshowtime.com/hoofdnieuws/ajax-draait-netto-omzet-van-152-miljoen-euro-daling-van-23-procent) (accessed 2026-09-22), confirmed by the official statement: [ajax.nl, Jaarcijfers AFC Ajax NV 2023/2024](https://www.ajax.nl/artikelen/jaarcijfers-afc-ajax-nv-boekjaar-20232024).
- League 2026/27: Eredivisie (permanent participant).
- Purchase from the Ekstraklasa: none documented.
- Conversion: none, the number is already in euros.
- Tier justification: revenue ~3x Legia's, a club recognisable at the European top. `bardzo wysoki`.

### `psv` – PSV

- Fact: omzet over 152 mln € (financial year 2023/24, PSV NV, championship season).
- Source: [VI.nl, „Jaarcijfers PSV: kampioensjaar 2023/24 is ook financieel succes"](https://www.vi.nl/nieuws/jaarcijfers-psv-kampioensjaar-202324-is-ook-financieel-succes) (accessed 2026-09-22). One of the secondary articles found (ESPN.nl) gives a different number, 170 mln €, which is why the number in the code keeps the `≈` symbol.
- League 2026/27: Eredivisie (permanent participant).
- Purchase from the Ekstraklasa: none documented.
- Conversion: none, the number is already in euros.
- Tier justification: revenue on the order of Ajax's, championship season. `bardzo wysoki`.

### `feyenoord` – Feyenoord

- Fact: omzet 125,7 mln € (financial year 2023/24, Feyenoord NV, with the result on transfers – sales including Kökçü for 25 mln € to Benfica).
- Source: [FCUpdate.nl, „Feyenoord schrijft zwarte cijfers"](https://www.fcupdate.nl/voetbalnieuws/2024/10/feyenoord-schrijft-zwarte-cijfers-slechts-een-keer-hogere-nettowinst-dan-over-boekjaar-2023-24) (accessed 2026-09-22).
- League 2026/27: Eredivisie (permanent participant).
- Purchase from the Ekstraklasa: none documented.
- Conversion: none, the number is already in euros.
- Tier justification: the return to the Champions League lifted revenue, with transfers >2x Legia's. `bardzo wysoki`.

### `celtic` – Celtic

- Fact: revenue £124,6 mln (financial year to June 2024, Celtic plc, without the result on transfers – a separate line of profit before tax).
- Source: [Celtic FC, official statement “Celtic plc annual results for year ended June 30, 2024”](https://www.celticfc.com/news/2024/september/16/celtic-plc-annual-results-for-year-ended-june-30--2024/) (accessed 2026-09-22).
- League 2026/27: Scottish Premiership (permanent participant, the dominant club of the league).
- Purchase from the Ekstraklasa: Nawrocki (Legia Warszawa → Celtic, approx. 5 mln €, £4,3 mln, [Sky Sports](https://www.skysports.com/football/news/12040/12927028/maik-nawrocki-celtic-sign-polish-defender-on-five-year-deal), accessed 2026-09-22; the player is called Maik Nawrocki, not Bartosz – a correction of an earlier draft).
- Conversion: £124,6 mln × ~1,17 £/€ ≈ 146 mln €.
- Tier justification: the dominant club of its league, a documented purchase from the Ekstraklasa. `bardzo wysoki`.

### `club-brugge` – Brugge

- Fact: total operating revenue 165 mln € (financial year 2023/24, Club Brugge NV).
- Source: [Made-in.be, „Het bedrijf Club Brugge boert uitstekend"](https://www.made-in.be/west-vlaanderen/het-bedrijf-club-brugge-boert-uitstekend/) (accessed 2026-09-22). The design spec of 2026-09-22 quotes 176 mln €; the source found in this verification gives 165 mln € for the same financial year – a discrepancy of approx. 6%, immaterial for the tier.
- League 2026/27: Belgian Pro League (permanent participant).
- Purchase from the Ekstraklasa: Skóraś (Lech Poznań → Brugge, 6 mln €, [FotMob/soccerway](https://www.fotmob.com/players/954190/michal-skoras) and confirmation of the fee by multiple secondary sources, accessed 2026-09-22).
- Conversion: none, the number is already in euros.
- Tier justification: revenue >3x Legia's, a documented purchase from the Ekstraklasa. `bardzo wysoki`.

### `red-bull-salzburg` – Salzburg

- Fact: Umsatz 182,59 mln € (financial year 2023/24, FC Red Bull Salzburg).
- Source: [Salzburg24.at, „So viele Millionen Euro setzen Bullen um"](https://www.salzburg24.at/sport/fussball/bundesliga/red-bull-salzburg-so-viele-millionen-euro-setzen-bullen-um-113305420) (accessed 2026-09-22).
- League 2026/27: Austrian Bundesliga (the dominant club of the league).
- Purchase from the Ekstraklasa: Piątkowski (Raków Częstochowa → Salzburg, approx. 5–6 mln €, [Dziennik Zachodni](https://dziennikzachodni.pl/rakow-dostanie-miliony-euro-transfer-kamila-piatkowskiego-do-red-bull-salzburg/ar/c2-15418979), accessed 2026-09-22; the player is Kamil, not Jakub Piątkowski – a correction).
- Conversion: none, the number is already in euros.
- Tier justification: revenue >3x Legia's, domestic dominance, a documented purchase. `bardzo wysoki`.

### `rc-lens` – Lens

- Fact: chiffre d'affaires 144,5 mln € (financial year 2023/24, RC Lens, without the result on transfers – a club record thanks to the Champions League).
- Source: [Allezlens.fr, financial analysis of RC Lens 2020-2026](https://allezlens.fr/masse-salariale-sabree-et-cadres-vendus-la-face-cachee-du-nouveau-plan-dausterite-du-rc-lens/) (accessed 2026-09-22).
- League 2026/27: Ligue 1 (permanent participant).
- Purchase from the Ekstraklasa: none documented.
- Conversion: none, the number is already in euros.
- Tier justification: record revenue >2,5x Legia's thanks to a European season. `bardzo wysoki`.

### `besiktas` – Beşiktaş

- Fact: **estimated** – no comparable financial statement in euros was found in this verification or in the earlier spec. Instead of revenue, the tier rests on three documented transfers: Muci (Legia Warszawa → Beşiktaş, 10 mln €, [Wikipedia/TransferFeed, confirmed by multiple secondary sources](https://www.transferfeed.com/transfers/ernest-muci-besiktas-legia-warszawa/12358764), accessed 2026-09-22), Kökçü (Benfica → Beşiktaş, 25 mln € fixed + up to 5 mln variable, announced July 2025, [slbenfica.pt, official statement](https://www.slbenfica.pt/en-us/agora/noticias/2025/07/13/futebol-benfica-kokcu-transferencia-besiktas), confirmed by fetching the page 2026-09-22), Trossard (Arsenal → Beşiktaş, 18 mln €, July 2026, [anews.com.tr](https://www.anews.com.tr/sport/2026/07/15/besiktas-sign-winger-leandro-trossard-from-arsenal), accessed 2026-09-22).
- League 2026/27: Süper Lig (permanent participant).
- Conversion: not applicable (no revenue number).
- Tier justification: three transfers in the range of 10–25 mln € within two years are unusual for a club in the `wysoki` tier (maxSpend 7 mln €); `bardzo wysoki` (maxSpend 9 mln €) is the lowest tier consistent with these amounts without reaching for `legendarny`. Product owner's decision 2026-09-22, the range explicitly estimated.

## wysoki (12)

### `bologna` – Bologna

- Fact: ricavi netti da plusvalenze 103,8 mln € (financial year 2023/24, Bologna FC 1909, without the result on transfers).
- Source: [SocialMediaSoccer.com, „Il Bologna chiuderà il bilancio 2023-2024 in rosso di 10 milioni di euro"](https://www.socialmediasoccer.com/it/articolo/il-bologna-chiudera-il-bilancio-2023-2024-in-rosso-di-10-milioni-di-euro.html) (accessed 2026-09-22).
- League 2026/27: Serie A (permanent participant, plays in the Champions League).
- Purchase from the Ekstraklasa: Urbański (Lechia Gdańsk → Bologna, loan with an obligation to buy, February 2021, fee undisclosed, [Gol24](https://gol24.pl/transfery-kacper-urbanski-pilkarzem-bolonii-do-wloch-przeniosl-sie-z-lechii-gdansk/ar/c2-15418453), accessed 2026-09-22; the player is Kacper, not Jan Urbański – a correction).
- Conversion: none, the number is already in euros.
- Tier justification: revenue ~2x Legia's, a club in the Champions League, but below the `bardzo wysoki` threshold. `wysoki`.

### `udinese` – Udinese

- Fact: valore della produzione 120 mln € (financial year 2023/24, Udinese Calcio, with the result on transfers).
- Source: [Calcio e Finanza, „Udinese, ricavi a 120 milioni e rosso di 11 milioni nel 2023/24"](https://www.calcioefinanza.it/2024/11/21/bilancio-udinese-2024-ricavi-e-costi/) (accessed 2026-09-22).
- League 2026/27: Serie A (permanent participant).
- Purchase from the Ekstraklasa: none documented.
- Conversion: none, the number is already in euros.
- Tier justification: revenue >2x Legia's, below `bardzo wysoki`. `wysoki`.

### `lecce` – Lecce

- Fact: ricavi 85,3 mln € (financial year 2023/24, U.S. Lecce, with the result on transfers – 24,2 mln € of plusvalenze).
- Source: [SalentoSport.net, „Bilancio 2023/24: ricavi e costi in crescita"](https://www.salentosport.net/lecce-news/bilancio-2023-24-ricavi-costi-crescita-aumentano-utili-diminuiscono-debiti-covid/) (accessed 2026-09-22).
- League 2026/27: Serie A (permanent participant).
- Purchase from the Ekstraklasa: Marchwiński (Lech Poznań → Lecce, 3 mln € + bonuses, July 2024, [Wikipedia/footboom1.com](https://www.footboom1.com/en/news/football/2313181-lecce-to-lose-filip-marchwinski-due-to-cruciate-ligament-and-meniscus-injury), accessed 2026-09-22).
- Conversion: none, the number is already in euros.
- Tier justification: revenue >50% above Legia's, a documented purchase from the Ekstraklasa. `wysoki`.

### `genoa` – Genoa

- Fact: valore della produzione (consolidated group) 120,7 mln € (calendar year 2023, Gruppo Genoa CFC SpA, with the result on transfers).
- Source: [Calcio e Finanza, „Genoa, nel 2023 bilancio in rosso: da 777 Partners già 130 milioni"](https://www.calcioefinanza.it/2024/04/21/genoa-bilancio-2023-ricavi-costi-risultato-netto/) (accessed 2026-09-22), official document: [genoacfc.it, Bilancio Consolidato al 31/12/2023](https://genoacfc.it/wp-content/uploads/2024/05/Fascicolo-Bilancio-Gruppo-Genoa-CFC-31.12.2023.pdf).
- League 2026/27: Serie A (permanent participant).
- Purchase from the Ekstraklasa: none documented.
- Conversion: none, the number is already in euros. Calendar year 2023 (not season 2023/24) – the closest available.
- Tier justification: revenue >2x Legia's, below `bardzo wysoki`. `wysoki`.

### `augsburg` – Augsburg

- Fact: Umsatz 108,8 mln € (financial year 2023/24, FC Augsburg, club record).
- Source: [Kicker.de, „FC Augsburg: Rekordumsatz, aber 7,2 Millionen Euro Verlust"](https://www.kicker.de/fc-augsburg-rekordumsatz-aber-7-2-millionen-euro-verlust-1059473/artikel) (accessed 2026-09-22).
- League 2026/27: Bundesliga (permanent participant).
- Purchase from the Ekstraklasa: none documented.
- Conversion: none, the number is already in euros.
- Tier justification: revenue >2x Legia's, above 100 mln € for the first time. `wysoki`.

### `mainz-05` – Mainz

- Fact: total revenue 121,8 mln € (financial year 2023/24, 1. FSV Mainz 05).
- Source: [Mainz05.de, „1. FSV Mainz 05 - Kennzahlen: Hervorragende wirtschaftliche Situation"](https://www.mainz05.de/News/Kennzahlen-Hervorragende-wirtschaftliche-Situation) (accessed 2026-09-22).
- League 2026/27: Bundesliga (permanent participant).
- Purchase from the Ekstraklasa: none documented.
- Conversion: none, the number is already in euros.
- Tier justification: revenue >2x Legia's, below `bardzo wysoki`. `wysoki`.

### `stade-rennais` – Rennes

- Fact: **estimated** – no unambiguous revenue number for the 2023/24 financial year was found in this verification; the wage bill (116,2 mln € in 2022/23) and revenue of the 2022/23 season (a similar order of magnitude) were available. The range 100–120 mln € was adopted as an estimate consistent with the order of magnitude of neighbouring Ligue 1 clubs in a similar position.
- Source (secondary lead, not a financial statement): [Stade Rennais Online, „DNCG: les comptes 2022-2023 du Stade rennais publiés"](https://www.stade-rennais-online.com/DNCG-les-comptes-2022-2023-du-Stade-rennais-publies.html) (accessed 2026-09-22).
- League 2026/27: Ligue 1 (permanent participant).
- Purchase from the Ekstraklasa: none documented.
- Conversion: not applicable.
- Tier justification: an order of magnitude above Legia, but below the clubs with confirmed revenue >140 mln €. `wysoki`, explicitly `estimated` with a range.

### `krc-genk` – Genk

- Fact: recordomzet 92,7 mln € (financial year 2023/24, KRC Genk, with the result on transfers – 46 mln € from transfers).
- Source: [KRC Genk, official statement „KRC Genk rondt kaap van 100 miljoen omzet"](https://www.krcgenk.be/nl/nieuws/6134/krc-genk-rondt-kaap-van-100-miljoen-omzet-en-realiseert-3-7-miljoen-euro-winst) (accessed 2026-09-22).
- League 2026/27: Belgian Pro League (permanent participant).
- Purchase from the Ekstraklasa: none – Skóraś moved from Lech to Brugge, not to Genk (a correction of an earlier assumption).
- Conversion: none, the number is already in euros.
- Tier justification: revenue >70% above Legia's, below `bardzo wysoki`. `wysoki`.

### `fc-kobenhavn` – Kopenhaga

- Fact: nettoomsætning (football division) 925 mln DKK (calendar year 2023, F.C. København A/S).
- Source: [Bold.dk, „FCK gav kæmpe overskud på 167,8 millioner"](https://bold.dk/fodbold/klubber/fc-koebenhavn/nyheder/fck-gav-kaempe-overskud-paa-1678-millioner) (accessed 2026-09-22).
- League 2026/27: Danish Superliga (permanent participant, the dominant club).
- Purchase from the Ekstraklasa: none documented.
- Conversion: 925 mln DKK / ~7,46 DKK/€ ≈ 124 mln €.
- Tier justification: revenue >2x Legia's after conversion. `wysoki`.

### `norwich-city` – Norwich

- Fact: revenue £73 mln (financial year 2023/24, Norwich City FC, without the result on transfers – a separate line of losses before tax).
- Source: [The Pink Un, “Norwich City: Canaries annual accounts for 2023/24 released”](https://www.pinkun.com/sport/norwich-city/24658052.norwich-city-canaries-annual-accounts-2023-24-released/) (accessed 2026-09-22).
- League 2026/27: **Championship** – confirmed by [canaries.co.uk, “Fixtures released for 2026/27 Championship season”](https://canaries.co.uk/content/fixtures-released-for-2026-27-championship-season) (accessed 2026-09-22, page fetched): “Norwich City's Sky Bet Championship campaign for the 2026/27 season begins at home to West Bromwich Albion”.
- Purchase from the Ekstraklasa: Crnac (Raków Częstochowa → Norwich, 11 mln €, August 2024, [FootballLeagueWorld.co.uk](https://footballleagueworld.co.uk/norwich-city-set-to-sign-rakow-ante-crnac/) and [Dziennik Zachodni](https://dziennikzachodni.pl/rekordowy-transfer-rakowa-czestochowa-sfinalizowany-crnac-przenosi-sie-do-anglii/ar/c2-18758891), accessed 2026-09-22).
- Conversion: £73 mln × ~1,17 £/€ ≈ 86 mln €.
- Tier justification: **second-tier rule** – `topFlight: false` (Championship in 2026/27), so the tier is capped at `wysoki` regardless of revenue and despite an 11 mln € purchase above the `maxSpend` of the `wysoki` tier (7 mln €). A Championship club paying beyond its revenue is a departure, not a pattern (spec §4.2), so it gets no exception that raises the tier.

### `cagliari` – Cagliari

- Fact: ricavi totali 78,6 mln € (financial year 2023/24, Cagliari Calcio, with the result on transfers).
- Source: [Centotrentuno.com, „Bilancio Cagliari: dagli acquisti a Marin, i dettagli su costi e ricavi del 2023-24"](https://centotrentuno.com/focus/bilancio-cagliari-dagli-acquisti-a-marin-i-dettagli-su-costi-e-ricavi-del-2023-24/) (accessed 2026-09-22).
- League 2026/27: Serie A (permanent participant).
- Purchase from the Ekstraklasa: Walukiewicz (Pogoń Szczecin → Cagliari, approx. 4 mln €, January 2019, [Radio Szczecin](https://radioszczecin.pl/1,383135,rekordowy-transfer-w-historii-pogoni-walukiewicz), accessed 2026-09-22; the player is Sebastian, not Kamil Walukiewicz – a correction).
- Conversion: none, the number is already in euros.
- Tier justification: revenue >40% above Legia's, a documented purchase from the Ekstraklasa. `wysoki`.

### `vfl-wolfsburg` – Wolfsburg

- Fact: revenue on the order of 200+ mln € in the Bundesliga in previous seasons; the exact number for 2023/24 unavailable in this verification (paid sources – Statista, DFL Economic Report). **estimated** for the exact amount, but the order of magnitude (Bundesliga, a club with a history of revenue >150 mln €) is undisputed.
- Source (league fact): [Washington Post, “Wolfsburg relegated from Bundesliga after playoff defeat in Paderborn”](https://www.washingtonpost.com/sports/soccer/2026/05/25/wolfsburg-paderborn-relegated-promoted-bundesliga-playoff/5121ddf4-587e-11f1-8a9d-afb1148204e1_story.html) and [Bundesliga.com, “Wolfsburg relegated from the Bundesliga after 29 seasons in top flight”](https://www.bundesliga.com/en/bundesliga/news/wolfsburg-relegated-second-division-de-bruyne-dzeko-grafite-37361), both confirmed by web search 2026-09-22: the play-off against Paderborn lost on 25 May 2026, relegation to the 2. Bundesliga for the 2026/27 season.
- League 2026/27: **2. Bundesliga** (relegation).
- Purchase from the Ekstraklasa: Kamiński (Lech Poznań → Wolfsburg, 10 mln €, January 2022, [Sportowy24.pl](https://sportowy24.pl/transfery-jakub-kaminski-sprzedany-do-vfl-wolfsburg-lech-poznan-zarobi-okolo-10-mln-euro/gh/c2-15989965), accessed 2026-09-22); Białek (Zagłębie Lubin → Wolfsburg, 5 mln €, 2020, [Transfery.info](https://transfery.info/aktualnosci/oficjalnie-bartosz-bialek-w-wolfsburgu-rekord-transferowy-zaglebia-lubin/139255), accessed 2026-09-22; the player is Bartosz, not Kamil Białek – a correction).
- Conversion: not applicable (no exact number for 2023/24).
- Tier justification: **second-tier rule** – `topFlight: false` (2. Bundesliga in 2026/27) caps the tier at `wysoki` regardless of the historical revenue in the Bundesliga. It stays in the pool because it is a documented, two-time buyer from the Ekstraklasa.

## Source gate summary

All 24 clubs have a confirmed league status for 2026/27 and at least one revenue source (or, for `besiktas` and partly `vfl-wolfsburg`, a documented transfer history replacing revenue in euros). Two records (`stade-rennais`, `besiktas`) are explicitly estimated with a range and an explanation, in line with the rule of the spec – lack of evidence became neither zero nor a certain number. No club had to be replaced by another because its tier could not be defended; the gate of Task 3 is met without a block.

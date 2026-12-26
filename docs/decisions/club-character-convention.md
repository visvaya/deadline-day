# Convention for club `character` descriptions

**Status: decision of the product owner of 2026-09-11.** This document is the source of truth for the short club descriptions on the club selection screen. Numbers and sporting order are not fixed here – they come from the active game snapshot – but the way of writing and the current wording are versioned.

## Why `character` exists

The six numbers on the screen let the player compare clubs, but do not by themselves add up to an offer to run a team. `character` does only this: in one sentence it joins the sporting state, the financial situation and – when it matters – the lasting context of the real club. It does not rate difficulty and creates no new mechanic.

## Pattern

```text
[sporting quality or profile] + [financial situation] + [optional lasting context]
```

Every sentence meets all of these rules:

1. It has one sporting phrase and one financial phrase; the third component is optional.
2. It aims at `70–125` characters and is no more than one sentence.
3. Sport follows from `initialClubProjection()` or from comparing `attack` and `defence` in the active `TEAM_RATINGS`.
4. Finances follow from game quantities: `scaledRecurringRevenue`, `projectedTransferBudgetChange` or `projectedWageShare`. The historical `wageToRevenueRatio` from the report does not describe the generated squad and cannot justify the text.
5. The lasting context may concern a championship, a promotion, participation in Europe or the ownership model. It does not use form after a few rounds or transfer rumours.
6. The sentence gives no exact place, points or amount, because those stand next to it and may go stale. The name of a competition is allowed.
7. It does not use the labels `łatwy` (easy), `średni` (medium), `trudny` (hard) or a synonym that is a designer's verdict.
8. It does not ascribe to the club a strategy the game does not model. In particular, historical transfer income does not mean the club will sell footballers on behalf of the person playing.
9. A fact about an owner or sponsor may describe money already put into the current squad. It promises additional starting cash only when the active budget formula has an explicit, binding `backerSupportFloor`. The floor works only when a career is created; it is not a yearly transfer.
10. After a change to `TEAM_RATINGS`, cups, finances or the reinvestment formula, all eighteen sentences go through a new audit, even if the data diff touched only one club.

The code does not generate text from thresholds. A test checks the form of the sentence, forbidden words and the agreement of the direction of the basic claims with the current ranks and projection signs. The editorial judgement remains explicit.

### Vocabulary for the strength of the balance

Words about the balance do not depend on the absolute amount. The test computes the pre-season operating margin without
transfers and cups:

```text
operatingMargin = projectedSeasonBalanceWithoutTransfersAndCups / scaledRecurringRevenue
```

- `|operatingMargin| < 0.10` – „bilans bliski zera” (balance close to zero);
- `0.10..0.25` on the appropriate side of zero – a „lekki” (slight) or „umiarkowany” (moderate) deficit/surplus;
- above `0.25` – a „znaczny” (considerable) or „głęboki” (deep) deficit/surplus;
- „najgłębszy” (deepest), „największy” (largest) and similar superlatives require an extreme rank among all eighteen.

`BOARD_REINVESTMENT_RATE` changes the part of the balance passed to the transfer budget, but does not change
the assessment of the club's operating health. This way the vocabulary does not change meaning only because the board
keeps a larger part of the result outside the transfer budget.

## Current descriptions

The descriptions are quoted in Polish, as the game shows them to the player.

| `clubId` | `character` |
| --- | --- |
| `legia-warszawa` | Największe przychody ligi dają ogromny margines finansowy, choć kadra jest prognozowana tylko do walki o czołówkę. |
| `lech-poznan` | Najmocniejsza kadra, zdrowa nadwyżka i obrona mistrzostwa połączona z eliminacjami Ligi Mistrzów. |
| `rakow-czestochowa` | Kadra na walkę o tytuł i stabilne finanse, do tego eliminacje Ligi Konferencji. |
| `jagiellonia-bialystok` | Kadra górnej połowy, zdrowy bilans i start w eliminacjach Ligi Europy. |
| `pogon-szczecin` | Kadra na górną połowę i wysokie przychody zostawiają duży margines na przebudowę. |
| `gornik-zabrze` | Mocna kadra i eliminacje Ligi Mistrzów przy skromnym przychodzie i lekkim deficycie. |
| `cracovia` | Solidna obrona i bilans bliski zera wymagają ostrożności u progu nowej ery prywatnego właściciela. |
| `widzew-lodz` | Pieniądze właściciela zbudowały kadrę na podium, a własne przychody są w górnej połowie ligi. |
| `slask-wroclaw` | Kadra do walki o utrzymanie i bilans bliski zera w miejskim klubie po szybkim powrocie. |
| `piast-gliwice` | Słaba kadra, zwłaszcza w obronie, i lekki deficyt to wyzwanie dla klubu pod miejską kontrolą. |
| `radomiak-radom` | Najniższa prognoza sportowa i znaczny deficyt przy jednym z najniższych przychodów ligi. |
| `korona-kielce` | Nowy właściciel już wzmocnił kadrę środka tabeli, lecz niski przychód zostawia znaczny deficyt. |
| `motor-lublin` | Wyrównana kadra i bilans bliski zera, przy właścicielu budującym klub bez finansowej szarży. |
| `zaglebie-lubin` | Słaby atak i bilans bliski zera mimo przychodu z górnej połowy oraz stabilnego zaplecza KGHM. |
| `wisla-krakow` | Ofensywny profil, słaba obrona i niewielka nadwyżka w sezonie powrotu do Ekstraklasy. |
| `wieczysta-krakow` | Pieniądze głównego sponsora zbudowały kosztowną kadrę; niski przychód i niedojrzałe zaplecze tworzą deficyt. |
| `gks-katowice` | Kadra środka tabeli ma znaczny deficyt, który może zmniejszyć udana kampania w Lidze Konferencji. |
| `wisla-plock` | Niezła obrona, lecz najniższy przychód i najgłębszy deficyt mimo miejskiego właściciela oraz ORLENU i Budmatu. |

## Basis and limitations

The sporting and financial layer of the table above was checked on 2026-09-11 against `TEAM_RATINGS`, `initialClubBudget`, `scaledRecurringRevenue` and the analytical wage projection of the generator. After the activation of §3.5–3.6 of the finance spec, the check has to be repeated on `projectedTransferBudgetChange`; a sentence that a new sign or rank contradicts must not be kept.

The full, dated audit of the ownership model and financial meaning for each club is
in `docs/decisions/club-owner-finance-context-2026-09-11.md`. It separates the current real state,
the historical manifest numbers and the mechanics of the one-off floor. Only Widzew, Wieczysta and Korona
enter the measurement of `backerSupportFloor`; Motor is the control of a restrained owner without a floor.
The remaining context is editorial and does not change the economy.

The 2026/27 cups and the season context of promotions come from the pinned snapshots of the source season. GKS's campaign is a chance to improve the budget, not revenue added to the comparative
pre-season forecast.

If the source of a lasting piece of trivia disappears or becomes outdated, the third component of the sentence is removed. It is not replaced with a weaker rumour.

The repeat audit of 2026-09-14 confronted all eighteen sentences with the activated economy –
`projectedTransferBudgetChange`, `projectedSeasonBalance` and `scaledRecurringRevenue` – instead of
the state before the activation of 2026-09-11. One sentence turned out to be false: Górnik Zabrze spoke of a
„zdrowy bilans” (healthy balance), while the projection gives an operating margin of −13,9% of revenue: a slight deficit,
not health or a surplus. The sentence was corrected to „lekki deficyt” (slight deficit), keeping the rest of
the structure and vocabulary. The measurement confirmed the other seventeen sentences as consistent with the data.

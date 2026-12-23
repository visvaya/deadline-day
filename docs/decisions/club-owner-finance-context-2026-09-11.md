# Ownership and financial context of the clubs, 2026/27

**Sources as of: 2026-09-11.** This document is dated research background for
`docs/decisions/club-character-convention.md` and for fitting the first window budget. It is not
a financial manifest and does not replace `src/data/club-finance-profiles.ts`.

## Verdict

The ownership model is valuable editorial context, but on its own it is not evidence of
additional money available to the player. The game has only one explicit exception: documented
support from a sponsor or owner may set a **floor for the first window budget**. It is not
a yearly transfer of money, it does not add to the other budget components and it does not work in the epilogue.

That is why the target name of the mechanic is `backerSupportFloor`, not `ownerSupportFloor`. It covers both
the owner and the main sponsor, and at the same time does not suggest permanent funding. For municipal
clubs, clubs rescued by a capital injection or supported by an ordinary sponsorship contract, the default result
is no separate floor: that money serves liquidity or is already part of revenue.

## How to read the table

- **Real state** describes the owner and the latest reliable context available on 2026-09-11.
- **Game finances** remain a historical, normalised profile from 2024/25 or 2025 sources.
  They must not be called the current budget of the real club.
- **Support class** is an input to the measurement, not a finished constant. `strong` and `active` scan
  percentiles; `restrained` means a deliberate absence of a floor; `none` means a lack of sufficient evidence,
  not the lack of a wealthy owner.
- A capital injection meant for repaying liabilities or for liquidity is not automatically a transfer
  budget. A takeover of a club also does not prove that the new owner funds the first window.

## Eighteen clubs

| Club | Current model and financial character | Class for measurement | Consequence for `character` |
| --- | --- | --- | --- |
| Legia Warszawa | Dariusz Mioduski holds 100% of the shares. The club is privately controlled, but in the game it stands out above all for the highest recurring revenue, not for a separate owner grant.[^legia] | `none` | Describe the scale of revenue and the relation of the squad to the financial base; the owner's name does not bring a new dilemma. |
| Lech Poznań | Control remains in the family: Piotr Rutkowski has approx. 66,67%, Maja Rutkowska approx. 33,33% of the shares.[^lech] | `none` | The strongest squad, high revenue and a healthy balance sheet matter more than the family model itself. |
| Raków Częstochowa | Michał Świerczewski remains the sole owner. It is a long-term owner project, but there is no current, quantified evidence of a separate pool for the first window.[^rakow] | `none` | One may talk about the owner's project, but without a promise of additional cash. |
| Jagiellonia Białystok | The club has a dispersed shareholding of local people and companies, not a single patron.[^jagiellonia] | `none` | Cups, sport and a healthy balance sheet are a clearer character than a long list of shareholders. |
| Pogoń Szczecin | Alex Haditaghi took over the majority stake in March 2025 in a transaction presented as a rescue from insolvency.[^pogon] Rescuing liabilities does not prove a free transfer pool. | `none` | The owner reset after the crisis may be mentioned, but not a “rich owner” as a future money transfer. |
| Górnik Zabrze | Since May 2026 Lukas Podolski's LP Holding has held 86% of the shares.[^gornik] The recent privatisation alone does not yet determine the scale of transfer funding. | `none` | A “new private era” is a current curiosity; the money must still follow from the game's numbers. |
| Cracovia | Robert Platek is the majority shareholder, Elżbieta Filipiak a minority one, and Comarch has remained a sponsor.[^cracovia] | `none` | The ownership change may be named, but without adding a floor in the absence of quantified evidence. |
| Widzew Łódź | Robert Dobrzycki became the majority owner in 2025; after an initial capital injection of 13,4 mln PLN, a further 22 mln PLN loan converted into shares was also documented.[^widzew-official][^widzew-capital] This really did build an expensive squad, but it is not a promise of yearly payments. | `strong` | Use the past tense: the owner's money **built** the squad. A possible floor applies only to the start of the career. |
| Śląsk Wrocław | The city remains the owner and in 2026 allocated 30 mln PLN to the club; financial restructuring and preparation for privatisation are under way in parallel.[^slask-capital][^slask-restructuring] This is funding for liquidity and repair, not evidence of a free transfer budget. | `none` | The municipal model and the restructuring may be named; do not present the capital injection as a buying advantage. |
| Piast Gliwice | The Gliwice municipality holds 75,25% of the shares, Zbigniew Kałuża 19,33%, and an association 5,42%.[^piast] The club is carrying out a recovery plan and remains under financial supervision. | `none` | Municipal control and a limited margin are context; there is no basis for additional cash at the start. |
| Radomiak Radom | According to a current TVP overview, the majority owner is Grzegorz Gilewski, who earlier supported the club financially.[^radomiak] However, there is no reliable split of these payments into capital, liquidity and future transfers. | `none` | Do not make the description or the budget depend on an undocumented free pool; the game's weak finances and sporting forecast are enough. |
| Korona Kielce | Łukasz Maciejczyk's Korona 4ever holds 99% of the shares. The agreement covered a 6 mln PLN capital injection, securing liquidity and rising budget targets.[^korona] | `active` | It may be written that the new owner has **already strengthened** the club. The floor, if it wins the measurement, works only in the first window. |
| Motor Lublin | Zbigniew Jakubas is the majority shareholder and president. In 2026 he openly rejected the model of the owner permanently keeping the club going and committed to self-funding of current operations.[^motor] | `restrained` | The owner's wealth is a curiosity, not a mechanic. Describe gradual building without a spending spree. |
| Zagłębie Lubin | KGHM holds 100% of the shares and remains the club's ownership base.[^zaglebie] Ordinary sponsorship funding is part of real revenue, so a separate floor would count it a second time. | `none` | The stable KGHM base may be mentioned; an additional owner transfer must not be promised. |
| Wisła Kraków | Jarosław Królewski remains the owner and president, alongside other shareholders, including Peter Moore.[^wisla-krakow] | `none` | The most important things are the return to the league, the sporting profile and the game's finances; the dispersed shareholding gives no separate floor. |
| Wieczysta Kraków | The formal sole shareholder of the company is Klub Sportowy Wieczysta Kraków, and Wojciech Kwiecień is the main sponsor of the project.[^wieczysta-owner] The latest materials also show that the stadium and part of the organisation have not yet caught up with the promotion.[^wieczysta-structure] | `strong` | Write “main sponsor”, not “owner”. The money built an expensive squad; the floor is one-off and must actually bind for the text to promise a bigger budget at the start. |
| GKS Katowice | The City of Katowice holds 89,75% of the shares and in 2025 took up new shares for 9 mln PLN.[^gks] This is a capital injection into a club with a high loss, not a separate transfer pool. | `none` | The municipal model may be context, but the deficit and the chance of revenue from Europe are in the foreground. |
| Wisła Płock | The sole shareholder is the City of Płock; ORLEN and Budmat remain visible sponsors in the 2026/27 season too.[^wisla-plock-owner][^wisla-plock-sponsors] | `none` | Support from the owner and sponsors is real, but the game's recurring revenue stays low; do not add a second pool. |

## Conclusion for the fitting

Only three clubs enter the `backerSupportFloor` grid: Widzew and Wieczysta as `strong` and
Korona as `active`. Motor is the `restrained = null` control. The other fourteen clubs have
`none`, even if wealthy people, a city or a large company stand behind them. This rigour prevents
an ownership curiosity from being turned into eighteen hand-tuned handicaps.

The floor does not have to win the maximum. If the cost of a useful reinforcement or the revenue share is
higher, the report is to show the support as existing but non-binding. `character` must not then
claim that the support gives additional cash; it may still truthfully describe a squad already built with
the money of a sponsor or owner.

## Sources

[^legia]: Legia Warszawa, [Władze klubu](https://legia.com/wladze-klubu), accessed 2026-09-11.
[^lech]: KKS Lech Poznań, [financial statements for 2024/25, note 11](https://www.lechpoznan.pl/files/upload/files/2025-06-30_KKS_Lech_Poznan_SF.pdf), accessed 2026-09-11.
[^rakow]: Raków Częstochowa, [Zmiany w strukturach właścicielskich RKS-u Raków](https://rakow.com/aktualnosci/zmiany-w-strukturach-wlascicielskich-rks-u-rakow-2691), state confirmed in the 2026/27 league overview, accessed 2026-09-11.
[^jagiellonia]: Jagiellonia Białystok, [O klubie – akcjonariusze](https://jagiellonia.pl/oklubie), accessed 2026-09-11.
[^pogon]: Radio Szczecin, [Haditaghi oficjalnie stał się właścicielem Pogoni](https://radioszczecin.pl/index.php?go=morelist&idp=449&idx=170&sp=4), 2025-03-22, accessed 2026-09-11.
[^gornik]: Górnik Zabrze, [Lukas Podolski nowym właścicielem Górnika](https://www.gornikzabrze.pl/aktualnosci/wydarzenia/nowa-era-lukas-podolski-nowym-wlascicielem-gornika-zabrze), 2026-05-21, accessed 2026-09-11.
[^cracovia]: Cracovia, [Robert Platek i Elżbieta Filipiak nowymi akcjonariuszami](https://www.cracovia.pl/posts/robert-platek-i-elzbieta-filipiak-nowymi-akcjonariuszami-cracovii/219), 2025-08-14, and [confirmation of the majority shareholder](https://cracovia.pl/posts/nowy-skad-rady-nadzorczej-ks-cracovia-sa/5855), 2026-03-18, accessed 2026-09-11.
[^widzew-official]: Widzew Łódź, [business presentation](https://widzew.com/dokumenty/Prezentacja-Biznes_20250305-2.pdf), 2025, accessed 2026-09-11.
[^widzew-capital]: Money.pl, [investment agreement and 13,4 mln PLN capital injection](https://www.money.pl/pieniadze/miliarder-wlozyl-miliony-w-widzew-nam-mowi-czy-interesuje-go-pzpn-7154890505820672a.html), and WidzewToMy, [22 mln PLN loan with conversion into shares](https://www.widzewtomy.net/dobrzycki-wyjasnil-kwestie-kapitalu-i-pozyczki/), 2026-02-03, accessed 2026-09-11.
[^slask-capital]: Wrocław.pl, [30 mln PLN for Śląsk in 2026](https://www.wroclaw.pl/dla-mieszkanca/30-milionow-dla-slaska-i-koniec-dyskusji-o-sprzedazy-pytamy-o-wroclaw-mateusz-zak-wiceprezydent-wroclawia), 2026-06-24, accessed 2026-09-11.
[^slask-restructuring]: Wrocław.pl, [financial restructuring and preparation for privatisation](https://www.wroclaw.pl/sport/zmiany-w-zarzadzie-slaska-wroclaw-nowy-wiceprezes), 2026-03-17, accessed 2026-09-11.
[^piast]: BIP of Piast Gliwice, [Struktura własnościowa](https://piast-gliwice.nowybip.pl/struktura-wlasnosciowa), updated 2026-06-09, accessed 2026-09-11.
[^radomiak]: TVP Sport, [Właściciele klubów Ekstraklasy 2026/27 – Radomiak](https://sport.tvp.pl/94455002/wlasciciele-klubow-pko-bp-ekstraklasy-20262027-twarze-polskiego-futbolu/amp), 2026, accessed 2026-09-11.
[^korona]: City of Kielce, [terms of sale of 99% of Korona shares](https://www.kielce.eu/pl/aktualnosci/radni-jednomyslnie-za-sprzedaza-korony-kielce.html), 2025-03-06, and [completion of the transaction](https://www.kielce.eu/pl/aktualnosci/korona-oficjalnie-ma-nowego-wiekszosciowego-udzialowca-i-wygrywa-po-raz-3-z-rzedu.html), 2025-03-07, accessed 2026-09-11.
[^motor]: Dziennik Wschodni, [Zbigniew Jakubas: „Idziemy krok po kroku”](https://www.dziennikwschodni.pl/artykul/386132%2Czbigniew-jakubas-motor-lublin-idziemy-krok-po-kroku-jak-jagiellonia), 2026-02-11, and BIP of the City of Lublin, [Motor's governing bodies](https://bip.lublin.eu/jednostki-organizacyjne-miasta-lublin/spolki/spolki-z-udzialem-miasta-lublin/3%2C23665%2C2%2C35%2C1%2Cver.html), updated 2025-07-03, accessed 2026-09-11.
[^zaglebie]: Zagłębie Lubin, [Akcjonariusze](https://www.zaglebie.com/Akcjonariusze), accessed 2026-09-11.
[^wisla-krakow]: Wisła Kraków, [conference with the owner and a shareholder](https://wislakrakow.com/en/news/wisla-krakow-swietuje-120-lat-wyjatkowy-mecz-z-wrexham-afc-konferencja-prasowa?wcag=1), 2026-01-28, and [management board report 2024/25](https://dfdu1vke3eg77.cloudfront.net/spaces/289/uploads/vlzBAINNvrB5tiP8oOh4QWu8al56pWd6tV4bxL3z.pdf), accessed 2026-09-11.
[^wieczysta-owner]: TVP Sport, [Właściciele klubów Ekstraklasy 2026/27 – Wieczysta](https://sport.tvp.pl/94455002/wlasciciele-klubow-pko-bp-ekstraklasy-20262027-twarze-polskiego-futbolu/amp), and Rejestr.io, [Wieczysta Kraków S.A.](https://rejestr.io/krs/1245568/wieczysta-krakow), state since 2026-07-09, accessed 2026-09-11.
[^wieczysta-structure]: TVP Sport, [Za kulisami Wieczystej](https://sport.tvp.pl/94466241/pko-ekstraklasa-za-kulisami-wieczystej-krakow-jak-wojciech-kwiecien-negocjuje-transfery/amp), and Gazeta Krakowska, [organisational requirements after promotion](https://gazetakrakowska.pl/wieczysta-krakow-jest-juz-spolka-akcyjna-problem-jest-ze-stadionem-do-gry-w-ekstraklasie/ar/c2p2-29066823), 2026-06-06, accessed 2026-09-11.
[^gks]: GKS Katowice, [shareholding](https://www.gkskatowice.eu/akcjonariat) and [take-up of 9 mln new shares by the City of Katowice](https://www.gkskatowice.eu/announcement/522), 2025-09-23, accessed 2026-09-11.
[^wisla-plock-owner]: Wisła Płock, [company articles of association](https://www.wisla-plock.pl/userfiles_2019/files/STATUT.pdf), accessed 2026-09-11.
[^wisla-plock-sponsors]: Wisła Płock, [kits and sponsors of the 2026/27 season](https://wisla-plock.pl/aktualnosci/piekny-blekit-oraz-biel-nowe-koszulki-meczowe-juz-w-sprzedazy/), 2026-07-21, accessed 2026-09-11.

/**
 * What each way of resolving a card does to the club. Every function reads the
 * untouched snapshot the decision was taken on and returns the fields it
 * changes, with the sentence the log gets for it.
 */

import { HAGGLE_WAGE_DISCOUNT } from "../data/balance";
import type { GameState, Offer, Player } from "../data/types";
import {
  academyDebutMessage,
  extensionDeclinedMessage,
  extensionMessage,
  freeAgentDeclinedMessage,
  freeAgentSigningMessage,
  purchaseDeclinedMessage,
  purchaseMessage,
  saleDeclinedMessage,
  saleMessage,
  squadEvictionMessage,
} from "./decision-messages";
import { zaokr } from "./format";
import { creditedIncome, type IncomeMode } from "./income-mode";
import { clubOvr, clubRating } from "./league-ratings";
import { currentSeason } from "./report-period";
import type { Rng } from "./rng";
import { fillEmptyPositions, formationOf } from "./squad";
import { staffMemoOf } from "./staff-assessment";
import { baseWage, playerWage, signingWageMultiplier } from "./wages";

export type CardOutcome = {
  changes: Partial<GameState>;
  message: string;
  /**
   * Set only once a newcomer is actually in the squad. Deliberately not
   * inferred from the action token or from the payroll movement: a haggle
   * can be lost, a purchase can fail for want of funds, and an eviction can
   * turn a signing into a net wage saving.
   */
  signedPlayer?: Player;
};

/**
 * Refills whatever position a departure emptied and dates the debutants to
 * the current season. Shared by the two ways a player can leave mid-window -
 * sold, or walking away from a refused extension - which need identical
 * treatment: the same academy draw, against the same club strength, over the
 * same formation. Keeping one copy means a change to any of those three
 * cannot land on one path and miss the other. `departure` is the sentence
 * about the player who left; a debut is announced after it.
 */
const refillAfterDeparture = (
  rng: Rng,
  base: GameState,
  departedId: string,
  departure: string
): { kadra: Player[]; message: string } => {
  const sezon = currentSeason(base);
  const { kadra, debiutanci } = fillEmptyPositions(
    rng,
    base.kadra.filter((z) => z.id !== departedId),
    base.club ? clubOvr(clubRating(base.club)) : undefined,
    formationOf(base)
  );
  const debut = academyDebutMessage(debiutanci);
  return {
    kadra: kadra.map((z) =>
      debiutanci.some((d) => d.id === z.id) ? { ...z, wKlubieOd: sezon, kontraktOd: sezon } : z
    ),
    message: debut === null ? departure : `${departure} ${debut}`,
  };
};

export const sellPlayer = (
  rng: Rng,
  base: GameState,
  karta: Offer,
  cena: number,
  incomeMode: IncomeMode
): CardOutcome => {
  const { kadra, message } = refillAfterDeparture(
    rng,
    base,
    karta.zawodnik.id,
    saleMessage(karta.zawodnik, cena, karta.buyer?.name ?? null, playerWage(karta.zawodnik))
  );
  // The fee on the card and the player's departure are unaffected: only
  // what the club banks is controlled.
  return {
    changes: { kadra, kasa: zaokr(base.kasa + creditedIncome(cena, incomeMode), 2) },
    message,
  };
};

export const extendContract = (base: GameState, karta: Offer, cena: number): CardOutcome => {
  const sezon = currentSeason(base);
  return {
    changes: {
      kadra: base.kadra.map((z) =>
        z.id === karta.zawodnik.id
          ? { ...z, mnoznikPlacy: zaokr(cena / baseWage(z.ovr), 4), kontraktOd: sezon }
          : z
      ),
    },
    message: extensionMessage(karta.zawodnik, cena),
  };
};

/**
 * A KUPNO, PANIC or WOLNY card that goes through. `wageHaggled` is the won
 * "wage" haggle, applied to the player's mnoznikPlacy like the KARA_PLACA
 * multiplier for stalling; `evicted` is the player the capacity check named.
 */
export const signPlayer = (
  base: GameState,
  karta: Offer,
  cena: number,
  wageHaggled: boolean,
  evicted: Player | null
): CardOutcome => {
  const sezon = currentSeason(base);
  const nowy = {
    ...karta.zawodnik,
    moj: true,
    cenaZakupu: cena,
    ageAtSigning: karta.zawodnik.wiek,
    // A free agent costs more in wages precisely BECAUSE there is no fee:
    // the money the selling club does not take is split between the
    // player and his agent, as a higher salary and a signing premium.
    // Only the WOLNY card - KUPNO, PANIC and PRZEDLUZENIE keep today's
    // arithmetic. Without this the card is pure profit, and raising the
    // whole wage curve would not change that, because it raises KUPNO by
    // exactly as much.
    mnoznikPlacy:
      signingWageMultiplier(karta.typ, base.przeciagniecia) *
      (wageHaggled ? 1 - HAGGLE_WAGE_DISCOUNT : 1),
    wKlubieOd: sezon,
    kontraktOd: sezon,
  };
  // The cut uses the outcome of the capacity check, computed from the shared
  // comparator - this must not carry a second copy of the tie-break. Only
  // reached once the signing has actually gone through, so a haggle that fell
  // apart releases nobody.
  const squad = [...base.kadra, nowy];
  const signed =
    karta.typ === "WOLNY"
      ? freeAgentSigningMessage(karta.zawodnik, playerWage(nowy))
      : purchaseMessage(karta.zawodnik, cena, playerWage(nowy));
  return {
    changes: {
      kadra: evicted === null ? squad : squad.filter((z) => z.id !== evicted.id),
      // The scout's verdict on the offer card IS what the club now remembers.
      // Inherited verbatim, not "at least this good": the coach opening the
      // drawer a moment later must not contradict the card the player just
      // acted on.
      staffMemory: {
        ...base.staffMemory,
        [nowy.id]: staffMemoOf(karta.staffAssessment, sezon, null),
      },
      moje: [...base.moje, nowy],
      kasa: zaokr(base.kasa - cena, 2),
    },
    message: evicted === null ? signed : `${signed} ${squadEvictionMessage(evicted.poz, evicted)}`,
    signedPlayer: nowy,
  };
};

/**
 * A card that is not taken: passed, expired or lost in a haggle. `askedPrice`
 * is the figure the card showed and `walkout` the sentence of a lost haggle,
 * null when there was none.
 */
export const refuseOffer = (
  rng: Rng,
  base: GameState,
  karta: Offer,
  askedPrice: number,
  walkout: string | null
): CardOutcome => {
  if (karta.typ === "PRZEDLUZENIE") {
    // A lost haggle means the player leaves right away (mockup: "ryzyko że
    // odejdzie od razu"), unlike a plain decline ("Nie przedłużaj"), which
    // sets wygasa and leaves the squad only at season end.
    if (walkout !== null) {
      const { kadra, message } = refillAfterDeparture(rng, base, karta.zawodnik.id, walkout);
      return { changes: { kadra }, message };
    }
    return {
      changes: {
        kadra: base.kadra.map((z) => (z.id === karta.zawodnik.id ? { ...z, wygasa: true } : z)),
      },
      message: extensionDeclinedMessage(karta.zawodnik),
    };
  }
  const changes: Partial<GameState> =
    karta.typ === "KUPNO" || karta.typ === "PANIC"
      ? { odrzuceni: [...base.odrzuceni, { player: karta.zawodnik, fee: askedPrice }] }
      : {};
  const message =
    walkout ??
    (karta.typ === "SPRZEDAZ"
      ? saleDeclinedMessage(karta.zawodnik, askedPrice)
      : karta.typ === "WOLNY"
        ? freeAgentDeclinedMessage(
            karta.zawodnik,
            baseWage(karta.zawodnik.ovr) * signingWageMultiplier(karta.typ, base.przeciagniecia)
          )
        : purchaseDeclinedMessage(karta.zawodnik, askedPrice));
  return { changes, message };
};

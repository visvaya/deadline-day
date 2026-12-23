import { HAGGLE_FEE_DISCOUNT, HAGGLE_ODDS, HAGGLE_SALE_BONUS } from "../data/balance";
import type { DecisionChoice, GameState, Offer, Player } from "../data/types";
import { nextCard } from "./cascade";
import {
  buyerWithdrewMessage,
  extensionWalkoutMessage,
  freeAgentWentElsewhereMessage,
  HAGGLE_WON,
  insufficientFundsMessage,
  purchaseLostMessage,
} from "./decision-messages";
import {
  extendContract,
  refuseOffer,
  sellPlayer,
  signPlayer,
  type CardOutcome,
} from "./decision-outcomes";
import { zaokr } from "./format";
import type { IncomeMode } from "./income-mode";
import { defined } from "./invariant";
import {
  buyPrice,
  extensionWage,
  isExternalSigningType,
  marketHaggleShift,
  sellPrice,
} from "./offers";
import { pushEvent } from "./push-event";
import { currentSeason } from "./report-period";
import type { Rng } from "./rng";
import { acquisitionCapacityOutcome, formationOf } from "./squad";
import { rememberSquad } from "./staff-assessment";
import { baseWage, playerWage, totalPayroll } from "./wages";

/** The terms a card is resolved on, after any haggling. */
type Terms = {
  accepted: boolean;
  price: number;
  wynikId: "OK" | "UTARG_KWOTA" | "UTARG_PLACA" | "PRZEPADL";
  /** A won "wage" haggle on a signing. An extension lowers `price` instead. */
  wageHaggled: boolean;
  /** A won haggle says what improved; the transaction sentence follows it. */
  note: string | null;
  /** The sentence of a lost haggle. */
  walkout: string | null;
};

const askingPrice = (karta: Offer, stalls: number): number =>
  karta.typ === "SPRZEDAZ"
    ? sellPrice(karta, stalls)
    : karta.typ === "PRZEDLUZENIE"
      ? extensionWage(karta, stalls)
      : buyPrice(karta, stalls);

const lostHaggleMessage = (karta: Offer): string =>
  karta.typ === "SPRZEDAZ"
    ? buyerWithdrewMessage(karta.zawodnik, karta.buyer?.name ?? null)
    : karta.typ === "WOLNY"
      ? freeAgentWentElsewhereMessage(karta.zawodnik)
      : karta.typ === "PRZEDLUZENIE"
        ? extensionWalkoutMessage(karta.zawodnik, playerWage(karta.zawodnik))
        : purchaseLostMessage(karta.zawodnik);

/** "Albo lepiej, albo przepada": one roll against the two improvement outcomes. */
const haggle = (rng: Rng, base: GameState, karta: Offer, asked: Terms): Terms => {
  // Rescale HAGGLE_ODDS by the market's state at this offer's position.
  const odds = HAGGLE_ODDS[karta.typ];
  const shift = marketHaggleShift(karta.typ, base.rynek[karta.zawodnik.poz]);
  const lost = Math.min(1, Math.max(0, odds.lost + shift));
  const scale = odds.lost >= 1 ? 0 : (1 - lost) / (1 - odds.lost);
  const feeChance = odds.fee * scale;
  const wageChance = odds.wage * scale;
  const cena = asked.price;

  const r = rng.next();
  if (r < feeChance) {
    const sale = karta.typ === "SPRZEDAZ";
    return {
      ...asked,
      accepted: true,
      price: zaokr(cena * (sale ? 1 + HAGGLE_SALE_BONUS : 1 - HAGGLE_FEE_DISCOUNT), 2),
      note: sale ? HAGGLE_WON.higherFee : HAGGLE_WON.lowerFee,
      wynikId: "UTARG_KWOTA",
    };
  }
  if (r < feeChance + wageChance) {
    const extension = karta.typ === "PRZEDLUZENIE";
    return {
      ...asked,
      accepted: true,
      price: extension ? zaokr(cena * (1 - HAGGLE_FEE_DISCOUNT), 2) : cena,
      wageHaggled: !extension,
      note: HAGGLE_WON.lowerWage,
      wynikId: "UTARG_PLACA",
    };
  }
  return { ...asked, accepted: false, wynikId: "PRZEPADL", walkout: lostHaggleMessage(karta) };
};

/** Whether this choice may resolve the card at all, and who it pushes out of the squad. */
const squadRoom = (
  base: GameState,
  karta: Offer,
  choice: DecisionChoice,
  confirmedEvictedPlayerId: string | undefined
): { allowed: false } | { allowed: true; evicted: Player | null } => {
  // Squad depth is only ever a question for a signing the player is accepting.
  // A pass never fills a position, and SPRZEDAZ/PRZEDLUZENIE act on someone
  // already in the squad, so neither may be blocked by capacity.
  if (choice === "pass" || !isExternalSigningType(karta.typ)) {
    return { allowed: true, evicted: null };
  }
  const outcome = acquisitionCapacityOutcome(base.kadra, karta.zawodnik, formationOf(base));
  // Defensive: the generator must never show this card. Consume nothing -
  // no rng, no move, no recorded action - rather than sign and release a
  // player in the same breath.
  if (outcome.kind === "rejectsIncoming") return { allowed: false };
  if (outcome.kind !== "evictsExisting") return { allowed: true, evicted: null };
  // An eviction needs the player's explicit agreement, naming this exact
  // player. A plain DECIDE cannot walk past the dialog.
  return outcome.player.id === confirmedEvictedPlayerId
    ? { allowed: true, evicted: outcome.player }
    : { allowed: false };
};

const withLogEntry = (base: GameState, entry: string): string[] => [entry, ...base.log].slice(0, 6);

/** Appends the decision to the trace of `next`, the state the card left behind. */
const recordDecision = (
  base: GameState,
  next: GameState,
  result: {
    askedPrice: number;
    finalPrice: number;
    wynikId: string;
    signedPlayer: Player | null;
  }
): void => {
  const karta = defined(base.karta, "card");
  const { signedPlayer } = result;
  const idx = base.decisionIndex + 1;
  next.decisionIndex = idx;
  pushEvent(next, {
    type: "decision",
    index: idx,
    kartaTyp: karta.typ,
    poz: karta.zawodnik.poz,
    ovr: karta.zawodnik.ovr,
    wiek: karta.zawodnik.wiek,
    ceiling: karta.zawodnik.sufit,
    cena: result.askedPrice,
    akcje: next.cardActions,
    wynik: result.wynikId,
    cenaKoncowa: result.finalPrice,
    kasa: next.kasa,
    // Read from `base`, which is the schedule step this decision was taken
    // in - the cascade that follows can move on to the next one.
    season: currentSeason(base),
    // Full precision here; the trace formatter is what rounds to two places.
    payrollBefore: totalPayroll(base.kadra),
    payrollAfter: totalPayroll(next.kadra),
    signedPlayerId: signedPlayer === null ? null : signedPlayer.id,
    signedAnnualWage: signedPlayer === null ? null : playerWage(signedPlayer),
    signedBaseAnnualWage: signedPlayer === null ? null : baseWage(signedPlayer.ovr),
    buyer: karta.buyer === null ? null : karta.buyer.clubId,
  });
  next.cardActions = [];
};

/** Mirrors the prototype's decyzja :287-387. Draw order and quirks Q5-Q7 are the golden contract. */
export const decide = (
  rng: Rng,
  base: GameState,
  choice: DecisionChoice,
  incomeMode: IncomeMode,
  confirmedEvictedPlayerId?: string
): GameState => {
  const karta = base.karta;
  if (!karta) return base;
  const room = squadRoom(base, karta, choice, confirmedEvictedPlayerId);
  if (!room.allowed) return base;

  const token = choice === "take" ? "BIERZ" : choice === "haggle" ? "TARG" : "PAS";
  const acted: GameState = {
    ...base,
    akcje: [...base.akcje, token],
    cardActions: [...base.cardActions, token],
  };
  const askedPrice = askingPrice(karta, base.przeciagniecia);
  const asked: Terms = {
    accepted: choice === "take",
    price: askedPrice,
    wynikId: "OK",
    wageHaggled: false,
    note: null,
    walkout: null,
  };
  const terms = choice === "haggle" ? haggle(rng, base, karta, asked) : asked;
  const { price } = terms;
  const withNote = (sentence: string): string =>
    terms.note === null ? sentence : `${terms.note} ${sentence}`;

  if (terms.accepted && isExternalSigningType(karta.typ) && price > base.kasa) {
    // After stalling, the player pushed the price up and then could not
    // pay it - a different story from simply not affording the asking
    // price. Stalling adds KARA_CENA (+12%) per attempt, so the
    // negotiation is often what put the deal out of reach, and saying
    // only "no funds" hides that from the person who caused it.
    //
    // The no-stall branch is reachable, not dead: capPurchasePrice caps
    // a card at kasa * PURCHASE_PRICE_CAP, which is 1 / (1 - 0.2) = 1.25,
    // so a fresh card can ask up to a quarter more than we hold. That is
    // the cap doing its job - such a card is affordable only after a
    // successful haggle, which takes HAGGLE_FEE_DISCOUNT (-20%) off and
    // brings 1.25 * kasa back to kasa. Taking it outright fails here.
    const sentence = insufficientFundsMessage(
      karta.zawodnik,
      price,
      base.kasa,
      base.przeciagniecia > 0
    );
    acted.log = withLogEntry(base, withNote(sentence));
    recordDecision(base, acted, {
      askedPrice,
      finalPrice: price,
      wynikId: "BRAK_SRODKOW",
      signedPlayer: null,
    });
    return nextCard(rng, acted, incomeMode);
  }

  const outcome: CardOutcome = !terms.accepted
    ? refuseOffer(rng, base, karta, askedPrice, terms.walkout)
    : karta.typ === "SPRZEDAZ"
      ? sellPlayer(rng, base, karta, price, incomeMode)
      : karta.typ === "PRZEDLUZENIE"
        ? extendContract(base, karta, price)
        : signPlayer(base, karta, price, terms.wageHaggled, room.evicted);
  const next: GameState = { ...acted, ...outcome.changes };
  recordDecision(base, next, {
    askedPrice,
    finalPrice: price,
    wynikId: terms.wynikId,
    signedPlayer: outcome.signedPlayer ?? null,
  });
  // updater form: setLog((l) => [wpis, ...l].slice(0, 6))
  next.log = withLogEntry(base, withNote(outcome.message));
  // A decision can add a player (signing, academy refill after a departure)
  // and remove one (sale, refused extension, a squad-depth cut). Rebuilding
  // the memory here does both: departures lose their entry, arrivals get one.
  // The signing already has his, seeded from the scout's own card verdict,
  // and rememberSquad leaves a memo for THIS season alone - so the coach
  // shows exactly what the scout showed, rather than a fresh roll.
  next.staffMemory = rememberSquad(next.staffMemory, next.kadra, currentSeason(base));
  return nextCard(rng, next, incomeMode);
};

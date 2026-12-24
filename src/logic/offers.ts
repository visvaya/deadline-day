import type {
  Formation,
  Offer,
  OfferType,
  Player,
  Market,
  MarketState,
  OfferReportContext,
  SaleBuyer,
} from "../data/types";
import { RYNEK_OPIS } from "../data/market-states";
import {
  EXTENSION_MIN_AGE,
  EXTENSION_MIN_TENURE,
  EXTENSION_WAGE_ASK_MAX,
  EXTENSION_WAGE_ASK_MIN,
  HAGGLE_FEE_DISCOUNT,
  HAGGLE_MARKET_SHIFT,
  KARA_CENA,
  KARA_PLACA,
  SALE_PRICE_DEVIATION_MAX,
  SALE_PRICE_DEVIATION_MIN,
  KARA_SPRZEDAZ,
} from "../data/balance";
import { zaokr } from "./format";
import { createPlayer, marketValue } from "./player";
import { pickMarketPosition } from "./market";
import { drawOfferType, mixAfterRejection, openingMix, type OfferWeights } from "./offer-mix";
import { ratePositions, weakestPosition, type PositionRating } from "./position-quality";
import { pick, rand, type Rng } from "./rng";
import { playerWage } from "./wages";
import { createStaffAssessment } from "./staff-assessment";
import { createAnalystReport } from "./analyst-report";
import { squadPlayingTime } from "./squad-reports";
import { analystContextTier, pickSourceClub } from "./analyst-context";
import { acquisitionCapacityOutcome } from "./squad";
import { domesticCandidates, FOREIGN_CANDIDATES, priceCandidates, qualifiedPool } from "./buyers";

/**
 * Who can be offered a PRZEDLUZENIE card this season: older than
 * EXTENSION_MIN_AGE and signed at least EXTENSION_MIN_TENURE seasons ago -
 * so the starting squad (kontraktOd: 0) only qualifies from season 2, and a
 * fresh signing only from two seasons after it joined. Never someone
 * already declining an earlier extension.
 */
export const eligibleForExtension = (kadra: readonly Player[], sezon: number): Player[] =>
  kadra.filter(
    (z) => z.wiek > EXTENSION_MIN_AGE && sezon - z.kontraktOd >= EXTENSION_MIN_TENURE && !z.wygasa
  );

/** Mirrors buyPrice/sellPrice's stall penalty, but for PRZEDLUZENIE's wage ask. */
export const extensionWage = (offer: Offer, stalls: number): number =>
  zaokr(offer.cena * (1 + KARA_PLACA * stalls), 2);

/** The fee after a won fee haggle: the lowest a signing can ever cost. */
export const haggledFee = (price: number): number => zaokr(price * (1 - HAGGLE_FEE_DISCOUNT), 2);

/** Whether the club can pay a signing's fee: outright, only after a won fee
 * haggle, or not at all. */
export const feeReach = (price: number, cash: number): "outright" | "haggle" | "none" =>
  price <= cash ? "outright" : haggledFee(price) <= cash ? "haggle" : "none";

/**
 * The three card types that bring a player in from outside the club. Shared
 * by the generator, the reducer, the simulator and the UI so "is this a
 * signing?" is answered in exactly one place - the same lesson `formation`
 * taught: one source of truth, or a quiet disagreement.
 */
export const isExternalSigningType = (type: OfferType): boolean =>
  type === "KUPNO" || type === "PANIC" || type === "WOLNY";

/**
 * How many whole cards the generator may discard before it gives up and
 * forces a useful one. Bounded on purpose: an unbounded retry would let a
 * squad with every position full spin forever.
 */
export const MAX_DISPLAYABLE_OFFER_ATTEMPTS = 12;

/** What every attempt at one card is drawn against. */
export type CardTable = {
  kadra: readonly Player[];
  rynek: Market;
  formation: Formation;
  context: OfferReportContext;
  positions: readonly PositionRating[];
  /** What this attempt may be. PANIC is only among them on a last card. */
  weights: OfferWeights;
  /** Decides PRZEDLUZENIE eligibility. In season 1 nobody qualifies (the
   * starting squad needs a season to pass first). */
  sezon: number;
};

/** The card before its reports and source club are written on it. */
type Terms = Pick<Offer, "typ" | "zawodnik" | "cena" | "buyer">;

/** An outside club a player comes from, drawn before he exists. */
type Source = ReturnType<typeof pickSourceClub>;

const purchaseCard = (rng: Rng, table: CardTable, source: Source): Terms => {
  const poz = pickMarketPosition(rng, table.rynek, table.positions, "kupno");
  const z = createPlayer(
    rng,
    rng.next() < 0.52 ? "mlody" : "gotowy",
    poz,
    undefined,
    source.clubOvr
  );
  const cena = zaokr(
    marketValue(z.ovr, z.wiek, z.poz) *
      rand(rng, 0.9, 1.5) *
      RYNEK_OPIS[table.rynek[poz]].mnoznikCeny,
    2
  );
  return { typ: "KUPNO", zawodnik: z, cena, buyer: null };
};

const panicCard = (rng: Rng, table: CardTable, source: Source): Terms => {
  // The club's need decides, on a glutted market too.
  const poz = weakestPosition(table.positions);
  const z = createPlayer(
    rng,
    rng.next() < 0.5 ? "gotowy" : "mlody",
    poz,
    undefined,
    source.clubOvr
  );
  const cena = zaokr(marketValue(z.ovr, z.wiek, z.poz) * rand(rng, 2.2, 3.0), 2);
  return { typ: "PANIC", zawodnik: z, cena, buyer: null };
};

const freeAgentCard = (rng: Rng, table: CardTable, source: Source): Terms => {
  const poz = pickMarketPosition(rng, table.rynek, table.positions, "kupno");
  const z = createPlayer(rng, "weteran", poz, undefined, source.clubOvr);
  return { typ: "WOLNY", zawodnik: z, cena: 0, buyer: null };
};

/** The candidates not yet on a card in this window. Once all of them were, a
 * repeat is better than no card. */
const notYetShown = (players: readonly Player[], shown: readonly string[]): readonly Player[] => {
  const fresh = players.filter((player) => !shown.includes(player.id));
  return fresh.length ? fresh : players;
};

const saleCard = (rng: Rng, table: CardTable): Terms => {
  const { kadra, rynek, positions, context } = table;
  const poz = pickMarketPosition(rng, rynek, positions, "sprzedaz");
  const candidates = notYetShown(kadra, context.shownPlayerIds);
  const naPoz = candidates.filter((z) => z.poz === poz);
  const z = naPoz.length ? pick(rng, naPoz) : pick(rng, candidates);
  // Replaces rand(1.0, 1.6): one deviation per card, drawn before any buyer
  // is known. The buyer's name now explains the rest of the price.
  const deviation = rand(rng, SALE_PRICE_DEVIATION_MIN, SALE_PRICE_DEVIATION_MAX);
  const baseFee =
    marketValue(z.ovr, z.wiek, z.poz) * RYNEK_OPIS[rynek[z.poz]].mnoznikCeny * deviation;
  const pool = qualifiedPool(
    priceCandidates(baseFee, [
      ...domesticCandidates(context.membership, context.userClubId),
      ...FOREIGN_CANDIDATES,
    ])
  );
  // Replaces pick(buyers(...)): still one draw, now among those who can pay.
  const chosen = pick(rng, pool);
  const buyer: SaleBuyer = { clubId: chosen.clubId, name: chosen.name, origin: chosen.origin };
  return { typ: "SPRZEDAZ", zawodnik: z, cena: chosen.price, buyer };
};

const extensionCard = (rng: Rng, table: CardTable, eligible: readonly Player[]): Terms => {
  const poz = pickMarketPosition(rng, table.rynek, table.positions, "sprzedaz");
  const candidates = notYetShown(eligible, table.context.shownPlayerIds);
  const onPoz = candidates.filter((z) => z.poz === poz);
  const z = onPoz.length ? pick(rng, onPoz) : pick(rng, candidates);
  const zadanie = zaokr(
    playerWage(z) * rand(rng, EXTENSION_WAGE_ASK_MIN, EXTENSION_WAGE_ASK_MAX),
    2
  );
  return { typ: "PRZEDLUZENIE", zawodnik: z, cena: zadanie, buyer: null };
};

/** A card for a player from outside the club, with the club he comes from.
 * The club is drawn before the player exists, because it decides how good he
 * is. */
const externalOffer = (rng: Rng, table: CardTable, typ: "KUPNO" | "PANIC" | "WOLNY"): Offer => {
  const source = pickSourceClub(rng, table.context.membership, table.context.userClubId);
  const build = typ === "KUPNO" ? purchaseCard : typ === "PANIC" ? panicCard : freeAgentCard;
  const card = build(rng, table, source);
  // The name and the tier come from the same draw by construction, so the card
  // and the analyst report's "Poziom klubu" line can never name different
  // places.
  return withReports(table, card, "scout", source.clubName, source.contextTier);
};

/** A card about one of our own players: no source club, read against our own
 * squad instead. */
const ownOffer = (table: CardTable, card: Terms): Offer =>
  withReports(table, card, "coach", null, analystContextTier(table.context.currentClubOvr));

const withReports = (
  table: CardTable,
  card: Terms,
  source: "scout" | "coach",
  sourceClub: string | null,
  contextTier: Source["contextTier"]
): Offer => {
  const { context } = table;
  // One memo, whichever screen asks. offers.ts reads our own players as the
  // coach on a SPRZEDAZ or PRZEDLUZENIE card, so the card and the squad
  // drawer have to be handed the same entry or the same player gets two
  // different opinions in one season.
  const staffAssessment = createStaffAssessment(
    card.zawodnik,
    context.period,
    source,
    context.staffMemory[card.zawodnik.id] ?? null
  );
  // Our own players get their real playing time; players elsewhere do not,
  // because we do not pick their teams. Without this the same player would
  // read one set of minutes on a SPRZEDAZ card and another in the squad
  // drawer, in the same window.
  const playingTime =
    source === "coach"
      ? squadPlayingTime(table.kadra, table.formation).get(card.zawodnik.id)
      : undefined;
  const analystReport = createAnalystReport(
    card.zawodnik,
    context.period,
    contextTier,
    playingTime
  );
  return { ...card, staffAssessment, analystReport, sourceClub };
};

/**
 * One card, not yet judged.
 *
 * Exported so tests can force a specific card type without standing up the
 * full retry loop in `rollOffer` - `forcedType` already exists for the
 * bounded fallback below, and forcing it directly from a test is the same
 * capability, not a new one.
 */
export const rollOfferCandidate = (rng: Rng, table: CardTable, forcedType?: OfferType): Offer => {
  // Only the bounded fallback sets forcedType. The draw still happens, so a
  // forced card consumes the same rng as any other; everything after it goes
  // down the ordinary branch for that type.
  const rolled = drawOfferType(rng, table.weights);
  const typ = forcedType ?? rolled;

  if (typ === "PRZEDLUZENIE") {
    return ownOffer(
      table,
      extensionCard(rng, table, eligibleForExtension(table.kadra, table.sezon))
    );
  }
  if (typ === "SPRZEDAZ") return ownOffer(table, saleCard(rng, table));
  return externalOffer(rng, table, typ);
};

/**
 * The bounded retry itself, with the drawing and the judging handed in.
 *
 * Separated from rollOffer so the loop can be tested for exactly what it
 * promises - at most MAX_DISPLAYABLE_OFFER_ATTEMPTS discarded cards, then one
 * forced SPRZEDAZ - without standing up a whole game state to provoke it.
 */
export const selectDisplayableOffer = (
  draw: (_forcedType?: OfferType) => Offer,
  isUseless: (_offer: Offer) => boolean
): Offer => {
  for (let attempt = 0; attempt < MAX_DISPLAYABLE_OFFER_ATTEMPTS; attempt += 1) {
    const offer = draw();
    if (!isUseless(offer)) return offer;
  }
  return draw("SPRZEDAZ");
};

/** Why a card cannot be shown: no room for the player, or no money for him. */
const rejection = (
  offer: Offer,
  kadra: readonly Player[],
  formation: Formation,
  kasa: number
): "room" | "money" | null => {
  if (!isExternalSigningType(offer.typ)) return null;
  const outcome = acquisitionCapacityOutcome(kadra, offer.zawodnik, formation);
  if (outcome.kind === "rejectsIncoming") return "room";
  return feeReach(offer.cena, kasa) === "none" ? "money" : null;
};

/**
 * The card the window actually shows.
 *
 * A signing is useless when its own player would immediately rank last at his
 * position (taking him would sign and release him in one move) or when the
 * club cannot pay for him even after a won fee haggle. Rather than render it
 * with the buttons disabled, the generator throws the whole card away and
 * draws a fresh one - type, position, player, price, source club and reports
 * all rolled again. The price itself never follows the cash.
 *
 * Rerolling only the player would be worse than doing nothing: a full
 * position would be handed a run of ever-better candidates until one cleared
 * the bar, quietly inflating offer quality exactly where the squad is
 * deepest. After a dropped purchase the next attempts are no purchases at all
 * (mixAfterRejection), and the card says why (replacesPurchase).
 *
 * After MAX_DISPLAYABLE_OFFER_ATTEMPTS the fallback forces a SPRZEDAZ, which
 * is always useful and always has a candidate - the game never lets the whole
 * squad be empty. It reads the current squad, so it cannot name a player who
 * has already gone.
 *
 * The filter reads only what bySquadPriority reads, the fee and the cash.
 * Never sufit, the staff outlook, marketEdge or the analyst report.
 */
export const rollOffer = (
  rng: Rng,
  kadra: readonly Player[],
  rynek: Market,
  formation: Formation,
  context: OfferReportContext,
  lastCard: boolean,
  kasa: number,
  sezon: number
): Offer => {
  let mix = openingMix(lastCard, eligibleForExtension(kadra, sezon).length > 0, kasa);
  // Rated once per card: every attempt at it faces the same squad.
  const positions = ratePositions(kadra, formation, context.inEurope);
  const table = { kadra, rynek, formation, context, positions, sezon };
  const draw = (forcedType?: OfferType): Offer =>
    rollOfferCandidate(rng, { ...table, weights: mix.weights }, forcedType);

  const card = selectDisplayableOffer(draw, (offer) => {
    const why = rejection(offer, kadra, formation, kasa);
    if (why !== null) mix = mixAfterRejection(rng, mix, offer.typ, why === "money");
    return why !== null;
  });
  return mix.replacesPurchase ? { ...card, replacesPurchase: true } : card;
};

/** Mirrors prototype's cenaKupna/cenaSprzedazy :410-411. */
export const buyPrice = (offer: Offer, stalls: number): number =>
  zaokr(offer.cena * (1 + KARA_CENA * stalls), 2);

export const sellPrice = (offer: Offer, stalls: number): number =>
  zaokr(offer.cena * (1 - KARA_SPRZEDAZ * stalls), 2);

/**
 * How far a haggle's "lost" probability shifts from HAGGLE_ODDS, given the
 * market's state at the offer's position. Buying-side offers get easier on
 * an "obfity" (bargain) market and harder on "pusty" - the other side has a
 * weaker hand on a glutted market, a stronger one when supply is short.
 * SPRZEDAZ is mirrored: a bargain market for buyers is a seller's weak hand.
 */
export const marketHaggleShift = (typ: OfferType, market: MarketState): number => {
  // +1 shifts "lost" up (harder), -1 shifts it down (easier).
  const buyerSideShift = market === "obfity" ? -1 : market === "pusty" ? 1 : 0;
  const sign = typ === "SPRZEDAZ" ? -buyerSideShift : buyerSideShift;
  return sign * HAGGLE_MARKET_SHIFT;
};

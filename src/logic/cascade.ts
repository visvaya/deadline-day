/**
 * The steps the game takes on its own after a decision or an ADVANCE.
 *
 * The cascade computes sequentially, no exceptions: every step here and in
 * season-round.ts takes one working `state` and both reads and writes it - a
 * transfer decided this dispatch is visible to every downstream step of the
 * same cascade (squad strength, wages, ageing, the next card's offer pool).
 * `decide` alone keeps a separate `base`: the untouched input snapshot it
 * needs to diff against (e.g. `akcje: [...base.akcje, token]`).
 */

import { CZAS_BAZOWY } from "../data/balance";
import type { GameState, Offer, OfferReportContext } from "../data/types";
import type { IncomeMode } from "./income-mode";
import { defined } from "./invariant";
import { rollOffer } from "./offers";
import { pushEvent } from "./push-event";
import { currentSeason, reportPeriod } from "./report-period";
import type { Rng } from "./rng";
import { computeVerdict } from "./scoring";
import { playRound } from "./season-round";
import { baseSquadStrength, formationOf } from "./squad";

/** The next offer card, rolled against the state as it stands. */
const drawOffer = (rng: Rng, state: GameState): Offer => {
  const formacja = formationOf(state);
  const context: OfferReportContext = {
    period: reportPeriod(state),
    userClubId: defined(state.club, "club").clubId,
    currentClubOvr: baseSquadStrength(state.kadra, null, formacja),
    membership: state.membership,
    staffMemory: state.staffMemory,
    inEurope: state.europeanCup !== null,
    shownPlayerIds: state.shownPlayerIds,
  };
  return rollOffer(
    rng,
    state.kadra,
    state.rynek,
    formacja,
    context,
    state.ruchy === 1,
    state.kasa,
    currentSeason(state)
  );
};

/** The next card, and the window's memory of our own player on it. */
export const dealCard = (
  rng: Rng,
  state: GameState
): Pick<GameState, "karta" | "shownPlayerIds"> => {
  const karta = drawOffer(rng, state);
  const own = karta.typ === "SPRZEDAZ" || karta.typ === "PRZEDLUZENIE";
  return {
    karta,
    shownPlayerIds: own ? [...state.shownPlayerIds, karta.zawodnik.id] : state.shownPlayerIds,
  };
};

/** Mirrors the prototype's policzWerdykt :482-490. */
const resolveVerdict = (rng: Rng, state: GameState): GameState => {
  const werdykt = computeVerdict(
    rng,
    state.historia,
    state.kasa,
    defined(state.careerBaseline, "career baseline").tenureHandicap,
    defined(state.club, "club").clubId
  );
  pushEvent(state, { type: "verdict", ocena: werdykt.ocena, tytul: werdykt.tytul });
  state.werdykt = werdykt;
  state.faza = "werdykt";
  return state;
};

/** Mirrors the prototype's dalejKrok :400-418. */
export const advanceStep = (rng: Rng, state: GameState, incomeMode: IncomeMode): GameState => {
  // A relegated club skips whatever the schedule still holds: the verdict is
  // drawn from the seasons that were actually played.
  if (state.relegated) return resolveVerdict(rng, state);
  const n = state.krok + 1;
  state.krok = n;
  const k = state.kroki[n];
  if (!k) return state;

  if (k.typ === "okno") {
    pushEvent(state, {
      type: "window",
      sezon: k.sezon,
      tura: k.tura.toUpperCase(),
      ruchy: k.ruchy,
    });
    // rynek is already rolled ahead of time by season-round.ts, so the
    // half-season/season-end "preview" screens show the real upcoming
    // market instead of stale data from the window that just ended.
    state.ruchy = k.ruchy;
    state.karta = null;
    state.shownPlayerIds = [];
    state.log = [];
    state.faza = "przeglad";
    return state;
  }
  if (k.typ === "runda") return playRound(rng, state, k, incomeMode);
  if (k.typ === "koniecSezonu") {
    state.faza = "koniecSezonu";
    return state;
  }
  return resolveVerdict(rng, state);
};

/** Mirrors the prototype's nastepnaKarta :389-397. */
export const nextCard = (rng: Rng, state: GameState, incomeMode: IncomeMode): GameState => {
  const zostalo = state.ruchy - 1;
  state.ruchy = zostalo;
  state.czas = CZAS_BAZOWY;
  state.maxCzas = CZAS_BAZOWY;
  state.przeciagniecia = 0;
  if (zostalo <= 0) return advanceStep(rng, state, incomeMode);
  return Object.assign(state, dealCard(rng, state));
};

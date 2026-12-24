/**
 * Pure game reducer: the action dispatcher. Transcribes the ~340 stateful
 * lines of DeadlineDay() from the retired v7 prototype; the steps themselves
 * live in career-start, decision, cascade, season-round and epilogue-step.
 * The prototype quirks this reducer used to preserve verbatim (Q1-Q7) have all
 * been resolved.
 */

import { CZAS_BAZOWY, CZAS_DODATKOWY, MAX_PRZECIAGNIEC } from "../data/balance";
import { clubById } from "../data/clubs";
import type { GameAction, GameState } from "../data/types";
import { applyStartCareer } from "./career-start";
import { advanceStep, dealCard } from "./cascade";
import { decide } from "./decision";
import { applyEpilogue } from "./epilogue-step";
import type { IncomeMode, MeasurementOptions } from "./income-mode";
import { validateManagerIdentity } from "./manager-identity";
import { isExternalSigningType } from "./offers";
import { createRng } from "./rng";
import { finishDecision, finishRng } from "./rng-finish";
import { acquisitionCapacityOutcome, formationOf } from "./squad";

type Action<T extends GameAction["type"]> = Extract<GameAction, { type: T }>;

const startGame = (base: GameState, action: Action<"START_GAME">): GameState => {
  const managerResult = validateManagerIdentity(action.manager);
  if (!managerResult.ok) return base;
  return { ...base, faza: "wybor", manager: managerResult.value };
};

const startCareer = (base: GameState, action: Action<"START_CAREER">): GameState => {
  const managerResult = validateManagerIdentity(action.manager);
  if (!managerResult.ok) return base;
  let club;
  try {
    club = clubById(action.clubId);
  } catch {
    return base;
  }
  return applyStartCareer({ ...base, manager: managerResult.value }, club.clubId, action.seed);
};

const openOffers = (base: GameState): GameState => {
  const rng = createRng(base.rngState);
  const dealt = dealCard(rng, base);
  return finishRng(
    {
      ...base,
      ...dealt,
      czas: CZAS_BAZOWY,
      maxCzas: CZAS_BAZOWY,
      przeciagniecia: 0,
      faza: "okno",
    },
    rng,
    base.rngDrawCount
  );
};

const stall = (base: GameState): GameState => {
  if (base.przeciagniecia >= MAX_PRZECIAGNIEC) return base;
  return {
    ...base,
    akcje: [...base.akcje, "CZAS"],
    cardActions: [...base.cardActions, "CZAS"],
    przeciagniecia: base.przeciagniecia + 1,
    czas: base.czas + CZAS_DODATKOWY,
    maxCzas: base.maxCzas + CZAS_DODATKOWY,
  };
};

const decideCard = (
  base: GameState,
  action: Action<"DECIDE">,
  incomeMode: IncomeMode
): GameState => {
  if (!base.karta) return base;
  const rng = createRng(base.rngState);
  const next = decide(rng, base, action.choice, incomeMode);
  return finishDecision(base, next, rng);
};

const confirmEviction = (
  base: GameState,
  action: Action<"CONFIRM_SQUAD_EVICTION">,
  incomeMode: IncomeMode
): GameState => {
  // Re-validated against the state as it stands now, never trusted from
  // the caller. The timer runs under the dialog and can close this offer
  // and deal the next one in a single pass, so a late confirmation must
  // not be able to accept a card the player never saw.
  if (!base.karta || base.karta.zawodnik.id !== action.offerPlayerId) return base;
  if (!isExternalSigningType(base.karta.typ)) return base;
  const outcome = acquisitionCapacityOutcome(base.kadra, base.karta.zawodnik, formationOf(base));
  if (outcome.kind !== "evictsExisting" || outcome.player.id !== action.evictedPlayerId) {
    return base;
  }
  const rng = createRng(base.rngState);
  const next = decide(rng, base, action.choice, incomeMode, action.evictedPlayerId);
  return finishDecision(base, next, rng);
};

/**
 * Runs the decision timer down; reaching zero is an automatic pass. TICK is one
 * second. RECONCILE_TIME is the wall-clock catch-up for a countdown that kept
 * running while the tab was backgrounded/suspended (see src/ui/app.tsx) - it
 * closes the loophole where locking the screen would otherwise freeze `czas`.
 */
const countDown = (base: GameState, seconds: number, incomeMode: IncomeMode): GameState => {
  if (base.faza !== "okno" || !base.timerWl || !base.karta || seconds <= 0) return base;
  if (base.czas - seconds <= 0) {
    const rng = createRng(base.rngState);
    return finishRng(decide(rng, base, "pass", incomeMode), rng, base.rngDrawCount);
  }
  return { ...base, czas: base.czas - seconds };
};

const advance = (base: GameState, incomeMode: IncomeMode): GameState => {
  if (base.faza === "polSezonu" || base.faza === "koniecSezonu") {
    const rng = createRng(base.rngState);
    return finishRng(advanceStep(rng, { ...base }, incomeMode), rng, base.rngDrawCount);
  }
  if (base.faza === "epilog") {
    if (base.epilogIdx < base.epilog.length - 1) {
      return { ...base, epilogIdx: base.epilogIdx + 1 };
    }
    return { ...base, faza: "final" };
  }
  return base;
};

/**
 * `options` is measurement scaffolding and nothing more: it defaults to the
 * normal game, is never read out of GameState, and never reaches a save or a
 * replay. Every caller inside a measurement run has to pass it to EVERY
 * dispatch, or a single uncontrolled settlement would quietly re-credit the
 * money the run exists to withhold.
 */
export const gameReducer = (
  base: GameState,
  action: GameAction,
  options?: MeasurementOptions
): GameState => {
  const incomeMode: IncomeMode = options?.incomeMode ?? "normal";
  switch (action.type) {
    case "START_GAME":
      return startGame(base, action);
    case "BACK":
      return { ...base, faza: "start" };
    case "TOGGLE_TIMER":
      return { ...base, timerWl: !base.timerWl };
    case "START_CAREER":
      return startCareer(base, action);
    case "PLAY_AGAIN":
      return base.club ? applyStartCareer(base, base.club.clubId, action.seed) : base;
    case "OPEN_OFFERS":
      return openOffers(base);
    case "STALL":
      return stall(base);
    case "CONFIRM_SQUAD_EVICTION":
      return confirmEviction(base, action, incomeMode);
    case "DECIDE":
      return decideCard(base, action, incomeMode);
    case "TICK":
      return countDown(base, 1, incomeMode);
    case "RECONCILE_TIME":
      return countDown(base, action.elapsedSeconds, incomeMode);
    case "ADVANCE":
      return advance(base, incomeMode);
    case "RUN_EPILOGUE":
      return applyEpilogue(base, incomeMode);
    case "ASK_RESTART":
      return { ...base, pytamRestart: true };
    case "CANCEL_RESTART":
      return { ...base, pytamRestart: false };
    case "CONFIRM_RESTART":
      // The manager stays; the previous tenure's club and baseline must not
      // leak into a screen that is about to show a fresh choice.
      return { ...base, faza: "wybor", club: null, careerBaseline: null };
    default:
      return base;
  }
};

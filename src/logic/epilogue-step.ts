import type { GameState } from "../data/types";
import { runEpilogue, runFinale } from "./epilogue";
import type { IncomeMode } from "./income-mode";
import { defined } from "./invariant";
import { pushEvent } from "./push-event";
import { createRng } from "./rng";
import { finishRng } from "./rng-finish";
import { formationOf } from "./squad";

/** RUN_EPILOGUE: seasons 6-8 and the legacy score, written into the state. */
export const applyEpilogue = (base: GameState, incomeMode: IncomeMode): GameState => {
  const rng = createRng(base.rngState);
  const input = {
    kadra: base.kadra,
    kasa: base.kasa,
    europeanCup: base.europeanCup,
    club: defined(base.club, "club"),
    formacja: formationOf(base),
    historia: base.historia,
    odrzuceni: base.odrzuceni,
    legacyHandicap: defined(base.careerBaseline, "career baseline").legacyHandicap,
    membership: base.membership,
    incomeMode,
  };
  // A relegated tenure has no seasons 6-8 to play: the club is no longer
  // in the top flight and the game does not model the one below. runFinale
  // draws nothing, so the rng state is left where the last season put it.
  const result = base.relegated ? runFinale(input) : runEpilogue(rng, input);
  const next: GameState = { ...base };
  result.pages.forEach((s) => {
    pushEvent(next, {
      type: "epilogue",
      nr: s.nr,
      miejsce: s.miejsce,
      pkt: s.pkt,
      naglowki: s.naglowki.map((x) => x.kind),
    });
  });
  if (result.secondChance) {
    next.drugaSzansa = result.secondChance.text;
    pushEvent(next, { type: "secondChance", ceiling: result.secondChance.ceiling });
  }
  // Deliberately not a trace event: the rumour changes nothing the engine
  // computes, so recording it would make the golden traces move for a
  // sentence. It is carried in state for the final screen only.
  next.transferRumour = result.transferRumour;
  pushEvent(next, {
    type: "end",
    dziedzictwo: result.legacy.dziedzictwo,
    kasa: result.legacy.kasa,
    tytul: result.legacy.tytul,
    nastepny: result.legacy.nastepny,
  });
  next.epilog = result.pages;
  next.epilogIdx = 0;
  next.finalne = result.legacy;
  // "final" is the legacy screen every career ends on, not a screen of its
  // own for relegation. A relegated tenure simply skips the epilogue pages
  // between werdykt and it. Going through an empty page list would work by
  // arithmetic (0 < -1 is false) rather than by intent.
  next.faza = base.relegated ? "final" : "epilog";
  return finishRng(next, rng, base.rngDrawCount);
};

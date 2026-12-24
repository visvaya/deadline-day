import { CZAS_BAZOWY } from "../data/balance";
import { clubById } from "../data/clubs";
import { FORMACJE } from "../data/positions";
import type { FormationId, GameState, ScheduleStep } from "../data/types";
import { buildCareerBaseline } from "./career-baseline";
import { freezeSeasonForecast } from "./finance";
import { forecastEvent } from "./forecast-event";
import { zaokr } from "./format";
import { startingMembership } from "./league-membership";
import { clubRating } from "./league-ratings";
import { rollMarket } from "./market";
import { openingBudget } from "./opening-budget";
import { createRng, pick } from "./rng";
import { createSquadFromFormation } from "./squad";
import { rememberSquad } from "./staff-assessment";

/**
 * Mirrors the prototype's startZPoziomem :198-247, now driven by the club the
 * player chose rather than one drawn from a difficulty pool. Shared by
 * START_CAREER and PLAY_AGAIN.
 *
 * The career's first draw is the formation: the old club draw is gone
 * outright (2026-09-14) rather than kept as a dead `pick()` to preserve the
 * old stream position - a club that is chosen, not rolled, has nothing left
 * for that draw to decide.
 */
export const applyStartCareer = (base: GameState, clubId: string, seed: number): GameState => {
  const rng = createRng(seed);
  const club = clubById(clubId);
  const careerBaseline = buildCareerBaseline(clubId);
  const formacja = pick(rng, Object.keys(FORMACJE) as FormationId[]);
  const kd = createSquadFromFormation(rng, FORMACJE[formacja], clubRating(club));
  const firstStep = base.kroki[0] as Extract<ScheduleStep, { typ: "okno" }>;
  // Hoisted out of the object literal below so the draw tally the start
  // event records is written after the market roll by construction, rather
  // than by whichever order the literal's properties happen to be in.
  const rynek = rollMarket(rng, FORMACJE[formacja]);
  const rngDrawCount = rng.draws();

  const budzet = zaokr(openingBudget(clubId), 2);
  // The first season replays Poland's real 2026/27 berths, via the same
  // baseline the verdict and the epilogue will later read - frozen once,
  // read everywhere, never rederived from the raw berth table a second time.
  const europeanCup = careerBaseline.initialEuropeanCup;
  const membership = startingMembership();
  // Frozen after the squad exists and the cup is known, before the first
  // summer card - the first of the spec's two freezing moments.
  const forecast = freezeSeasonForecast({
    squad: kd,
    cup: europeanCup,
    clubShortName: club.shortName,
    formation: FORMACJE[formacja],
    membership,
  });

  return {
    ...base,
    seed,
    club,
    careerBaseline,
    formacja,
    kadra: kd,
    // The club's own money, not a hand-written pool budget: a share of its
    // recurring revenue, floored for playability.
    kasa: budzet,
    rynek,
    krok: 0,
    ruchy: firstStep.ruchy,
    historia: [],
    moje: [],
    odrzuceni: [],
    log: [],
    epilog: [],
    epilogIdx: 0,
    finalne: null,
    werdykt: null,
    drugaSzansa: null,
    transferRumour: null,
    ovrChange: { season: 0, byPlayer: {} },
    wynikSezonu: null,
    // A fresh career starts with no table and no league season: both are
    // overwritten at the first autumn round anyway, but leaving the previous
    // career's copies behind puts dead state into the autosave.
    tabela: null,
    liga: null,
    // Named explicitly because `...base` would otherwise carry the previous
    // tenure's promotions, relegations and its relegation flag into a career
    // that has not played a match yet.
    membership,
    europeanCup,
    seasonForecastExpectedPlace: forecast.expectedPlace,
    seasonForecastEuropeanIncome: forecast.europeanIncome,
    relegated: false,
    // The starting squad is observed from season one: the club has had these
    // players all along, so the coach's first report is written now rather
    // than waiting for someone to open a drawer.
    staffMemory: rememberSquad({}, kd, firstStep.sezon),
    karta: null,
    shownPlayerIds: [],
    czas: CZAS_BAZOWY,
    maxCzas: CZAS_BAZOWY,
    przeciagniecia: 0,
    pytamRestart: false,
    faza: "przeglad",
    // Only decisions taken after the start belong here - the chosen club,
    // the manager and the seed each have their own replay field instead.
    akcje: [],
    cardActions: [],
    decisionIndex: 0,
    trace: [
      {
        type: "start",
        seed,
        clubId,
        club: club.shortName,
        budget: budzet,
        formation: formacja,
        tenureHandicap: careerBaseline.tenureHandicap,
        legacyHandicap: careerBaseline.legacyHandicap,
        rngDrawCount,
      },
      forecastEvent(firstStep.sezon, clubId, kd, forecast),
      {
        type: "window",
        sezon: firstStep.sezon,
        tura: firstStep.tura.toUpperCase(),
        ruchy: firstStep.ruchy,
      },
    ],
    rngState: rng.state(),
    // A fresh career counts from its own seed, not from whatever the
    // previous tenure had drawn.
    rngDrawCount,
  };
};

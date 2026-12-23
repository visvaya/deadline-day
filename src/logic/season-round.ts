import {
  KOSZTY_STALE,
  PUCHAR_POLSKI_PREMIA,
  RELEGATED_COUNT,
  SUPERPUCHAR_PREMIA,
} from "../data/balance";
import type { GameState, LeagueStanding, ScheduleStep } from "../data/types";
import { ageSquad } from "./development";
import { campaignMoney, resolveSeasonalEuropeanOutcome } from "./european-cups";
import { expectedSeasonPoints } from "./expected-points";
import { calculateSeasonRevenue, freezeSeasonForecast, transferBudgetChange } from "./finance";
import { forecastEvent } from "./forecast-event";
import { zaokr } from "./format";
import { creditedIncome, type IncomeMode } from "./income-mode";
import { defined, mapAt } from "./invariant";
import { buildFixtures, emptyStandings, playRounds, sortStandings } from "./league";
import { leagueFixtureOrder, swapTiers } from "./league-membership";
import { clubOvr, clubRating, leagueRatings } from "./league-ratings";
import { rollMarket } from "./market";
import { pushEvent } from "./push-event";
import { shuffle, type Rng } from "./rng";
import { resolveSeasonOutcome } from "./season";
import { fillEmptyPositions, formationOf, squadStrength } from "./squad";
import { rememberSquad } from "./staff-assessment";
import { resolveSuperCup } from "./super-cup";
import { totalPayroll } from "./wages";

type Round = Extract<ScheduleStep, { typ: "runda" }>;

/** One half of the league season, as it has just been played. */
type PlayedHalf = {
  sezon: number;
  klubKrotko: string;
  /** Squad strength the round was played with; the cups read it too. */
  strength: number;
  ratings: ReturnType<typeof leagueRatings>;
  standings: LeagueStanding[];
  own: LeagueStanding;
};

const playHalf = (rng: Rng, state: GameState, k: Round): PlayedHalf => {
  const klubKrotko = defined(state.club, "club").shortName;
  const formacja = formationOf(state);
  const strength = squadStrength(state.kadra, state.europeanCup, formacja);
  // Ratings are rebuilt for each half, so winter transfers only affect the
  // spring round - the same behaviour the old point draw had.
  const ratings = leagueRatings(
    state.kadra,
    state.europeanCup,
    klubKrotko,
    formacja,
    state.membership
  );

  // Draw order: the season's club order is shuffled once, at the autumn
  // round; the spring round reuses it from state. Shuffled over the current
  // membership rather than over the RYWALE constant - after the first
  // promotion the two stop naming the same eighteen clubs, and playRounds
  // would ask for a rating no longer in the league.
  const order =
    k.polowa === 1
      ? shuffle(rng, leagueFixtureOrder(state.membership))
      : defined(state.liga, "league").order;
  const fixtures = buildFixtures(order);
  const base = k.polowa === 1 ? emptyStandings(order) : defined(state.liga, "league").standings;
  const rounds = k.polowa === 1 ? fixtures.slice(0, 17) : fixtures.slice(17);
  const standings = playRounds(rng, rounds, ratings, base);
  state.liga = { order, standings };

  const own = defined(
    standings.find((row) => row.club === klubKrotko),
    "own standings row"
  );
  return { sezon: k.sezon, klubKrotko, strength, ratings, standings, own };
};

const closeFirstHalf = (rng: Rng, state: GameState, half: PlayedHalf): GameState => {
  const { sezon, klubKrotko, standings, own } = half;
  pushEvent(state, {
    type: "half",
    sezon,
    polowa: 1,
    pkt: own.points,
    bz: own.goalsFor,
    bs: own.goalsAgainst,
  });
  state.polowa1 = own.points;
  state.tabela = sortStandings(standings).map((row) =>
    row.club === klubKrotko ? { ...row, isPlayer: true as const } : row
  );
  state.faza = "polSezonu";
  if (state.kroki[state.krok + 1]?.typ === "okno")
    state.rynek = rollMarket(rng, formationOf(state));
  return state;
};

/** The final table, the cups and the one-off money of a finished season. */
const resolveCups = (rng: Rng, state: GameState, half: PlayedHalf, incomeMode: IncomeMode) => {
  const { klubKrotko, strength, ratings, standings } = half;
  const {
    tabela: tab,
    miejsce,
    puchar,
    mistrz,
  } = resolveSeasonOutcome(rng, standings, klubKrotko, strength);
  // Draw order is part of the golden contract: the Polish Cup winner (drawn
  // only when the player didn't win it) and this season's european campaign
  // (resolved only when the player was playing in one) come after the
  // player's own cup draw, before ageSquad's.
  const { polishCupWinner, europeanRun, europeanSpots, nextCup } = resolveSeasonalEuropeanOutcome(
    rng,
    tab,
    puchar,
    klubKrotko,
    state.europeanCup,
    strength
  );

  // The recurring base and the placement ladder are never controlled. The
  // three one-off receipts are, and each is credited BEFORE it reaches the
  // balance, so bilans, kasa, wynikSezonu and everything computed from them
  // agree with one another.
  const europeanIncome = creditedIncome(campaignMoney(europeanRun), incomeMode);
  const polishCupIncome = creditedIncome(puchar ? PUCHAR_POLSKI_PREMIA : 0, incomeMode);
  // Draw order: the european campaign first, the Super Cup after it. Both
  // consume a variable number of draws, so this ordering is part of the
  // golden contract.
  const superCup = resolveSuperCup(rng, tab, polishCupWinner, klubKrotko, ratings);
  const superCupIncome = creditedIncome(superCup?.won ? SUPERPUCHAR_PREMIA : 0, incomeMode);
  return {
    tab,
    miejsce,
    puchar,
    mistrz,
    polishCupWinner,
    europeanRun,
    europeanSpots,
    nextCup,
    europeanIncome,
    polishCupIncome,
    superCup,
    superCupIncome,
  };
};

/** Ageing, retirements and the academy refill that follow a season. */
const developSquad = (rng: Rng, state: GameState, half: PlayedHalf) => {
  const { sezon, klubKrotko, ratings, own } = half;
  const ovrBefore = new Map(state.kadra.map((z) => [z.id, z.ovr]));
  const ownRating = mapAt(ratings, klubKrotko, "own rating");
  const opponents = [...ratings.entries()]
    .filter(([club]) => club !== klubKrotko)
    .map(([, rating]) => rating);
  const overperformed = own.points > expectedSeasonPoints(ownRating, opponents);
  const {
    kadra: aged,
    emeryci,
    odeszli,
  } = ageSquad(rng, state.kadra, { overperformed }, formationOf(state));
  const { kadra: filled, debiutanci } = fillEmptyPositions(
    rng,
    aged,
    clubOvr(clubRating(defined(state.club, "club"))),
    formationOf(state)
  );
  // A debutant called up here joins after development has run, so he dates
  // from the season ahead: the delta screens then read him as unmeasured
  // ("?") rather than measured and unchanged ("0"). kontraktOd keeps the
  // season that ended - it gates PRZEDLUZENIE, and moving it would change
  // the engine and every golden trace. wKlubieOd is display only.
  const nowa = filled.map((z) =>
    debiutanci.some((d) => d.id === z.id) ? { ...z, wKlubieOd: sezon + 1, kontraktOd: sezon } : z
  );
  state.ovrChange = {
    season: sezon,
    byPlayer: Object.fromEntries(
      nowa.flatMap((z) => {
        const before = ovrBefore.get(z.id);
        return before === undefined || before === z.ovr ? [] : [[z.id, z.ovr - before]];
      })
    ),
  };
  state.kadra = nowa;
  // Refresh AFTER development and for the season AHEAD, not the one ending.
  // Anything else would remember a player as he was before he grew, and the
  // academy debutant stamped a moment ago with the season that is CLOSING
  // will not be seen by anyone until the next one - so his single opening
  // entry belongs there too, and he must not also pick one up here.
  state.staffMemory = rememberSquad(state.staffMemory, nowa, sezon + 1);
  return { emeryci, debiutanci, odeszli };
};

/** Moves to the season-end step and prepares what the next season opens with. */
const openNextSeason = (rng: Rng, state: GameState, klubKrotko: string): void => {
  state.krok += 1;
  state.faza = "koniecSezonu";
  const nextStep = state.kroki[state.krok + 1];
  if (nextStep?.typ === "okno") state.rynek = rollMarket(rng, formationOf(state));
  // The second freezing moment: after development, retirements, the refill
  // and the league swap, before the next summer's first card. Skipped when
  // relegation ended the tenure, because there is no season to forecast.
  //
  // Draws nothing, so its position relative to the market roll above is free
  // and cannot move the golden stream.
  if (nextStep?.typ === "okno" && !state.relegated) {
    const forecast = freezeSeasonForecast({
      squad: state.kadra,
      cup: state.europeanCup,
      clubShortName: klubKrotko,
      formation: formationOf(state),
      membership: state.membership,
    });
    state.seasonForecastExpectedPlace = forecast.expectedPlace;
    state.seasonForecastEuropeanIncome = forecast.europeanIncome;
    const clubId = defined(state.club, "club").clubId;
    pushEvent(state, forecastEvent(nextStep.sezon, clubId, state.kadra, forecast));
  }
  // A new season starts from a fresh fixture list and a fresh shuffle.
  state.liga = null;
};

const settleSeason = (
  rng: Rng,
  state: GameState,
  half: PlayedHalf,
  incomeMode: IncomeMode
): GameState => {
  const { sezon, klubKrotko, strength, own } = half;
  const razem = own.points;
  const {
    tab,
    miejsce,
    puchar,
    mistrz,
    polishCupWinner,
    europeanRun,
    europeanSpots,
    nextCup,
    europeanIncome,
    polishCupIncome,
    superCup,
    superCupIncome,
  } = resolveCups(rng, state, half, incomeMode);
  const spadek = miejsce > tab.length - RELEGATED_COUNT;

  const place = totalPayroll(state.kadra);
  const przychod = calculateSeasonRevenue({
    clubId: defined(state.club, "club").clubId,
    place: miejsce,
    europeanPrize: europeanIncome,
    polishCupPrize: polishCupIncome,
    superCupPrize: superCupIncome,
  });
  const bilans = zaokr(przychod - (place + KOSZTY_STALE), 2);

  // Two clubs down, two up. Placed here, after the season and the cups and
  // before ageSquad, because the draw consumes rng and draw order is part of
  // the golden contract.
  state.membership = swapTiers(
    rng,
    state.membership,
    tab.slice(-RELEGATED_COUNT).map((row) => row.club)
  );

  const { emeryci, debiutanci, odeszli } = developSquad(rng, state, half);
  // The board keeps most of the operating result and passes on a share of
  // it. `bilans` below stays the RAW result: the season report goes on
  // showing what the club earned, and only the part that reaches the transfer
  // budget is scaled. Rounding happens here, once, at the call site.
  state.kasa = zaokr(state.kasa + transferBudgetChange(bilans), 2);
  state.tabela = tab;
  state.europeanCup = nextCup;
  state.wynikSezonu = {
    sezon,
    pkt: razem,
    miejsce,
    puchar,
    mistrz,
    bilans,
    place: zaokr(place, 2),
    przychodZLigi: zaokr(przychod, 2),
    spadek,
    emeryci,
    debiutanci,
    odeszli,
    europeanCup: nextCup,
    europeanRun,
    europeanSpots,
    polishCupWinner,
    europeanIncome: zaokr(europeanIncome, 2),
    polishCupIncome: zaokr(polishCupIncome, 2),
    superCup,
    superCupIncome: zaokr(superCupIncome, 2),
  };
  // Relegation ends the tenure here, with no protected year: the remaining
  // seasons are not played and the verdict is computed from what happened.
  // The game has no model of the division below, so there is nothing to play.
  if (spadek) state.relegated = true;
  // updater form: setHistoria((h) => [...h, ...])
  state.historia = [...state.historia, { sezon, pkt: razem, miejsce, puchar, mistrz, spadek }];
  pushEvent(state, {
    type: "season",
    sezon,
    miejsce,
    pkt: razem,
    bilans,
    place: zaokr(place, 2),
    puchar,
    europa: nextCup ?? "brak",
    kampania:
      europeanRun.length === 0
        ? "brak"
        : europeanRun.map((leg) => `${leg.cup}/${leg.stage}`).join(">"),
    kasaEuro: zaokr(europeanIncome, 2),
    kasa: state.kasa,
    sila: zaokr(strength, 2),
    emeryci: emeryci.length,
    bz: own.goalsFor,
    bs: own.goalsAgainst,
    superpuchar: superCup === null ? "brak" : superCup.won ? "wygrany" : "przegrany",
    // The tally AT THIS MOMENT, not the one the state carries: the state's
    // copy is still the dispatch's entry value (finishRng writes it at the
    // very end), and the market roll in openNextSeason will draw more.
    rngDrawCount: state.rngDrawCount + rng.draws(),
  });
  openNextSeason(rng, state, klubKrotko);
  return state;
};

/** Mirrors the prototype's symulujRunde :420-479. `state` is the single, sequentially-computed accumulator. */
export const playRound = (
  rng: Rng,
  state: GameState,
  k: Round,
  incomeMode: IncomeMode
): GameState => {
  const half = playHalf(rng, state, k);
  return k.polowa === 1
    ? closeFirstHalf(rng, state, half)
    : settleSeason(rng, state, half, incomeMode);
};

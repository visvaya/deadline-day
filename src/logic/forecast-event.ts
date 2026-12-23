import { KOSZTY_STALE, leaguePositionPrize } from "../data/balance";
import type { Player } from "../data/types";
import { scaledRecurringRevenue, type SeasonForecast } from "./finance";
import { zaokr } from "./format";
import type { TraceEvent } from "./trace-format";
import { totalPayroll } from "./wages";

/**
 * The trace record of one freeze. The event, not the state, is what an audit
 * reads: `GameState` carries exactly the two frozen fields, so the opening
 * payroll they are judged against has to be written down at the moment it
 * was true.
 *
 * `bilans` excludes the expected european money on purpose - it is the drift
 * control of the spec's chapter 12.2, not the figure the HUD shows.
 */
export const forecastEvent = (
  season: number,
  clubId: string,
  squad: readonly Player[],
  forecast: SeasonForecast
): TraceEvent => {
  const recurringRevenue = scaledRecurringRevenue(clubId);
  const payroll = totalPayroll(squad);
  return {
    type: "forecast",
    sezon: season,
    miejsce: forecast.expectedPlace,
    europa: zaokr(forecast.europeanIncome, 2),
    przychod: zaokr(recurringRevenue, 2),
    place: zaokr(payroll, 2),
    bilans: zaokr(
      recurringRevenue + leaguePositionPrize(forecast.expectedPlace) - payroll - KOSZTY_STALE,
      2
    ),
  };
};

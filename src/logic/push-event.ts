import type { GameState } from "../data/types";
import type { TraceEvent } from "./trace-format";

/** Appends to the trace of a working state the caller owns. */
export const pushEvent = (next: GameState, event: TraceEvent): void => {
  next.trace = [...next.trace, event];
};

import { useCallback, useEffect, useRef, type Dispatch, type RefObject } from "react";

import type { GameAction, GameState } from "../data/types";
import { isResumable } from "../logic/game-save-schema";
import { elapsedWholeSeconds, wouldExpire } from "../logic/time-reconcile";

/**
 * Charges the time a tab spends hidden once. Returns the check the once-a-second
 * timer makes first: `true` means the tab is hidden and this tick must not count.
 */
export const useHiddenTabTime = (
  state: GameState,
  dispatch: Dispatch<GameAction>,
  pendingTimeoutNotice: RefObject<boolean>,
  writeGameSaveWithNotice: (state: GameState, savedAt?: number) => void,
  resumedSave: RefObject<{ savedAt: number } | null>
): (() => boolean) => {
  // Catches the countdown's current `czas` right before the tab goes to the
  // background - the autosave fingerprint in app.tsx only fires on structural change, so
  // without this the last few seconds before backgrounding would be lost.
  // The "visible again" branch is the same-session counterpart to the
  // mount-time reconciliation effect in app.tsx: a mobile browser suspends
  // setInterval while the screen is locked, so without reconciling against
  // the wall clock here, locking the screen would silently freeze `czas`
  // instead of it running out - exactly the loophole this closes.
  const hiddenAtRef = useRef<number | null>(null);
  // Desktop and Android browsers keep firing the timer in a hidden tab. The
  // skipped ticks are a floor for the charge: without it, hides shorter than a
  // second round down to nothing and stop the countdown.
  const skippedTicksRef = useRef(0);
  const skipHiddenTick = useCallback((): boolean => {
    if (document.visibilityState !== "hidden") return false;
    skippedTicksRef.current += 1;
    return true;
  }, []);
  // A page that loads hidden gets no "hidden" event of its own. It has been away
  // since the save it resumed, which app.tsx leaves uncharged until the return.
  useEffect(() => {
    if (document.visibilityState !== "hidden") return;
    hiddenAtRef.current = resumedSave.current?.savedAt ?? Date.now();
  }, [resumedSave]);
  useEffect(() => {
    // While hidden the countdown stands where it was at `hiddenAt`, and the save
    // says so: closing or reloading the tab then charges the whole hidden time,
    // and at least the ticks skipped so far.
    const flush = (): void => {
      if (!isResumable(state)) return;
      const hiddenAt = hiddenAtRef.current;
      const savedAt =
        hiddenAt === null
          ? undefined
          : Math.min(hiddenAt, Date.now() - skippedTicksRef.current * 1000);
      writeGameSaveWithNotice(state, savedAt);
    };
    const onVisibility = (): void => {
      if (document.visibilityState === "hidden") {
        hiddenAtRef.current = Date.now();
        flush();
        return;
      }
      const hiddenAt = hiddenAtRef.current;
      hiddenAtRef.current = null;
      if (hiddenAt === null) return;
      const elapsedSeconds = Math.max(
        elapsedWholeSeconds(hiddenAt, Date.now()),
        skippedTicksRef.current
      );
      skippedTicksRef.current = 0;
      if (elapsedSeconds <= 0) return;
      if (wouldExpire(state, elapsedSeconds)) pendingTimeoutNotice.current = true;
      dispatch({ type: "RECONCILE_TIME", elapsedSeconds });
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
    };
  }, [state, dispatch, pendingTimeoutNotice, writeGameSaveWithNotice]);
  return skipHiddenTick;
};

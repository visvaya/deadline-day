import { useEffect, useRef, type Dispatch, type RefObject } from "react";

import type { GameAction, GameState } from "../data/types";
import { isResumable } from "../logic/game-save-schema";
import { elapsedWholeSeconds, wouldExpire } from "../logic/time-reconcile";

export const useHiddenTabTime = (
  state: GameState,
  dispatch: Dispatch<GameAction>,
  pendingTimeoutNotice: RefObject<boolean>,
  writeGameSaveWithNotice: (state: GameState) => void
): void => {
  // Catches the countdown's current `czas` right before the tab goes to the
  // background - the autosave fingerprint in app.tsx only fires on structural change, so
  // without this the last few seconds before backgrounding would be lost.
  // The "visible again" branch is the same-session counterpart to the
  // mount-time reconciliation effect in app.tsx: a mobile browser suspends
  // setInterval while the screen is locked, so without reconciling against
  // the wall clock here, locking the screen would silently freeze `czas`
  // instead of it running out - exactly the loophole this closes.
  const hiddenAtRef = useRef<number | null>(null);
  useEffect(() => {
    const flush = (): void => {
      if (isResumable(state)) writeGameSaveWithNotice(state);
    };
    // A tab that was never visible gets no "hidden" event of its own.
    if (document.visibilityState === "hidden") hiddenAtRef.current ??= Date.now();
    // Nothing ticks while hidden, so the save written at that moment is still
    // right. Writing it again would move `savedAt` past the hidden time.
    const onPageHide = (): void => {
      if (hiddenAtRef.current === null) flush();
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
      const elapsedSeconds = elapsedWholeSeconds(hiddenAt, Date.now());
      if (elapsedSeconds <= 0) return;
      if (wouldExpire(state, elapsedSeconds)) pendingTimeoutNotice.current = true;
      dispatch({ type: "RECONCILE_TIME", elapsedSeconds });
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [state, dispatch, pendingTimeoutNotice, writeGameSaveWithNotice]);
};

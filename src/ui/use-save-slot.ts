import { useCallback, useEffect, useRef, useState, type Dispatch, type RefObject } from "react";

import type { GameAction, GameState } from "../data/types";
import { isResumable } from "../logic/game-save-schema";
import type { NotificationKind } from "./components/notification-banner";
import { createSaveSlot, type GameSaveLoadResult } from "./game-save";

/**
 * Shown once per run of consecutive failed saves. Never auto-dismisses (product
 * decision, 2026-09-23): a player who misses this would keep playing a career
 * that silently cannot survive a reload.
 */
const SAVE_FAILED_NOTICE =
  "Nie udało się zapisać postępu. Możesz grać dalej, ale po zamknięciu lub odświeżeniu strony ta kariera przepadnie.";
const SUPERSEDED_NOTICE =
  "Ta gra zmieniła się w innej karcie. Zapisze się stan z karty, w której zagrasz jako ostatniej. Odśwież stronę, żeby wczytać najnowszy zapis.";
/** A refresh would find nothing, so this one must not ask for it. */
const REMOVED_NOTICE =
  "Zapis tej gry usunięto w innej karcie. Jeśli będziesz tu dalej grać, gra zapisze się ponownie.";
/** Abandoning a career, or backing out of that, is no claim on the save. */
const RESTART_ACTIONS: ReadonlySet<GameAction["type"]> = new Set([
  "ASK_RESTART",
  "CANCEL_RESTART",
  "CONFIRM_RESTART",
]);

/**
 * Writes the career and keeps two tabs from overwriting each other's: the save
 * belongs to the last tab the player acted in (docs/decisions/autosave.md). A
 * tab that lost it says so until the player acts in it again.
 */
export const useSaveSlot = ({
  state,
  dispatch,
  loaded,
  notify,
  retract,
  shown,
  failureShownRef,
}: {
  state: GameState;
  dispatch: Dispatch<GameAction>;
  loaded: GameSaveLoadResult;
  notify: (text: string, kind: NotificationKind, options: { persistent: boolean }) => void;
  retract: (text: string) => void;
  /** The banner on screen. */
  shown: { readonly text: string } | null;
  /** Set once the failed-save notice is out; the caller resets it for a new career. */
  failureShownRef: RefObject<boolean>;
}) => {
  const [saveSlot] = useState(() => createSaveSlot(loaded));
  // The warning raised since the last takeover, and the one the next
  // successful write makes obsolete.
  const warnedRef = useRef<string | null>(null);
  const obsoleteRef = useRef<string | null>(null);

  /** False when the player has already been told exactly this. */
  const warn = useCallback((): boolean => {
    const text = saveSlot.isEmpty() ? REMOVED_NOTICE : SUPERSEDED_NOTICE;
    if (warnedRef.current === text) return false;
    warnedRef.current = text;
    // The warning takes the failure notice's place, so that one is owed again.
    if (shown?.text === SAVE_FAILED_NOTICE) failureShownRef.current = false;
    notify(text, "neutral", { persistent: true });
    return true;
  }, [saveSlot, shown, failureShownRef, notify]);

  const writeSave = useCallback(
    (careerState: GameState, savedAt?: number): void => {
      const result = saveSlot.write(careerState, savedAt);
      if (result === "superseded") {
        warn();
      } else if (result === "saved") {
        failureShownRef.current = false;
        if (obsoleteRef.current !== null) retract(obsoleteRef.current);
        obsoleteRef.current = null;
      } else if (!failureShownRef.current) {
        failureShownRef.current = true;
        notify(SAVE_FAILED_NOTICE, "neutral", { persistent: true });
      }
    },
    [saveSlot, warn, failureShownRef, retract, notify]
  );

  useEffect(() => {
    const check = (): void => {
      if (saveSlot.changedElsewhere()) warn();
    };
    // `visibilitychange` covers a suspended tab that never got the storage event.
    window.addEventListener("storage", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("storage", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [saveSlot, warn]);

  const takeOver = useCallback((): void => {
    if (!saveSlot.isStale()) return;
    // A warning the player saw before acting goes once this tab's career is
    // stored; one raised by this very action stays.
    const raised = saveSlot.changedElsewhere() && warn();
    // A mark still pending from an earlier takeover stays until a save lands.
    obsoleteRef.current = raised ? null : (warnedRef.current ?? obsoleteRef.current);
    warnedRef.current = null;
    saveSlot.takeOver();
    // Not left to the autosave: an action the reducer turns down changes nothing.
    if (isResumable(state)) writeSave(state);
  }, [saveSlot, state, warn, writeSave]);

  /** For everything the player does; the timer and the catch-up must not use it. */
  const playerDispatch = useCallback(
    (action: GameAction): void => {
      if (!RESTART_ACTIONS.has(action.type)) takeOver();
      dispatch(action);
    },
    [dispatch, takeOver]
  );

  return { playerDispatch, saveSlot, writeSave };
};

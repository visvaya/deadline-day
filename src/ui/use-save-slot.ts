import { useCallback, useEffect, useRef, useState, type Dispatch } from "react";

import type { GameAction, GameState } from "../data/types";
import type { NotificationKind } from "./components/notification-banner";
import { createSaveSlot } from "./game-save";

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
 * Keeps two tabs from overwriting each other's career: the save belongs to the
 * last tab the player acted in (docs/decisions/autosave.md). A tab that lost it
 * says so until the player acts in it again.
 */
export const useSaveSlot = (
  dispatch: Dispatch<GameAction>,
  notify: (text: string, kind: NotificationKind, options: { persistent: boolean }) => void,
  retract: (text: string) => void
) => {
  const [saveSlot] = useState(createSaveSlot);
  // The warning raised since the last takeover, if any.
  const warnedRef = useRef<string | null>(null);
  /** False when the player has already been told exactly this. */
  const warn = useCallback((): boolean => {
    const text = saveSlot.isEmpty() ? REMOVED_NOTICE : SUPERSEDED_NOTICE;
    if (warnedRef.current === text) return false;
    warnedRef.current = text;
    notify(text, "neutral", { persistent: true });
    return true;
  }, [saveSlot, notify]);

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
    const raised = saveSlot.changedElsewhere() && warn();
    // A warning the player saw before acting has done its job.
    if (!raised && warnedRef.current !== null) retract(warnedRef.current);
    saveSlot.takeOver();
    warnedRef.current = null;
  }, [saveSlot, warn, retract]);

  /** For everything the player does; the timer and the catch-up must not use it. */
  const playerDispatch = useCallback(
    (action: GameAction): void => {
      if (!RESTART_ACTIONS.has(action.type)) takeOver();
      dispatch(action);
    },
    [dispatch, takeOver]
  );

  const writeSave = useCallback(
    (state: GameState, savedAt?: number) => {
      const result = saveSlot.write(state, savedAt);
      if (result === "superseded") warn();
      return result;
    },
    [saveSlot, warn]
  );

  return { playerDispatch, saveSlot, writeSave };
};

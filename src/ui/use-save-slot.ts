import { useCallback, useEffect, useRef, useState, type Dispatch } from "react";

import type { GameAction, GameState } from "../data/types";
import type { NotificationKind } from "./components/notification-banner";
import { createSaveSlot } from "./game-save";

const SUPERSEDED_NOTICE =
  "Ta gra zmieniła się w innej karcie. Zapisze się stan z karty, w której zagrasz jako ostatniej. Odśwież stronę, żeby wczytać najnowszy zapis.";

/**
 * Keeps two tabs from overwriting each other's career: the save belongs to the
 * last tab the player acted in (docs/decisions/autosave.md). A tab that lost it
 * says so once, until the player acts in it again.
 */
export const useSaveSlot = (
  dispatch: Dispatch<GameAction>,
  notify: (text: string, kind: NotificationKind, options: { persistent: boolean }) => void
) => {
  const [saveSlot] = useState(createSaveSlot);
  const warnedRef = useRef(false);
  const warn = useCallback((): void => {
    if (warnedRef.current) return;
    warnedRef.current = true;
    notify(SUPERSEDED_NOTICE, "neutral", { persistent: true });
  }, [notify]);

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

  /** For everything the player does; the timer and the catch-up must not use it. */
  const playerDispatch = useCallback(
    (action: GameAction): void => {
      if (saveSlot.changedElsewhere()) warn();
      saveSlot.takeOver();
      warnedRef.current = false;
      dispatch(action);
    },
    [saveSlot, dispatch, warn]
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

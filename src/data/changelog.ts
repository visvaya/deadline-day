/**
 * One release of the change history. The entries are data, not code: they live in changelog.json,
 * which the build emits as a file of its own, so they stay out of the JavaScript the player downloads
 * to start the game.
 */
export type ChangelogEntry = {
  version: string;
  date: string;
  notes: readonly string[];
};

/**
 * The version the player reads, and nothing else. The save file's engine
 * guard lives in src/logic/engine-version.ts - pointing it here was how it
 * came to accept saves from three different engines, because this number
 * moves when there is news and an engine changes whether or not there is.
 */
export const CURRENT_VERSION = "0.42.11";

/**
 * The changelog note of a version the player never sees a difference in (a
 * dependency update, a refactor). `pnpm version:bump` writes it for any title
 * that is not a feat or a fix. Owner's decision of 2026-11-02.
 */
export const TECHNICAL_CHANGES_NOTE = "Drobne poprawki techniczne.";

/** Shown under the change history while saves are not migrated between engine versions. */
export const DEVELOPMENT_NOTICE =
  "Wersja rozwojowa: partia w toku i zapisane kariery mogą przepaść po aktualizacji gry.";

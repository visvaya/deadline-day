# Autosave of a game in progress

Decision of 2026-08-13: closes the technical debt of "no persistence".

## Context: two independent causes of a refresh

The player reported that the game restarts from scratch after switching the app on a phone or after the screen dims for a moment. An investigation of the code found two separate causes, both real:

**1. Vite HMR client (`pnpm dev` only).** `node_modules/vite/dist/client/client.mjs:997-1004`: after the `vite:ws:disconnect` event the client logs "server connection lost. Polling for restart...", waits for the first successful ping and **unconditionally calls `location.reload()`**. The player tested through `pnpm dev --host` over Wi-Fi; the phone screen going dark breaks the websocket, so on return the reload is guaranteed, regardless of whether the browser evicted the tab from memory at all. This cause does not exist on the built bundle: `vite preview` and ordinary hosting do not inject the HMR client.

**2. The mobile browser evicting the tab from memory (applies to production).** The whole `GameState` lived only in `useReducer` (`src/ui/app.tsx`). In `src/` there is no `location.reload()`, `meta refresh`, service worker or a `key` remounting the tree; after the tab was recovered React started from `initialState()`.

Autosave closes both causes at once: even if the page reloads (for any reason), the game returns at the same place.

## Design: a snapshot of the whole state, not a replay of actions

`GameState` is fully serialisable to JSON (only primitives, arrays and plain objects), and `rngState: number` plus the pure `gameReducer` make the restored snapshot an exact continuation, bit for bit: exactly the same mechanism that the golden master uses for comparisons.

We considered a replay of `state.akcje` (a smaller save, already in `game-archive.ts` for finished games), but the token list records only card decisions (`START:*`, `BIERZ`, `TARG`, `PAS`, `CZAS`), without structural actions (`OPEN_OFFERS`, `ADVANCE`, `RUN_EPILOGUE`); it would restore the state after auto-advancing to the nearest decision, not the screen the player was really on (e.g. the market overview between cards). The snapshot also has the advantage that it does not depend on `src/logic/simulate.ts`.

Implementation: `src/ui/game-save.ts` (reading and writing `localStorage`) and `src/logic/game-save-schema.ts` (shape, schema version and validation on read, since 2026-11-15), the key `deadline-day:game-save`, modelled on `src/ui/game-archive.ts` (the same style of shape validator, the same `schemaVersion` pattern).

## Rule: we save only gameplay phases

`RESUMABLE_PHASES` in `game-save-schema.ts`: `przeglad`, `okno`, `polSezonu`, `koniecSezonu`, `werdykt`, `epilog` and, since 2026-09-14, `final`. The save is erased in `start` and `wybor`, so abandoning a career (`CONFIRM_RESTART` → `wybor`) and starting the next one clear it by themselves. Only the tab that loaded or made this save itself erases it (below, "Two tabs").

**`final` joined on 2026-09-14, and it is worth recording why, because the original exclusion sounded reasonable.** The argument was that a finished game is already kept by the archive (`saveFinishedGame`). It keeps **the result, not the screen**, though: an archive entry carries the club, the title, the legacy points, the number of signed players and the replay, and not one line of „ten, któremu odmówiłeś” (the one you turned down), nor the headings, nor „Wyjątkowych historii” (Exceptional stories). Switching the tab on the legacy screen therefore erased the **entire payout** for eight to twelve minutes of play, leaving a row in the table, and exactly in the situation this save was created for: a mobile browser evicting the tab from memory. A save in `final` breaks nothing, because `saveFinishedGame` is idempotent, and the next career goes through `wybor` anyway.

## Guard: `engineVersion`

The save is rejected when `engineVersion` (stamped from `ENGINE_REVISION` in `src/logic/engine-version.ts`) does not match the current engine version. A deliberate decision: an engine change (new mechanic, change of the `GameState` shape) invalidates old saves instead of trying to migrate them; nobody has any saves in progress yet, so the cost of this decision is zero today and low in the future (one lost game in progress, not the whole career: finished games live separately in the archive).

## Escape hatch: `?reset` in the URL

`inspectGameSave()` erases the save and returns `empty` when `window.location.search` contains `reset`. It gives the player (and the developer when debugging) a sure way out of a possibly poisoned save without opening devtools.

After erasing, the `reset` parameter itself disappears from the address (`dropResetParam`, `history.replaceState` in an effect; since 2026-12-23). Left in the address, it erased the new career on every further reload.

## Saving by fingerprint, not on every render

`TICK` changes `czas` every second; stringifying the whole state once per second on a phone would be wasteful. `saveFingerprint()` in `game-save.ts` builds a short string from the structural fields (`faza`, `krok`, `ruchy`, `decisionIndex`, `przeciagniecia`, `epilogIdx`, `timerWl`, the id of the player on the card): the save goes out only when the fingerprint changes, that is, once per player action. In addition, `visibilitychange → hidden` and `pagehide` force a save just before going to the background, to capture the current `czas`, which the fingerprint does not track.

## Two tabs: the save belongs to the tab the player last acted in (2026-12-23)

There is one save, and there can be several tabs. A tab with an older state overwrote it on close or when going to the background. A tab on the start screen erased a career started next to it.

Rule:

- **A player action takes over the save.** Every action from the screen goes through `playerDispatch` (`src/ui/use-save-slot.ts`), and from that moment this tab may save. If someone else changed the save in the meantime, the tab saves immediately, also when the action changes nothing in the game. Exception: abandoning a career (`ASK_RESTART`, `CANCEL_RESTART`, `CONFIRM_RESTART`) takes over nothing. Opening the question, cancelling it, a background save and a timer under an open question leave someone else's save alone.
- **On its own, nobody overwrites someone else's save.** The timer, background time reconciliation and the save on `visibilitychange`/`pagehide` go through the ordinary `dispatch`. When someone else changed the save, they neither save nor erase.
- **Only the save's owner erases it.** A tab removes only what it loaded or saved itself. Abandoning a career in a tab with an older state leaves the career from the other tab. A tab that had no career erases nothing. Two exceptions erase the save without this check, because they are the player's explicit request for a clean start: the „Porzuć zapis i zacznij od nowa” (Discard the save and start over) button on the error screen (`src/ui/components/error-boundary.tsx`) and the `?reset` parameter.
- **The tab tells the player about it.** A persistent banner: „Ta gra zmieniła się w innej karcie. Zapisze się stan z karty, w której zagrasz jako ostatniej. Odśwież stronę, żeby wczytać najnowszy zapis.” (This game changed in another tab. The state from the tab you play in last will be saved. Refresh the page to load the newest save.) When the save was removed, a refresh would load nothing, so the banner reads: „Zapis tej gry usunięto w innej karcie. Jeśli będziesz tu dalej grać, gra zapisze się ponownie.” (The save of this game was removed in another tab. If you keep playing here, the game will save again.) The banner appears only in a tab that has its own career. An action by a player who saw it earlier closes it after a successful save. A banner triggered only by this action stays. A failed-save banner that this banner replaced comes back if the save still keeps failing; one closed by the player does not come back.

The revision of the save is its text in `localStorage` (`createSaveSlot` in `game-save.ts`): before saving and erasing, the tab compares it with what it last saw itself. The save format does not change. The `storage` listener alone is not enough, because a sleeping tab can miss the event. The listener (together with `visibilitychange`) serves only to make the banner appear at once. The comparison and the save are not atomic between tabs: two tabs saving at the same moment can pass each other, and this risk is accepted.

Rejected: a read-only tab until refresh (a player who keeps playing in the old tab would lose progress) and an automatic reload of the old tab (two visible tabs would reload each other).

## Background timer: reconciling with the system clock (revision 2026-08-13)

The first version of this decision assumed that the countdown simply keeps ticking in the background unchanged. In practice a mobile browser with the screen off **suspends JavaScript execution**, so the `setInterval` driving `TICK` is suspended too: `czas` would freeze at the value from before the screen went off, which would give the player free, unlimited time for a decision at every screen-off. No web page can force the browser not to suspend JS in the background: it is battery protection at the system level, not something to work around.

Instead, the counter is reconciled against the **system clock** on every return to the game, not against timer ticks. A new, pure reducer action:

```ts
{ type: "RECONCILE_TIME"; elapsedSeconds: number }
```

(`src/data/types.ts`, handling in `src/logic/game-reducer.ts`): it reuses exactly the same path as a `TICK` expiry (`decide(rng, base, "pass")`), only for any segment of time instead of one second. It is never dispatched by `autoAdvance`/`simulateGame`/golden headless, so the golden master and replays stay untouched.

UI dispatches this action with the real time gap in two places (`src/ui/app.tsx` and `src/ui/use-hidden-tab-time.ts`):

1. **Resume after a reload**: `savedAt` from the save (`game-save.ts`) against `Date.now()` on mount.
2. **The same session, without a reload** (the browser suspended the tab but did not evict it): the pair of `visibilitychange` events (`hidden` remembers the timestamp, `visible` computes the difference).

If the difference is smaller than the remaining `czas`, the counter simply catches down: the player returns to the same card with less time. If the difference is greater or equal, the card is automatically passed exactly as if it had expired in the foreground: **always only one card**, regardless of how long the player was away (there is no cascading auto-pass of further cards for time they never saw).

**A hidden tab (2026-12-23).** Desktop and Android browsers still fire the timer in the background, so ticks in a hidden tab do not count, and the time is charged once, on return (`src/ui/use-hidden-tab-time.ts`). The skipped ticks are the lower bound of the charge, so that a hiding shorter than a second does not stop the counter. A save from a hidden tab carries `savedAt` from the moment of hiding, moved back if needed so that it covers the skipped ticks. A reload of a hidden tab charges nothing: the whole break is reconciled once, on return, so one absence passes at most one offer.

**The notice „Czas na podjęcie decyzji minął. Przechodzisz do kolejnej oferty/ekranu.”** (Time to make a decision has passed. You are moving to the next offer/screen.) appears only when the reconciliation actually expired the card: computed synchronously *before* the dispatch (`wouldExpire()` in `app.tsx`), to avoid flicker: the generic banner „Wznowiono przerwaną partię.” (Resumed an interrupted game.) and the specific banner „Czas minął...” (Time is up...) never show one after the other in the same frame.

The same message also appears on a normal timer expiry in the foreground (`TICK`, the player actively looking at the screen): before, auto-pass after 15 seconds ran out was completely silent, which in itself was a source of confusion independent of the screen going off.

### Fix 2026-08-13: relaying the notice through a reload

The first version of the mechanism had a gap found on a live example: the player turns the screen off with about 3 s left on the timer and returns after about 5 s. The `visibilitychange → visible` event **correctly** detects the expiry in the same session and shows the „Czas minął” banner, but that is transient React state. If the page then reloads a moment later anyway (typically: the Vite HMR client finishes reconnecting the websocket only *after* the tab returns to the foreground and then calls `location.reload()`), that banner disappears with the whole component tree. The new mount already sees a freshly drawn card with the full `czas` and a `savedAt` stored a moment ago; from its point of view the time difference is negligible, so it correctly (but wrongly from the player's perspective) recognises this as an ordinary resume, not a timeout. Effect: the screen "blinks" the correct message, then replaces it with „Wznowiono przerwaną partię.”

Fixed with a short-lived relay in a separate key `deadline-day:pending-timeout-notice` (TTL 10 s, `game-save.ts`): every time the „Czas minął” banner actually shows (whether from `TICK` or from `RECONCILE_TIME` on any path), `markPendingTimeoutNotice()` writes a timestamp. The next mount checks `peekPendingTimeoutNotice()` **before** the fresh calculation from the clock: if the flag is current, the result is `"timedOut"` regardless of the fact that on this particular mount there is nothing left to reconcile (the read is non-destructive, safe under StrictMode's double call; clearing the flag is a separate, unconditional effect, idempotent like `removeItem`).

By the way, the banner for both cases (`"resumed"` and `"timedOut"`) now shows **synchronously**, at once with `resumeNotice`, instead of waiting for the `RECONCILE_TIME` dispatch to actually resolve the card and change `state.log`; that deferred mechanism no longer made sense, since the source of truth for "is this a timeout" can be both a fresh calculation from the clock and a relay from the previous session.

**A pitfall on the way, unrelated to this particular gap:** the `latestCzas` counter (used by the `TICK` effect to know whether *this particular* tick will expire the card) had to be assigned directly during render, not through a separate `useEffect`: with a series of ticks bunched into one batch (which in tests `vi.advanceTimersByTimeAsync` reveals with one big jump), the mirror effect would not have time to run between successive ticks, so the reference would see the same, stale value all along.

## Deliberately rejected

- **The „Kontynuuj partię” (Continue game) button.** Instead of an extra step on the player's side, resuming is silent: the game returns exactly where it was (with time possibly caught down), with an informational banner (the same `NotificationBanner` that transaction notifications use).

## Note on the save format: a field added later is always a migration

Adding a field to the saved state requires a migration that fills it for old saves. Treating a missing field as "not done yet" looks like a safe default choice, but for a player returning after a break it can trigger false behaviour: an old save does not mean "not done", only "recorded before this field".

## Versioning: the guard watched a number nobody moved (2026-08-17)

Reported in a code review. `readGameSave` rejected a save when `engineVersion` did not match the current one, so the guard worked correctly. The problem was what it looked at: `CURRENT_VERSION` from `src/data/changelog.ts`, the version **visible to the player**.

These two things change for completely different reasons. The changelog version moves when there is something to tell the player; the engine changes behaviour whether or not there is. **`CURRENT_VERSION` stood at 0.82 through replacing the season core with a match engine, rebuilding positions into formations and two threshold recalibrations**, and the guard let saves through the whole time, because the number matched.

### Separation

| Constant | Where | When it moves |
| --- | --- | --- |
| `CURRENT_VERSION` | `src/data/changelog.ts` | when there is something to tell the player |
| **`ENGINE_REVISION`** | `src/logic/engine-version.ts` | **with every change to the reducer's behaviour** |

`schemaVersion` stays unchanged and guards something third: the **shape** of the save. A save can have a valid shape and an outdated meaning; these are two different failures and they have two different guards.

## Schema 9: migration of analyst metric identifiers (2026-09-03)

The metrics audit changed two identifiers stored on the active card: `goalsPreventedRate` → `goalsPreventedPer90` and `dangerousOpponentHalfRecoveryPct` → `dangerousOpponentHalfRecoveriesPer90`. This is a change of the save shape, so `schemaVersion` rose from 8 to 9 despite an unchanged engine version.

Saves of versions 7 and 8 are migrated: old IDs are replaced with new ones, the percentile stays unchanged, and the purely presentational `value` is recalculated according to the current `displayScale`. A current version 9 save does not accept the old IDs. The stability of `metricDelta` is protected by a separate map of old seed inputs in `src/logic/analyst-report.ts`, so the name migration alone does not re-roll the player's quality.

## Schema 10: metres instead of yards in Positioning Error Average (2026-09-03)

`Positioning Error Average` keeps the source meaning of distance in StatsBomb's yard coordinate system, but the presentation for the player uses metres. The range `1,25…3,25 yd` was converted with the factor `1 yd = 0,9144 m` to `1,14…2,97 m`. The active card also stores the derived `value`, which is why `schemaVersion` rose from 9 to 10 despite an unchanged engine.

A version 9 save already has the current metric IDs: on read it keeps the percentiles and recalculates the values according to the metric scale. Migrations of versions 7 and 8 still first fix the old IDs and then perform the same conversion. A current version 10 save does not accept the old IDs.

## Schema 12: frozen season forecast (2026-09-10)

The economy activation added two fields to the state: `seasonForecastExpectedPlace` and `seasonForecastEuropeanIncome`. The save shape changed, so `schemaVersion` goes from 11 to 12.

**They are not migrated, and that is the essence of these fields.** Both quantities were *frozen* at a concrete moment of the season that a version 11 save did not record. Recomputing them on read would give the player a forecast that moved although nothing happened, and a default zero would forecast a season from zeroth place, which reads like a credible number, not like a broken save. The shape guard therefore checks both fields as present and finite, just like the draw counter from schema 11.

In practice saves from before the activation fall off a line earlier anyway, because `ENGINE_REVISION` went up together with the economy. The version 11 branch stays in the code for the contract it documents, not as a live migration path, for exactly the same reason as branches 7–10.

### Enforcement instead of remembering

Bumping `ENGINE_REVISION` cannot depend on whether someone remembered. `tests/golden/engine-revision.test.ts` computes the SHA-256 hash of all golden traces and compares it with the stored value: **the traces change if and only if the reducer behaves differently**, so they are the engine's own fingerprint.

After a deliberate `pnpm golden:retrace` the test fails and forces two things in the same commit: bumping `ENGINE_REVISION` and pasting the new hash. A second test ensures that the value stored in the test matches the one shipped in the game; otherwise one could update only the hash and bypass the whole mechanism.

Checked by deliberately breaking one trace: the test catches the change and says in its message what to do.

### Replays

`engineVersion: "reducer-v1"` was written into every replay file and **read by nothing**. The contract existed in prose only. Now `tests/golden/headless.test.ts` checks it against `GOLDEN_V1_ENGINE_VERSION` in `tests/golden/headless.ts`, a constant with a name and a rationale. A replay whose action vocabulary no longer matches the reducer fails with the message "re-record with `pnpm golden:record`" instead of going on and falling over an incomprehensible trace difference.

## Schema 16: amount of the rejected offer, without `Offer.tekst` (2026-10-08)

Two shape changes in one bump from 15 to 16. `odrzuceni` carries `{ player, fee }` pairs instead of players alone: the legacy screen shows in the „ten, któremu odmówiłeś” line the amount from the moment of „pas”, including the stalling markup (owner's decision of 2026-10-08). The active card loses the `tekst` field, which the UI never displayed.

**Without migration.** Nobody stored the amounts from before the change, so a version 15 save has nowhere to take them from, and a default zero would give a false „przy kwocie 0,00 mln €” (at the amount of 0.00 m EUR). A version 15 save is rejected, which is acceptable in the development phase. `ENGINE_REVISION` stays: the engine draws and decides the same, and the golden traces did not change.

## Autosave of setup screens: a separate key `deadline-day:setup-draft` (2026-09-21)

The product owner asked in general terms for "autosave on every screen". `deadline-day:game-save` covers only the phases of the career proper (`RESUMABLE_PHASES` above): its guard requires a complete `club`, `manager` and `careerBaseline`, which the two setup screens (`manager-screen.tsx`, `club-select-screen.tsx`) by definition do not have yet. **Loosening that guard was ruled out**: its rigour is the point of its existence, and loosening it for the setup phase would weaken it for every other caller.

Instead: a separate key `deadline-day:setup-draft`, its own simple shape and `schemaVersion: 1` from the first save, read only by the two setup screens. Implementation: `src/ui/setup-draft.ts`.

### What is saved

Only what the player typed or chose: never anything derived from the engine (no `CareerBaseline`, generated squad, seed):

- `firstName`, `lastName`: raw, not yet confirmed text from the manager form fields. Saved on EVERY change, regardless of whether `validateManagerIdentityFields` would consider it valid at that moment: this is a draft of what the player typed, not a record of what passed validation.
- `timerWl`: the timer choice from screen 1.
- `step`: which of the two screens the player currently sees (`"manager"` or `"club"`), saved on mount of each of them, so it reflects the current screen even before anything has changed on it yet.
- `clubId`: the chosen club from screen 2.

### Validation on read: field by field, never the whole payload at once

`parseSetupDraft` never trusts the storage: an unknown `clubId` (verified through `clubById`), a wrongly typed or pathologically long first/last name, an unknown `step` value: each of them falls off separately, dropping to its own default, and the rest of the valid fields stays. The whole payload falls off only when the value is not an object at all or `schemaVersion` does not match: exactly the same split as in `migrateStoredUiPreferences` (`ui-preferences.tsx`), whose shape this module deliberately copies.

### Merging writes, not overwriting

`writeSetupDraftFields` does read-modify-write: the manager screen does not know the chosen club, the club screen does not know the first and last name, so each writes ONLY its own fields, and the other set of fields survives untouched. A write on a damaged entry merges onto default values (`DEFAULT_DRAFT`), never on remnants of damaged data.

### Resume: restart up to the right step, not just filling in fields

Resume restores not only the content of the fields but also **the screen itself**: on mount, when there is no career to resume (`inspectGameSave()` returns something other than `"loaded"`), `app.tsx` reads the draft and, if `step === "club"`, recreates the `"wybor"` phase by calling `gameReducer(initialState(), {type: "START_GAME", manager: {...}})`. This is the same pure reducer transformation as on every „Dalej” (Next) on the live form: not a separate, duplicated copy of the validation. An invalid first name saved while typing (too short, because the player has not finished yet) simply leaves `faza` at `"start"`, exactly as if the same form had rejected the same value live (crude words are the exception: only the form checks them, before it writes `step: "club"`), and the raw text returns to the fields anyway through a separate fallback (`draftPrefillRef`), regardless of whether it would pass validation.

The chosen club returns through `initialSelectedClubId` on `ClubSelectScreen`, read from the same one-time read on mount of `App` (the same pattern as `resumedSaveRef` for `game-save.ts`).

### Which key wins when both exist

**A career in progress always wins.** If `inspectGameSave()` returns `"loaded"`, the draft is erased at once (`clearSetupDraft()`): it is by definition outdated, since a real career exists. The draft is also erased on `START_CAREER` (in the `onStart` handler of the club screen, before the dispatch goes out) and, just in case, on every write to `game-save` (`isResumable(state)` in the fingerprint effect in `app.tsx`), so no path leading to a real career (including `PLAY_AGAIN`) leaves behind a draft that could surface after that career ends.

## A failed save stops being silent (2026-09-23)

Until now `writeStoredJson` (`src/ui/local-storage.ts`) swallowed every `setItem` error (private mode, exceeded limit, blocked API) and returned `void`: the player could play a whole career believing it is saved, and lose it on the first page refresh. Product owner's decision: two saves whose loss really costs the player get a warning; two whose loss costs seconds stay silent.

### What got a warning

- **Career autosave** (`writeGameSave`, called from the fingerprint effect and from the flush of `visibilitychange`/`pagehide` in `src/ui/use-hidden-tab-time.ts`). A failed save shows the banner:

  > Nie udało się zapisać postępu. Możesz grać dalej, ale po zamknięciu lub odświeżeniu strony ta kariera przepadnie.

  ("Saving progress failed. You can keep playing, but after closing or refreshing the page this career will be lost.")

- **Archive of finished games** (`saveFinishedGame`, `src/ui/game-archive.ts`). A failed save shows the banner:

  > Nie udało się zapisać wyniku w archiwum. Partia jest zakończona, ale nie pojawi się na liście wyników.

  ("Saving the result in the archive failed. The game is finished, but it will not appear on the results list.")

Both banners **do not disappear by themselves**: `bannerAutoDismiss` in `app.tsx` now checks, in addition to the existing focus hold (a11y, see above), also `notification.persistent`, a flag carried on the notification itself, not derived from its content. The banner closes only by a player action: the button, Escape or a swipe, exactly as the focus-held banner already worked; the same `autoDismiss={false}` mechanism handles both cases.

### What stays silent

**The setup screens draft and UI preferences.** Losing a typed name or a chosen theme costs seconds to recreate; a warning before the career even began would be noise, not help. `writeStoredJson` in `setup-draft.ts` and `ui-preferences.tsx` still ignores the return value: it compiles unchanged, because `writeStoredJson` now returns `boolean` instead of `void`, and an unread result is valid TypeScript.

### Once per series of failures, not every time

A repeated save error (e.g. a permanently blocked `localStorage`) would show the same banner after every player decision if the counter had no memory. Instead, two flags in refs (`saveFailureNoticeShownRef`, `archiveFailureNoticeShownRef` in `app.tsx`) guard "once per series": after the banner is shown, further failed saves of the same mechanism stay silent until some save succeeds; then the flag returns to `false`, and the next failure shows the banner again. This is **UI state, not game state**: it lives in a ref, not in the reducer, so it never reaches the golden master or the save itself.

The notification has one slot (`notification` in `app.tsx`, the same rule as with the focus hold above), so a failed-save warning that lands on the screen with another banner already open simply replaces it, just as a further failed save of another mechanism would replace it (e.g. an archive warning over a still open career warning). The opposite direction is different: an ordinary decision notification (e.g. „Pas: ...”) never replaces a live persistent warning until the player closes it (decision of 2026-09-23); without this rule the next player decision simply overwrote the slot with its ordinary notification, and the "once per series" counter did not let the warning come back until some save succeeded. Under a permanently blocked storage, typical for private mode, that save never succeeded, so the warning disappeared for the rest of the session after the first click. The compromise is deliberate: the decision card stays hidden while the warning stands on the screen, because losing a career costs more than one late transaction notification, and the player can close the warning at any moment: with the button, the Escape key or a swipe. After closing, ordinary notifications return to their previous behaviour unchanged.

A new career (`START_CAREER` or `PLAY_AGAIN`) resets both "once per series" flags regardless of whether the previous save succeeded: blocked storage at the start of a new career is just as unsaved a career as the previous one, so the warning must come back, not stay silent from the previous run.

### Return value contract

`writeStoredJson` returns `true` when the save actually landed in storage, `false` when `setItem` threw or `window` is undefined. `writeGameSave` returns the saved text or `null`. `saveFinishedGame` returns `true` also for hitting the idempotent early return (an entry with the given id already exists): this is a success from the player's point of view, not a save failure, and `false` only when the save actually failed.

## Keys in `localStorage` (list, state 2026-10-07)

Every key has a `schemaVersion` from the first save. When a key is added or disappears, update this list in the same change.

| Key | Module | What it carries |
| --- | --- | --- |
| `deadline-day:game-save` | `src/ui/game-save.ts` | autosave of the game in progress, so that a page reload (deliberate or forced by a mobile browser evicting the tab from memory) does not erase the career |
| `deadline-day:setup-draft` | `src/ui/setup-draft.ts` | autosave of the two setup screens before a career exists (manager, timer, club, step); a separate, looser shape guard than `game-save.ts`, because the setup phase has no `club`/`manager`/`careerBaseline`. When both keys exist, the save in progress wins |
| `deadline-day:game-archive` | `src/ui/game-archive.ts` | finished games with a replay (`ReplayV2`) |
| `deadline-day:ui-preferences` | `src/ui/ui-preferences.tsx` | interface preferences |
| `deadline-day:pending-timeout-notice` | `src/ui/game-save.ts` | short-lived timestamp (TTL 10 s) of the „Czas minął” banner; carries no game state |

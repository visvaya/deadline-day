# Installation and play without a network (PWA)

Decision of 2026-11-02: the game is installable (manifest, icons 192 and 512 px) and starts without a network after a single visit. Model: the sister project Telemark, whose service worker went through several fixes in production; the core of those fixes is ported, without the offline-status layer and messages.

## How it works

- `pnpm build` runs `scripts/write-service-worker.mjs` after `vite build`: the list of all files in `dist/` (except `_headers`, `release.json`, `.well-known/security.txt`, because it has an expiry date, the worker itself, and `crests/`, sixty club crests of about 2 MB together that are fetched on demand) with SHA-256 goes into the template `scripts/service-worker-template.js` and produces `dist/sw.js`. Every release therefore has a worker that differs byte for byte, and a cache named after a hash of all files, the crests included. A build without file changes gives the same worker.
- **Club crests live in a runtime cache tied to the release.** A crest is not in the install list; the first fetch of `/crests/...` goes to the network and is stored in a second cache of the same release (named after the same hash), and every later request is answered from there, including offline. The cache is removed together with the release's cache when the start page of the next release runs; until then an older release's cached crest still answers a page of the old release during an update. A 404 or a failed connection is not stored. The page of the first visit is not controlled by the worker, so the crests seen in that visit are not stored until the next load.
- **Installation is all or nothing.** The worker fetches every file bypassing the browser cache, without redirects, checks the hash and only then stores it. One bad file (e.g. a deployment in progress: old worker, new files) aborts the installation and leaves no part of the release; the previous one keeps working.
- **No `skipWaiting` and no `clients.claim`.** The page always gets the document and scripts from one release. A new release waits until the player closes all game windows, or installs immediately on request from the start screen.
- **The previous release stays until the page of the new one starts** (Telemark's lesson). Right after an update the browser may still serve the page of the old release once more and switch the worker under it; that page asks for scripts and fonts the server no longer has and gets them from the old release's cache. The old cache is removed only by the start page of the new release served from its own cache, and only when nothing newer is installing or waiting. Only caches with the game prefix are removed; the worker never touches `localStorage` (saves).
- A request that the network does not serve gets `Response.error()` instead of a rejected promise (Telemark's lesson: Firefox reported it as a worker error).
- Headers (`public/_headers`): `no-cache` for `/sw.js` and the manifest, the type `application/manifest+json`, and in the CSP `worker-src 'self'` and `manifest-src 'self'`. `/assets/*` stays at `no-cache` (reason in the file).

## Update on request

Owner's decision of 2026-11-02: a button on the start screen, in the „Historia zmian” (Changelog) section, right under the warning that a game in progress may be lost after an update. During a career nothing is shown: the game has no menu there, and an installation in the middle of a game with a new engine version would erase the career in progress (`readStoredState` rejects a save with a different `ENGINE_REVISION`).

`src/ui/game-update.ts`: „Szukaj aktualizacji” (Check for updates) first asks the server directly (`HEAD /sw.js`, which the worker passes through to the network), because without a network Chromium ends `registration.update()` without an error and an offline player would read „Masz najnowszą wersję” (You have the latest version). Then it calls `registration.update()` and says what it found (latest, downloading, ready, no network, game still saving). A ready version turns the button into „Zainstaluj nową wersję” (Install the new version): the page sends the worker the message `deadline-day:take-over`, the worker calls `skipWaiting`, and the page reloads when **this** worker reaches the `activated` state (its own state is tracked, not `controllerchange`, so it works after a forced reload too). Other open windows are not reloaded.

Failed save: when the first worker fails to save (first visit), the screen says the game is not saved for offline play and asks for a page refresh. The browser then removes the registration, so the next „Szukaj aktualizacji” only says that it cannot check right now. When a newer release fails to save and the previous one is already waiting, the screen still offers to install the waiting one, also without a network. On the first visit `getRegistration()` may not know the registration yet, so the screen waits for the result of `registerGameWorker` called in `src/main.tsx`.

The button has a separate element (`key`) for each meaning. The browser looks for a new worker on its own and can find one just before „Szukaj aktualizacji” is clicked; with a single element the click in flight hit „Zainstaluj nową wersję” and reloaded the game (caught in WebKit, once in a few runs).

Pitfall noticed in the tests: the page of the first visit is not controlled by the worker. When no window uses the running release, the browser activates the new one immediately, without waiting (WebKit does this at once, as the specification says). The „gotowa” (ready) message then disappears by itself; the e2e test reloads the page before checking, as on every subsequent start.

## Tests

- `tests/scripts/service-worker.test.ts`: the generated worker run through `vm` on stubs of `caches` and the network (installation, refusals, full disk, takeover without deletion, files of the old release, cleanup, network error, takeover message, the crest runtime cache and its removal with the release).
- `tests/ui/game-update.test.ts`: checking, tracking and installation on stubs of the registration.
- `tests/e2e/offline.spec.ts`: the game starts without a network after one visit (Chromium and WebKit; the same attempt with workers blocked fails in both), a crest seen once still draws offline (`naturalWidth > 0`), no installability errors according to Chromium, the full path „Szukaj aktualizacji” → „Zainstaluj nową wersję” → reload on a copy of the build on a separate server (Playwright does not intercept the download of the worker script through `context.route`).

## Condition when moving to a custom domain

The worker checks the hash of every file, including `index.html`. Cloudflare zone features that rewrite HTML on the fly (Rocket Loader, email address obfuscation, the injected Web Analytics script) would change the bytes of the start page and no installation would succeed: the game would work online only. On `*.workers.dev` they are not present; on a custom domain they must be turned off, or checked to be off, and a test after deployment should compare the served `/` with the build. For the same reason every additional `.html` file in `dist/` needs attention: the host redirects `/x.html` to `/x`, and the worker rejects redirects.

## Deliberately omitted (they are in Telemark)

- Messages about offline readiness and „Spróbuj ponownie” (Try again): without them every entry retries the registration anyway.
- Reinstallation when the browser removes the cache while the worker is alive: the game then works online, and offline returns with the next release. Cheap variants for later: the worker fills the cache when the page starts, or `navigator.storage.persist()`.
- The number of the waiting version in the message, a „zaktualizowano w innym oknie” (updated in another window) note.
- The `maskable` icon: the current drawing reaches the edge and a mask would clip it, so Android shows it smaller on a background; a full icon needs separate artwork with a margin.

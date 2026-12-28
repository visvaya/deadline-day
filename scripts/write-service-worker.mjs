// Writes dist/sw.js: the service worker that keeps this release of the game for offline play. Its source is
// scripts/service-worker-template.js; this step writes the list of the release's files, each with its
// SHA-256, into the template's placeholder. Design and its reasons: docs/decisions/offline-play.md.
//
// Usage: node scripts/write-service-worker.mjs [dist directory]
// Runs after `vite build` (`pnpm build` does both). Nothing here depends on the time of the run, so the same
// build gives the same worker, and a build that changes no file keeps the worker the players already have.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SERVICE_WORKER_FILE = "sw.js";
const START_PAGE_FILE = "index.html";
// The host reads `_headers` and never serves it, a worker does not keep itself, and release.json names the
// commit, which changes with every build (scripts/served-release.mjs). security.txt carries an expiry date
// and is not part of the game, so it is always read from the host.
const NOT_PRECACHED_FILES = new Set([
  "_headers",
  SERVICE_WORKER_FILE,
  "release.json",
  ".well-known/security.txt",
]);
// Full club crests are kept out of the install: the sixty files are about 2 MB
// together, and an install fails as a whole. The page fetches them ahead of the
// cards (src/ui/preload-crests.ts) and the worker keeps each in its runtime
// cache; flags, competition logos and the club list's small crests are tiny and
// stay precached, the small crests in every density, because a zoom offline can
// ask for one the page never fetched.
const FULL_CRESTS = /^crests\/(?!list\/)/;
const RELEASE_PLACEHOLDER = "self.DEADLINE_DAY_RELEASE_PLACEHOLDER";
export const CACHE_PREFIX = "deadline-day-release-";
const CACHE_ID_LENGTH_CHARS = 16;
const TEMPLATE_FILE = fileURLToPath(new URL("service-worker-template.js", import.meta.url));

export const sha256Hex = (content) => createHash("sha256").update(content).digest("hex");

const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
const isOnDemand = (file) => FULL_CRESTS.test(file.path);

/**
 * What the worker keeps: every file the browser can ask for, sorted by path. The start page is fetched at
 * the root, because the host redirects its file name there.
 *
 * @param {{ path: string, sha256: string }[]} files paths relative to dist/, with forward slashes
 * @returns {{ url: string, sha256: string }[]}
 */
export const precacheOf = (files) =>
  files
    .filter((file) => !NOT_PRECACHED_FILES.has(file.path) && !isOnDemand(file))
    .sort(byPath)
    .map((file) => ({
      url: file.path === START_PAGE_FILE ? "/" : `/${file.path}`,
      sha256: file.sha256,
    }));

/** The files fetched on first use, sorted by path. */
const onDemandOf = (files) =>
  files
    .filter(isOnDemand)
    .sort(byPath)
    .map((file) => ({ url: `/${file.path}`, sha256: file.sha256 }));

/**
 * The release's cache, named after its files, the ones fetched on demand included, so two releases
 * never share one.
 *
 * @param {{ url: string, sha256: string }[]} precache
 * @param {{ url: string, sha256: string }[]} [onDemand]
 */
export const cacheIdOf = (precache, onDemand = []) =>
  sha256Hex(JSON.stringify([precache, onDemand])).slice(0, CACHE_ID_LENGTH_CHARS);

/**
 * The worker of one release: the template with the release written into its placeholder.
 *
 * @param {string} template
 * @param {{ url: string, sha256: string }[]} precache
 * @param {{ url: string, sha256: string }[]} [onDemand]
 */
export const renderServiceWorker = (template, precache, onDemand = []) => {
  const parts = template.split(RELEASE_PLACEHOLDER);
  if (parts.length !== 2) {
    throw new Error(
      `the worker's source must name ${RELEASE_PLACEHOLDER} exactly once, found ${parts.length - 1}`
    );
  }
  const release = {
    cachePrefix: CACHE_PREFIX,
    cacheId: cacheIdOf(precache, onDemand),
    precache,
    // The worker does not read it; the check of a deployed release does (served-release.mjs).
    onDemand,
  };
  return parts.join(JSON.stringify(release, null, 2));
};

/**
 * The worker of one build, from all its files.
 *
 * @param {string} template
 * @param {{ path: string, sha256: string }[]} files paths relative to dist/, with forward slashes
 */
export const workerOf = (template, files) =>
  renderServiceWorker(template, precacheOf(files), onDemandOf(files));

/** Every file under a directory, as paths relative to it with forward slashes. */
export const listFiles = (dir, prefix = "") =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    return entry.isDirectory() ? listFiles(path.join(dir, entry.name), relative) : [relative];
  });

const main = (distDir) => {
  if (!existsSync(path.join(distDir, START_PAGE_FILE))) {
    console.error(
      `write-service-worker: no ${START_PAGE_FILE} in ${distDir}; run \`vite build\` first.`
    );
    return 1;
  }
  // Left over from an earlier run on the same directory.
  rmSync(path.join(distDir, SERVICE_WORKER_FILE), { force: true });
  const files = listFiles(distDir).map((file) => ({
    path: file,
    sha256: sha256Hex(readFileSync(path.join(distDir, file))),
  }));
  const worker = workerOf(readFileSync(TEMPLATE_FILE, "utf8"), files);
  writeFileSync(path.join(distDir, SERVICE_WORKER_FILE), worker);
  console.log(`write-service-worker: ${precacheOf(files).length} files kept for offline play`);
  return 0;
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = main(path.resolve(process.argv[2] ?? "dist"));
}

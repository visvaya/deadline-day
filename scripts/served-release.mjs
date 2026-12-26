// What a deployed release is, and whether an address serves it whole and with its headers. Node built-ins and
// its own scripts only, so the deploy, rollback and monitor jobs run it without the game's dependencies.
//
//   node scripts/served-release.mjs write [dist]        after the build: dist/release.json with the version,
//                                                      the commit and an id of the content
//   node scripts/served-release.mjs compare <url> [dist] before a deploy: "same" (nothing to publish) or
//                                                      "different"; refuses (exit 1) other content under a
//                                                      version that is not above the served one
//   node scripts/served-release.mjs check <url> [--source-sha <commit>] [--wait-s <seconds>]
//                                                      after a deploy, a rollback or on a schedule: the
//                                                      served release.json (from that commit, when given) and
//                                                      every file the served sw.js lists, with its bytes;
//                                                      retried until the deadline, since a CDN can mix old and
//                                                      new files for a while
//   node scripts/served-release.mjs headers <url> [--wait-s <seconds>]
//                                                      after a deploy or on a schedule: the response
//                                                      headers against public/_headers of this checkout,
//                                                      retried like check. Not after a rollback: the
//                                                      checkout is newer than the restored release, whose
//                                                      headers may rightly differ
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { headerRules, headersForPath } from "./static-headers.ts";
import { listFiles, sha256Hex } from "./write-service-worker.mjs";

export const RELEASE_FILE = "release.json";
const PROJECT_ROOT = fileURLToPath(new URL("..", import.meta.url));
// How the host answers for the files: a change here changes what players get from the same files.
const HOST_CONFIGURATION = path.join(PROJECT_ROOT, "deploy", "wrangler.jsonc");
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u;
const REQUEST_TIMEOUT_MS = 20_000;
const RETRY_PAUSE_MS = 5_000;

const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);

/**
 * The id of what a release serves: every built file but release.json itself (the commit in it changes with
 * every build), and the host's configuration. A commit that changes neither keeps the id.
 *
 * @param {{ path: string, sha256: string }[]} files
 * @param {string} hostConfiguration
 */
export const contentIdOf = (files, hostConfiguration) =>
  sha256Hex(
    [
      ...files
        .filter((file) => file.path !== RELEASE_FILE)
        .sort(byPath)
        .map((file) => `${file.sha256}  ${file.path}\n`),
      `${sha256Hex(hostConfiguration)}  <host configuration>\n`,
    ].join("")
  );

/** @param {string} a @param {string} b */
export const compareVersions = (a, b) => {
  const [x, y] = [VERSION.exec(a), VERSION.exec(b)];
  if (!x || !y) throw new Error(`not a version: ${x ? b : a}`);
  for (const index of [1, 2, 3]) {
    const difference = Number(x[index]) - Number(y[index]);
    if (difference !== 0) return Math.sign(difference);
  }
  return 0;
};

/** The release an address answered with, or undefined for no answer, another file or a broken one. */
const parseRelease = (text) => {
  try {
    const release = JSON.parse(text);
    return typeof release?.contentId === "string" && typeof release?.version === "string"
      ? release
      : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Whether to publish the local release over the served one. The same content is not published again: every
 * player's browser would fetch the game once more for nothing. Other content needs a version above the
 * served one, or players would read an old number on a new game. Nothing served (the first deploy, or a
 * release from before release.json) puts no limit.
 *
 * @param {{ version: string, contentId: string }} local
 * @param {string} servedText
 */
export const comparisonWithServed = (local, servedText) => {
  const served = parseRelease(servedText);
  if (served === undefined) return { same: false, problems: [] };
  if (served.contentId === local.contentId) return { same: true, problems: [] };
  return compareVersions(local.version, served.version) > 0
    ? { same: false, problems: [] }
    : {
        same: false,
        problems: [
          `the content changed but version ${local.version} is not above the served ${served.version}; nothing is published`,
        ],
      };
};

/**
 * The files a served worker names, read from the release written into it (write-service-worker.mjs): the
 * ones it installs and the ones it fetches on first use.
 */
export const filesOfWorker = (workerText) => {
  const match = /const RELEASE = (\{[\s\S]*?\n\});/u.exec(workerText);
  if (!match?.[1]) throw new Error("the served sw.js carries no release");
  // A release from before the on-demand list has none, and can still be the one served.
  const { precache, onDemand = [] } = JSON.parse(match[1]);
  if (!Array.isArray(precache)) throw new Error("the served sw.js lists no files");
  return [...precache, ...onDemand];
};

const sourceSha = () =>
  process.env.GITHUB_SHA ||
  execFileSync("git", ["rev-parse", "HEAD"], { cwd: PROJECT_ROOT, encoding: "utf8" }).trim();

const write = (distDir) => {
  if (!existsSync(path.join(distDir, "sw.js")))
    throw new Error(`no sw.js in ${distDir}; build first`);
  const files = listFiles(distDir).map((file) => ({
    path: file,
    sha256: sha256Hex(readFileSync(path.join(distDir, file))),
  }));
  const { version } = JSON.parse(readFileSync(path.join(PROJECT_ROOT, "package.json"), "utf8"));
  const release = {
    name: "deadline-day",
    version,
    sourceSha: sourceSha(),
    contentId: contentIdOf(files, readFileSync(HOST_CONFIGURATION, "utf8")),
  };
  writeFileSync(path.join(distDir, RELEASE_FILE), `${JSON.stringify(release, null, 2)}\n`);
  console.log(`served-release: ${version}, content ${release.contentId.slice(0, 16)}`);
};

const request = (url) =>
  fetch(url, { cache: "no-store", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

const fetchText = async (url) => {
  const response = await request(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
};

const compare = async (address, distDir) => {
  const local = JSON.parse(readFileSync(path.join(distDir, RELEASE_FILE), "utf8"));
  // Only a missing release.json means nothing is served yet; any other failure stops the deploy, or the
  // guard would let anything through exactly while the host misbehaves.
  const response = await request(`${address}/${RELEASE_FILE}`);
  if (!response.ok && response.status !== 404) {
    throw new Error(`${address}/${RELEASE_FILE}: HTTP ${response.status}`);
  }
  const servedText = response.ok ? await response.text() : "";
  const { same, problems } = comparisonWithServed(local, servedText);
  console.log(same ? "same" : "different");
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, `same_content=${same}\n`);
  for (const problem of problems) console.error(`served-release: ${problem}`);
  return problems.length === 0;
};

/** Everything wrong with what the address serves now; empty when the release is whole. */
const servedProblems = async (address, expectedSha) => {
  const release = parseRelease(await fetchText(`${address}/${RELEASE_FILE}`));
  if (release === undefined) return [`${RELEASE_FILE}: not a release`];
  if (expectedSha && release.sourceSha !== expectedSha) {
    return [`${RELEASE_FILE}: built from ${release.sourceSha}, not ${expectedSha}`];
  }
  const listed = filesOfWorker(await fetchText(`${address}/sw.js`));
  const checks = await Promise.all(
    listed.map(async (entry) => {
      const response = await request(`${address}${entry.url}`);
      if (!response.ok) return `${entry.url}: HTTP ${response.status}`;
      const hash = sha256Hex(Buffer.from(await response.arrayBuffer()));
      return hash === entry.sha256 ? null : `${entry.url}: not the bytes the worker lists`;
    })
  );
  return checks.filter((problem) => problem !== null);
};

// The pages whose headers are checked, next to one file under /assets/.
const PROBED_PATHS = ["/", "/sw.js", "/manifest.webmanifest", `/${RELEASE_FILE}`];

/** public/_headers of this checkout; a file the check cannot use fails here, before any request. */
const expectedRules = () => {
  const rules = headerRules(readFileSync(path.join(PROJECT_ROOT, "public", "_headers"), "utf8"));
  for (const urlPath of [...PROBED_PATHS, "/assets/"]) headersForPath(rules, urlPath);
  return rules;
};

/** Each header public/_headers names for a path that the address leaves out or serves with another value. */
const headerProblems = async (address, rules) => {
  const listed = filesOfWorker(await fetchText(`${address}/sw.js`));
  const asset = listed.find((entry) => entry.url.startsWith("/assets/"));
  if (!asset) return ["sw.js: lists no file under /assets/"];
  const paths = [...PROBED_PATHS, asset.url];
  const problems = await Promise.all(
    paths.map(async (urlPath) => {
      const response = await request(`${address}${urlPath}`);
      // Read to the end, so that the connection does not keep the process waiting.
      await response.arrayBuffer();
      if (!response.ok) return [`${urlPath}: HTTP ${response.status}`];
      return Object.entries(headersForPath(rules, urlPath)).flatMap(([name, expected]) => {
        const served = response.headers.get(name);
        if (served === expected) return [];
        const got = served === null ? "nothing" : `"${served}"`;
        return [`${urlPath}: ${name}: expected "${expected}", served ${got}`];
      });
    })
  );
  return problems.flat();
};

/** Asks for the problems until there are none or the deadline passes. */
const retried = async (findProblems, waitSeconds, success) => {
  const deadline = Date.now() + waitSeconds * 1000;
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- one attempt after another, until the deadline
    const problems = await findProblems().catch((error) => [String(error)]);
    if (problems.length === 0) {
      console.log(`served-release: ${success}`);
      return true;
    }
    if (Date.now() >= deadline) {
      for (const problem of problems) console.error(`served-release: ${problem}`);
      return false;
    }
    // oxlint-disable-next-line no-await-in-loop -- see above
    await new Promise((resolve) => setTimeout(resolve, RETRY_PAUSE_MS));
  }
};

const main = async () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { "source-sha": { type: "string" }, "wait-s": { type: "string", default: "0" } },
  });
  const [command, target, dist = "dist"] = positionals;
  if (command === "write") {
    write(path.resolve(target ?? "dist"));
    return true;
  }
  // Seconds as a finite, non-negative number: anything else would give a deadline that never passes.
  const waitSeconds = /^\d+(\.\d+)?$/u.test(values["wait-s"])
    ? Number(values["wait-s"])
    : undefined;
  if (
    ["compare", "check", "headers"].includes(command) &&
    target &&
    /^https?:\/\/[^/]+\/?$/u.test(target) &&
    waitSeconds !== undefined
  ) {
    const address = target.replace(/\/$/u, "");
    if (command === "compare") return compare(address, path.resolve(dist));
    if (command === "check") {
      return retried(
        () => servedProblems(address, values["source-sha"]),
        waitSeconds,
        `${address} serves its release whole`
      );
    }
    const rules = expectedRules();
    return retried(
      () => headerProblems(address, rules),
      waitSeconds,
      `${address} sends the headers of public/_headers`
    );
  }
  console.error(
    "usage: served-release.mjs write [dist] | compare <url> [dist] | check <url> [--source-sha <commit>] [--wait-s <seconds>] | headers <url> [--wait-s <seconds>]"
  );
  return false;
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const ok = await main().catch((error) => {
    console.error(`served-release: ${error instanceof Error ? error.message : String(error)}`);
    return false;
  });
  process.exitCode = ok ? 0 : 1;
}

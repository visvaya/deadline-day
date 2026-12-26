#!/usr/bin/env node
// Weekly freshness check for the versioned items no dependency bot updates, run from a scheduled workflow.
// Reads .github/freshness.json, the project's one list of versioned items and their mechanisms, and
// checks every item whose mechanism is "job":
//   - a pin (file + pattern, first capture group is the version) against the newest stable release on
//     GitHub or npm that is at least minimumReleaseAgeDays old;
//   - the Node floor: the lowest version in package.json engines.node against the newest security
//     release of the major line in .nvmrc (security releases are not held by the release age);
//   - a release line (file + pattern capturing "24", "bookworm" or "1.4.6", check.eol naming the
//     endoflife.date product) against its end of support, EOL_LEAD_DAYS ahead when a newer line exists, and
//     against the newer line itself once that has been out for NEWER_LINE_AFTER_DAYS.
// Usage: node scripts/check-freshness.mjs [path/to/freshness.json]   (GITHUB_TOKEN raises the API limit)
// Exit codes: 0 all current, 1 outdated item, unreadable pin or release source, invalid list, 2 network or API failure
// (every other item is still checked and reported).
import { readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_LIST = '.github/freshness.json';
const MECHANISMS = new Set(['dependabot', 'check-latest', 'job', 'manual']);
// A line is reported this long before its end when a newer supported line exists.
const EOL_LEAD_DAYS = 365;
// A supported line is still outdated once a newer one (for an LTS line, a newer LTS line, counted from the day it
// became LTS) has been out this long: the stack stays current, not only supported, and a line
// does not stay months behind without a report. The wait lets libraries publish builds for it.
const NEWER_LINE_AFTER_DAYS = 90;

/**
 * Stable x.y.z inside a version or tag ("v1.2.3", "rust-v1.2.3"); undefined for pre-releases.
 * The JSDoc types let type-aware lint (strict boolean expressions) check the copies in projects.
 * @param {string | undefined} text
 * @returns {number[] | undefined}
 */
export const parseVersion = (text) => {
  const match = /(?:^|[^0-9.])v?([0-9]+)[.]([0-9]+)[.]([0-9]+)(-[0-9A-Za-z.-]+)?(?![0-9A-Za-z.])/.exec(` ${text ?? ''}`);
  if (match === null || match.at(4) !== undefined) return undefined;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
};

export const compareVersions = (a, b) => {
  const index = a.findIndex((part, i) => part !== b[i]);
  return index === -1 ? 0 : a[index] - b[index];
};

const show = (version) => version.join('.');

/** @param {{ version: string, publishedAt: string }} release */
const isDatedStable = (release) =>
  parseVersion(release.version) !== undefined && !Number.isNaN(Date.parse(release.publishedAt));

/** The newest stable release published at least minAgeDays before now, or undefined. */
export const newestEligible = (releases, { nowMs, minAgeDays }) =>
  releases
    .map((release) => ({ version: parseVersion(release.version), publishedMs: Date.parse(release.publishedAt) }))
    .filter((release) => release.version !== undefined && nowMs - release.publishedMs >= minAgeDays * DAY_MS)
    .map((release) => release.version)
    .reduce((best, version) => (best === undefined || compareVersions(version, best) > 0 ? version : best), undefined);

/** Parses the list at the boundary; returns { ok, value } or { ok: false, error }. */
export const parseList = (raw) => {
  const errors = [];
  const minimumReleaseAgeDays = raw?.minimumReleaseAgeDays ?? 7;
  if (!Number.isInteger(minimumReleaseAgeDays) || minimumReleaseAgeDays < 0)
    errors.push('minimumReleaseAgeDays must be a whole number of days');
  const items = Array.isArray(raw?.items) ? raw.items : [];
  if (items.length === 0) errors.push('items must list every versioned item of the project');
  items.forEach((item, index) => {
    const label = typeof item?.name === 'string' ? item.name : `item ${index + 1}`;
    if (typeof item?.name !== 'string') errors.push(`${label}: name is missing`);
    if (!MECHANISMS.has(item?.mechanism)) errors.push(`${label}: mechanism must be one of ${[...MECHANISMS].join(', ')}`);
    if (item?.mechanism !== 'job' && typeof item?.where !== 'string')
      errors.push(`${label}: where must say which configuration keeps it current`);
    if (item?.mechanism === 'job') {
      const check = item.check ?? {};
      const isPin = typeof check.file === 'string' && typeof check.pattern === 'string';
      const sources = ['github', 'npm', 'pypi', 'eol'].filter((key) => typeof check[key] === 'string');
      if (check.nodeFloor !== true && !(isPin && sources.length === 1))
        errors.push(`${label}: a job check needs nodeFloor: true, or file, pattern and one of github, npm, pypi or eol`);
      if (isPin && typeof item.howToBump !== 'string') errors.push(`${label}: howToBump is missing`);
    }
  });
  return errors.length > 0 ? { ok: false, error: errors } : { ok: true, value: { minimumReleaseAgeDays, items } };
};

/**
 * The pinned version of a job item, or undefined when the pattern no longer matches. The pattern comes from
 * the committed freshness list, not from outside input.
 */
// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
export const readPin = (text, pattern) => parseVersion(new RegExp(pattern, 'm').exec(text)?.[1]);

/**
 * The lowest version a range admits ("^26.12.1", ">=26.12.1 <27", "^24.12.0 || ^26.12.1"): within one
 * || branch every comparator must hold, so its floor is the highest lower bound; across branches the lowest
 * floor wins. Upper bounds (<, <=) do not limit it, and a hyphen range ("26.12.1 - 26.14.0") starts at its
 * first end. Undefined when any alternative gives no full version ("^26.13.1 || 24"): skipping it would
 * report a floor higher than the range admits (found in a review, 2026-11-19).
 * @param {string | undefined} range
 */
export const engineFloor = (range) => {
  const floors = (range ?? '').split('||').map((branch) =>
    branch
      .replace(/ - .*$/, '')
      .replaceAll(/([<>]=?) +/g, '$1')
      .split(' ')
      .filter((part) => part !== '' && !part.startsWith('<'))
      .map(parseVersion)
      .filter((version) => version !== undefined)
      .toSorted(compareVersions)
      .at(-1)
  );
  return floors.includes(undefined) ? undefined : floors.toSorted(compareVersions)[0];
};

/** Outcome of the Node floor check from .nvmrc, engines.node and nodejs.org/dist/index.json. */
export const nodeFloorResult = ({ nvmrc, engines, index }) => {
  const major = Number(/^[ ]*v?([0-9]+)/.exec(nvmrc ?? '')?.[1]);
  const floor = engineFloor(engines);
  if (!Number.isInteger(major) || floor === undefined)
    return { status: 'unreadable', text: 'needs a major line in .nvmrc and a full version in package.json engines.node' };
  const ofLine = index.filter((entry) => parseVersion(entry.version)?.[0] === major);
  // An index without the line says nothing about the floor, so it must not pass as current.
  if (ofLine.length === 0) return { status: 'unreadable', text: `nodejs.org lists no release of Node ${major}` };
  const newestSecurity = ofLine
    .filter((entry) => entry.security === true)
    .map((entry) => parseVersion(entry.version))
    .reduce((best, version) => (best === undefined || compareVersions(version, best) > 0 ? version : best), undefined);
  if (newestSecurity === undefined) return { status: 'ok', text: `floor ${show(floor)}, no security release of Node ${major} yet` };
  // The suggestion keeps the project's operator: a preinstall check may accept only one form.
  const operator = /^ *(\^|~|>=)/.exec(engines)?.[1] ?? '>=';
  return compareVersions(floor, newestSecurity) < 0
    ? {
        status: 'outdated',
        text:
          `floor ${show(floor)} is below the security release ${show(newestSecurity)}: set engines.node to ` +
          `${operator}${show(newestSecurity)} (the preinstall check refuses older Node), install it locally, then run the gate`,
      }
    : { status: 'ok', text: `floor ${show(floor)}, newest security release ${show(newestSecurity)}` };
};

/** Outcome of a pin against the newest eligible release. */
export const pinResult = ({ pinned, newest, howToBump, minAgeDays }) => {
  if (pinned === undefined) return { status: 'unreadable', text: 'pin not found: fix file or pattern in the freshness list' };
  if (newest === undefined) return { status: 'ok', text: `pinned ${show(pinned)}, no release older than ${minAgeDays} days` };
  return compareVersions(newest, pinned) > 0
    ? { status: 'outdated', text: `pinned ${show(pinned)}, latest ${show(newest)}: ${howToBump}` }
    : { status: 'ok', text: `pinned ${show(pinned)}, latest ${show(newest)}` };
};

/** The release of a line by name ("24"), codename ("bookworm") or a version inside it ("1.4.6" in "1.4"). */
const findLine = (releases, cycle) => {
  const wanted = cycle.toLowerCase();
  const exact = releases.find((release) => release.name === cycle || release.codename?.toLowerCase() === wanted);
  if (exact !== undefined) return exact;
  return releases
    .filter((release) => cycle.startsWith(`${release.name}.`))
    .reduce((best, release) => (best === undefined || release.name.length > best.name.length ? release : best), undefined);
};

/** The outcome that a line's end date alone forces when it cannot be read; undefined to judge it further. */
const undatedEndResult = (line) => {
  if (!Number.isNaN(Date.parse(line.eolFrom ?? ''))) return undefined;
  // endoflife.date marks some old lines out of support without a date (Node 3, 2026-12-12).
  if (line.isEol === true) return { status: 'outdated', text: `line ${line.name} out of support (no readable end date)` };
  if (line.eolFrom === null || line.eolFrom === undefined) return undefined;
  return { status: 'unreadable', text: `line ${line.name} has an end date that cannot be read: ${line.eolFrom}` };
};

/** The first date of a line that is judged and given but cannot be read; undefined when there is none. */
const unreadableDate = (release, lts) =>
  [release.eolFrom, lts ? release.ltsFrom : undefined, release.releaseDate].find(
    (date) => date !== null && date !== undefined && Number.isNaN(Date.parse(date)),
  );

/**
 * Outcome of a release line against endoflife.date (releases newest first): out of support is outdated; within
 * leadDays of its end it is outdated only when a newer supported line exists to move to (for an LTS line, a
 * newer LTS line: a short regular line is no move for a project that chose LTS). Before that it is outdated once
 * such a newer line has been out newerAfterDays (an LTS line counted from the day it became LTS).
 */
export const eolResult = ({ cycle, releases, nowMs, leadDays, newerAfterDays }) => {
  if (typeof cycle !== 'string' || cycle === '')
    return { status: 'unreadable', text: 'line not found: fix file or pattern in the freshness list' };
  const line = findLine(releases, cycle);
  if (line === undefined) return { status: 'unreadable', text: `line ${cycle} is not listed by endoflife.date` };
  const undated = undatedEndResult(line);
  if (undated !== undefined) return undated;
  const lts = line.isLts === true;
  // Newer supported lines to move to, newest first; for an LTS line only newer LTS lines.
  const moves = releases
    .slice(0, releases.indexOf(line))
    .filter((release) => release.isEol !== true && (!lts || release.isLts === true));
  const candidates = moves.filter(
    (release) => release.eolFrom === null || release.eolFrom === undefined || Date.parse(release.eolFrom) > nowMs,
  );
  const newer = candidates[0];
  const kind = lts ? 'LTS line' : 'line';
  const successor = newer === undefined ? `no newer supported ${kind} yet` : `newest supported ${newer.name}`;
  if (line.eolFrom !== null && line.eolFrom !== undefined && Date.parse(line.eolFrom) <= nowMs)
    return { status: 'outdated', text: `line ${line.name} out of support since ${line.eolFrom}, ${successor}` };
  // The oldest newer line decides: a fresh newest line must not hide one that has long been out.
  const since = (release) => (lts ? (release.ltsFrom ?? release.releaseDate) : release.releaseDate);
  const settled = candidates.findLast((release) => {
    const sinceMs = typeof since(release) === 'string' ? Date.parse(since(release)) : Number.NaN;
    return nowMs - sinceMs > newerAfterDays * DAY_MS;
  });
  if (settled !== undefined)
    return {
      status: 'outdated',
      text: `line ${line.name} still supported, but ${settled.name} is ${lts ? 'LTS' : 'out'} since ${since(settled)}, ${successor}`,
    };
  const hasEnd = line.eolFrom !== null && line.eolFrom !== undefined;
  const endsSoon = hasEnd && Date.parse(line.eolFrom) - nowMs <= leadDays * DAY_MS;
  if (endsSoon && newer !== undefined)
    return { status: 'outdated', text: `line ${line.name} support ends ${line.eolFrom}, ${successor}` };
  // Only now: a newer line that cannot be judged rules out "current", never a verdict that holds without it.
  const garbled = moves.find((release) => unreadableDate(release, lts) !== undefined);
  if (garbled !== undefined)
    return { status: 'unreadable', text: `newer line ${garbled.name} has a date that cannot be read: ${unreadableDate(garbled, lts)}` };
  if (!hasEnd) return { status: 'ok', text: `line ${line.name} has no announced end date` };
  return {
    status: 'ok',
    text: endsSoon ? `line ${line.name} support ends ${line.eolFrom}, ${successor}` : `line ${line.name} supported until ${line.eolFrom}`,
  };
};

/** 2 when a request failed, else 1 when an item is not current, else 0. */
const exitCodeOf = (results) => {
  if (results.some((result) => result.status === 'failed')) return 2;
  return results.every((result) => result.status === 'ok') ? 0 : 1;
};

/**
 * The printed report and the exit code for all items.
 * @param {{ name: string, status: string, text: string }[]} results
 */
export const formatReport = (results) => ({
  exitCode: exitCodeOf(results),
  text: `${results.map((result) => `${result.name}: ${result.status === 'ok' ? '' : `${result.status.toUpperCase()}, `}${result.text}`).join('\n')}\n`,
});

const githubReleases = async (fetchJson, repo) =>
  (await fetchJson(`https://api.github.com/repos/${repo}/releases?per_page=100`))
    .filter((release) => release.draft !== true && release.prerelease !== true)
    .map((release) => ({ version: release.tag_name, publishedAt: release.published_at }));

const pypiReleases = async (fetchJson, name) => {
  /** @type {{ releases?: Record<string, { yanked?: boolean, upload_time_iso_8601: string }[]> }} */
  const doc = await fetchJson(`https://pypi.org/pypi/${name}/json`);
  return Object.entries(doc.releases ?? {})
    .filter(([, files]) => files.length > 0 && files.every((file) => file.yanked !== true))
    .map(([version, files]) => ({ version, publishedAt: files[0].upload_time_iso_8601 }));
};

const npmReleases = async (fetchJson, name) => {
  const doc = await fetchJson(`https://registry.npmjs.org/${name.replaceAll('/', '%2F')}`);
  // A deprecated version is never one to move to (review of a project's copy, 2026-12-12).
  return Object.entries(doc.versions ?? {})
    .filter(([, manifest]) => manifest.deprecated === undefined)
    .map(([version]) => ({ version, publishedAt: doc.time?.[version] }));
};

const RELEASE_SOURCES = { github: githubReleases, npm: npmReleases, pypi: pypiReleases };

// The Node line from .nvmrc, or from .node-version where a project keeps it there.
const runtimeLine = (readText) => {
  try {
    return readText('.nvmrc');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return readText('.node-version');
  }
};

const checkItem = async (item, { minAgeDays, readText, fetchJson, nowMs }) => {
  const { check } = item;
  if (check.nodeFloor === true) {
    const engines = JSON.parse(readText('package.json')).engines?.node;
    const index = await fetchJson('https://nodejs.org/dist/index.json');
    return { name: item.name, ...nodeFloorResult({ nvmrc: runtimeLine(readText), engines, index }) };
  }
  if (typeof check.eol === 'string') {
    // The pattern comes from the committed freshness list, not from outside input.
    // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
    const cycle = new RegExp(check.pattern, 'm').exec(readText(check.file))?.[1];
    const doc = await fetchJson(`https://endoflife.date/api/v1/products/${check.eol}`);
    const result = eolResult({
      cycle,
      releases: doc.result?.releases ?? [],
      nowMs,
      leadDays: EOL_LEAD_DAYS,
      newerAfterDays: NEWER_LINE_AFTER_DAYS,
    });
    const text = result.status === 'outdated' ? `${result.text}: ${item.howToBump}` : result.text;
    return { name: item.name, ...result, text };
  }
  const pinned = readPin(readText(check.file), check.pattern);
  const source = Object.keys(RELEASE_SOURCES).find((key) => typeof check[key] === 'string');
  /** @type {{ version: string, publishedAt: string }[]} */
  const releases = await RELEASE_SOURCES[source](fetchJson, check[source]);
  // An answer without one dated stable x.y.z release says nothing about the pin, so it must not pass as current.
  if (!releases.some((release) => isDatedStable(release)))
    return { name: item.name, status: 'unreadable', text: `${source} lists no dated stable x.y.z release of ${check[source]}` };
  const newest = newestEligible(releases, { nowMs, minAgeDays });
  return { name: item.name, ...pinResult({ pinned, newest, howToBump: item.howToBump, minAgeDays }) };
};

/**
 * Checks every job item; I/O comes in as parameters so tests run without a network. An item that
 * throws is reported under its own name, so one failed request does not hide the other results.
 */
export const checkItems = async ({ list, readText, fetchJson, nowMs }) => {
  const context = { minAgeDays: list.minimumReleaseAgeDays, readText, fetchJson, nowMs };
  const jobs = list.items.filter((item) => item.mechanism === 'job');
  return Promise.all(
    jobs.map(async (item) => {
      try {
        return await checkItem(item, context);
      } catch (error) {
        // A missing or malformed file is the repository's problem; anything else is the network or an API.
        const status = error instanceof SyntaxError || error.code === 'ENOENT' ? 'unreadable' : 'failed';
        return { name: item.name, status, text: error.message };
      }
    }),
  );
};

/**
 * GET as JSON; the token goes to the GitHub API only. An organisation with an IP allow list answers
 * 403 to a token from outside its networks even for public releases (the Actions token, 2026-11-20),
 * so a GitHub 403 with a token is retried once without it. Errors carry the response's message.
 * @param {string | undefined} token
 */
export const fetchJsonWith =
  (token, fetchImpl = fetch) =>
  /** @param {string} url */
  async (url) => {
    const github = url.startsWith('https://api.github.com/');
    const hasToken = token !== undefined && token !== '';
    /** @param {boolean} withToken */
    const request = (withToken) =>
      fetchImpl(url, {
        headers: {
          accept: github ? 'application/vnd.github+json' : 'application/json',
          'user-agent': 'freshness-check',
          ...(github && withToken ? { authorization: `Bearer ${token}` } : {}),
        },
        signal: AbortSignal.timeout(30_000),
      });
    const first = await request(hasToken);
    const response = first.status === 403 && github && hasToken ? await request(false) : first;
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      const message = /"message" *: *"([^"]*)"/.exec(body)?.[1] ?? body.slice(0, 200);
      throw new Error(`${response.status} from ${url}${message ? `: ${message}` : ''}`);
    }
    return response.json();
  };

const main = async () => {
  const root = process.cwd();
  const readText = (file) => readFileSync(path.join(root, file), 'utf8');
  const listPath = process.argv[2] ?? DEFAULT_LIST;
  let list;
  try {
    list = parseList(JSON.parse(readFileSync(path.resolve(root, listPath), 'utf8')));
  } catch (error) {
    list = { ok: false, error: [`${listPath}: ${error.message}`] };
  }
  if (!list.ok) {
    process.stderr.write(`${list.error.join('\n')}\n`);
    return 1;
  }
  const results = await checkItems({
    list: list.value,
    readText,
    fetchJson: fetchJsonWith(process.env.GITHUB_TOKEN),
    nowMs: Date.now(),
  });
  const report = formatReport(results);
  process.stdout.write(report.text);
  return report.exitCode;
};

// Compared through realpath: Node reports a symlinked or junctioned script by its real path.
const isEntry = () => {
  try {
    return import.meta.url === pathToFileURL(realpathSync(process.argv[1] ?? '')).href;
  } catch {
    return false;
  }
};
if (isEntry()) process.exitCode = await main();

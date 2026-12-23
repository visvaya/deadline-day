/**
 * Guards the documentation. lychee checks that every relative Markdown link and
 * anchor resolves (offline, so no web addresses). The repository's own rule,
 * that every backticked path starting with a repository directory still exists,
 * lives in doc-links-core.ts.
 * Usage: pnpm check:doc-links (from the repository root; reads the Markdown files git tracks)
 *
 * A backticked path exists when git tracks it (a file, or a directory that holds
 * tracked files) or ignores it (output of a build or a test run, which a fresh
 * checkout does not have yet). Files on disk that git neither tracks nor ignores
 * do not count, so this part answers the same locally and in CI.
 *
 * What lychee does not report: a link between two dollar signs of one line (it
 * reads that text as math), a relative link that leaves the repository but exists
 * on disk, and a relative link shaped like an e-mail address. It reads targets
 * from disk, so an untracked file passes locally and fails in CI.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { posix } from "node:path";

import { findDocLinkProblems, KNOWN_ABSENT } from "./doc-links-core";

const trackedFiles = (...patterns: string[]): string[] =>
  execFileSync("git", ["ls-files", "-z", "--", ...patterns], { encoding: "utf8" })
    .split("\0")
    .filter((path) => path !== "");

/** The directories above a file, nearest first. */
const directoriesOf = (file: string): string[] => {
  const parent = posix.dirname(file);
  return parent === "." ? [] : [parent, ...directoriesOf(parent)];
};

/**
 * Exit status 0 of `git check-ignore` means the path is ignored. A pattern with
 * a trailing slash matches only a directory, and git can tell a missing path is
 * one only from that slash, so both forms are asked.
 */
const ignoredAsGiven = (path: string): boolean =>
  spawnSync("git", ["check-ignore", "-q", "--no-index", "--", path]).status === 0;
const isIgnored = (path: string): boolean => ignoredAsGiven(path) || ignoredAsGiven(`${path}/`);

/** Exit status of lychee over the documents; it prints its own findings. */
const checkLinks = (files: readonly string[]): number => {
  const flags = ["--offline", "--include-fragments", "--no-progress", "--root-dir", process.cwd()];
  // lychee reads its arguments as globs and only warns when one matches nothing.
  const inputs = files.map((file) => file.replaceAll(/[*?[]/g, "[$&]"));
  const run = spawnSync("lychee", [...flags, "--", ...inputs], { stdio: "inherit" });
  if (run.error !== undefined) {
    console.error(
      `check:doc-links: cannot run lychee (${run.error.message}); install it, see CONTRIBUTING.md`
    );
  }
  return run.status ?? 1;
};

const main = (): number => {
  const tracked = trackedFiles();
  const known = new Set(tracked.flatMap((file) => [file, ...directoriesOf(file)]));
  const roots = [
    ...new Set(
      tracked.filter((path) => path.includes("/")).map((path) => path.split("/")[0] ?? "")
    ),
  ];
  const exists = (path: string): boolean =>
    known.has(path) || KNOWN_ABSENT.has(path) || isIgnored(path);
  const docs = trackedFiles("*.md").map((file) => ({ file, text: readFileSync(file, "utf8") }));
  const problems = findDocLinkProblems(docs, { exists, roots });
  for (const problem of problems) console.error(`check:doc-links: ${problem}`);
  const links = checkLinks(docs.map(({ file }) => file));
  if (problems.length > 0 || links !== 0) return 1;
  console.log(`check:doc-links: ${docs.length} documents, no dead links or paths`);
  return 0;
};

process.exitCode = main();

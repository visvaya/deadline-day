/**
 * Rules of the backticked paths in the documentation: every one that starts with
 * a directory of the repository must name something that exists. Markdown links
 * and anchors are checked by lychee. Pure functions; scripts/check-doc-links.ts
 * lists the documents, answers whether a path exists and runs lychee.
 *
 * A document has a repository-relative path with forward slashes. A problem is
 * a string "file:line: message".
 */
export type Doc = { readonly file: string; readonly text: string };
export type DocFacts = {
  readonly exists: (path: string) => boolean;
  /** Top-level directories: a backticked token is a path only when it starts with one. */
  readonly roots: readonly string[];
};

/** A backticked token without white space. */
const BACKTICKED = /`([^`\s]+)`/g;
/** Globs and placeholders name a family of files, not one path. */
const PATTERN_CHARACTERS = /[*?<>{}[\]$]/;
/** A line that opens or closes a fenced code block: the fence and what follows it. */
const FENCE = /^\s*(`{3,}|~{3,})(.*)$/;

/** The path inside a backticked token: without a line number or the punctuation of the sentence around it. */
const pathOfToken = (token: string): string =>
  token
    .replace(/[,;.)]+$/, "")
    .replace(/:\d+(-\d+)?$/, "")
    .replace(/\/+$/, "");

type Line = { readonly line: number; readonly content: string };

/** A fence closes a block opened by `opening` when it uses the same character, is no shorter and has no text after it. */
const closesFence = (opening: string, fence: string, rest: string): boolean =>
  fence[0] === opening[0] && fence.length >= opening.length && rest.trim() === "";

type Scan = { readonly opening: string | null; readonly lines: Line[] };

/** The lines of a document outside fenced code blocks, with their numbers. */
const proseLines = (text: string): Line[] =>
  text.split("\n").reduce<Scan>(
    ({ opening, lines }, content, index): Scan => {
      const match = FENCE.exec(content);
      if (match === null)
        return {
          opening,
          lines: opening === null ? [...lines, { line: index + 1, content }] : lines,
        };
      const [, fence = "", rest = ""] = match;
      if (opening === null) return { opening: fence, lines };
      return { opening: closesFence(opening, fence, rest) ? null : opening, lines };
    },
    { opening: null, lines: [] }
  ).lines;

const lineProblems = (
  file: string,
  { line, content }: Line,
  { exists, roots }: DocFacts
): string[] =>
  [...content.matchAll(BACKTICKED)].flatMap(([, token = ""]) => {
    const path = pathOfToken(token);
    const isRepositoryPath =
      roots.includes(path.split("/")[0] ?? "") && !PATTERN_CHARACTERS.test(path);
    return !isRepositoryPath || exists(path) ? [] : [`${file}:${line}: \`${path}\` does not exist`];
  });

/** The dead references of the documents, in document and line order. */
export const findDocLinkProblems = (docs: readonly Doc[], facts: DocFacts): string[] =>
  docs.flatMap(({ file, text }) =>
    proseLines(text).flatMap((line) => lineProblems(file, line, facts))
  );

/**
 * Paths a document names on purpose although they are not in git. The list
 * only shrinks: a new entry needs a reason as strong as these.
 */
export const KNOWN_ABSENT: ReadonlySet<string> = new Set(
  // Measurement dumps of the spec 4 control run: too large for git, so the
  // reports pin each one by row count and sha256 instead.
  [
    "control-seasons.csv",
    "control-raw.csv",
    "active-signings.csv",
    "active-original-13-raw.csv",
    "active-original-13-seasons.csv",
  ].map((name) => `scripts/data/spec4-control-2026-09-25/${name}`)
);

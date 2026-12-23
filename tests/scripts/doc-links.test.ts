import { describe, expect, test } from "vitest";

import { type Doc, findDocLinkProblems } from "../../scripts/doc-links-core";

const TREE = new Set([
  "README.md",
  "docs/testing.md",
  "docs/screenshot.png",
  "src/logic",
  "src/logic/rng.ts",
  "tests",
]);
const ROOTS = ["docs", "scripts", "src", "tests"];
const exists = (path: string): boolean => TREE.has(path);
const check = (file: string, text: string): string[] =>
  findDocLinkProblems([{ file, text }], { exists, roots: ROOTS });

describe("documentation link check", () => {
  test("paths and links that exist pass", () => {
    const text = [
      "The generator is `src/logic/rng.ts`, tested in `tests` and used across `src/logic`.",
    ].join("\n");
    expect(check("README.md", text)).toEqual([]);
  });

  test("a missing backticked path is named with its file and line", () => {
    expect(check("docs/testing.md", "intro\nThe draw lives in `src/logic/draw.ts`.")).toEqual([
      "docs/testing.md:2: `src/logic/draw.ts` does not exist",
    ]);
  });

  test("a line number or trailing punctuation after a path is not part of it", () => {
    expect(
      check("README.md", "`src/logic/rng.ts:12`, `src/logic/rng.ts:3-9`; (`src/logic`).")
    ).toEqual([]);
  });

  test("tokens outside the repository directories, with spaces or placeholders are not paths", () => {
    const text = [
      "`pnpm build` `dist/` `node_modules/x` `index.html` `src/**/*.test.ts` `tests/<name>.test.ts`",
      "`deadline-day-${sha}` `src/{a,b}.ts` `docs/[id].md`",
    ].join("\n");
    expect(check("README.md", text)).toEqual([]);
  });

  test("fenced code blocks are skipped", () => {
    const text = ["```sh", "node `src/missing.ts`", "```", "~~~", "`src/gone.ts`", "~~~"].join(
      "\n"
    );
    expect(check("README.md", text)).toEqual([]);
  });

  test("a fence closes only on a fence of the same character at least as long as the opening one", () => {
    const text = ["````md", "```", "`src/a.ts`", "~~~", "```", "````", "`src/b.ts`"].join("\n");
    expect(check("README.md", text)).toEqual(["README.md:7: `src/b.ts` does not exist"]);
  });

  test("problems of several documents keep their order", () => {
    const docs: Doc[] = [
      { file: "README.md", text: "`src/a.ts`" },
      { file: "docs/testing.md", text: "`src/b.ts`" },
    ];
    expect(findDocLinkProblems(docs, { exists, roots: ROOTS })).toEqual([
      "README.md:1: `src/a.ts` does not exist",
      "docs/testing.md:1: `src/b.ts` does not exist",
    ]);
  });
});

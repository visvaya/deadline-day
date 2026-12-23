import { describe, expect, test } from "vitest";

import {
  commentsWithLines,
  languageProblems,
  parseConfig,
  polishWordsIn,
} from "../../scripts/check-comment-language.mjs";

const words = ["jest", "dla", "pobiera", "dane", "zwraca"];
const config = { minWords: 2, words, ignore: [] };
// Built from code points so the test stays plain ASCII.
const L_STROKE = String.fromCodePoint(0x142);
const A_OGONEK = String.fromCodePoint(0x105);
const O_ACUTE = String.fromCodePoint(0xf3);

describe("commentsWithLines", () => {
  test("gives a comment the line it starts on, also after non-ASCII text", () => {
    const source = `const t = "${L_STROKE}${A_OGONEK}";\n// next`;
    const start = source.indexOf("//");
    expect(commentsWithLines(source, [{ start, value: " next" }])).toEqual([
      { line: 2, text: " next" },
    ]);
    const three = "a // one\nb\n// two\n// three";
    const comments = ["// one", "// two", "// three"].map((needle) => ({
      start: three.indexOf(needle),
      value: "",
    }));
    expect(commentsWithLines(three, comments)).toEqual(
      [1, 3, 4].map((line) => ({ line, text: "" }))
    );
  });
});

describe("polishWordsIn", () => {
  test("matches whole words after folding, the stroked l included", () => {
    expect(polishWordsIn("Pobiera dane", words)).toEqual(["pobiera", "dane"]);
    const text = `G${L_STROKE}${O_ACUTE}wny uk${L_STROKE}ad`;
    expect(polishWordsIn(text, ["glowny", "uklad"])).toEqual(["glowny", "uklad"]);
    expect(polishWordsIn("adjusted jester", words)).toEqual([]);
  });

  test("keeps slugs and identifiers whole", () => {
    const slugs = "dane-pas, targ_dla and jest-dane-dla";
    expect(polishWordsIn(slugs, words)).toEqual([]);
  });
});

describe("languageProblems", () => {
  test("reports a Polish comment with the fix", () => {
    const problems = languageProblems(
      "lib/a.ts",
      [{ line: 3, text: " Pobiera dane dla widoku" }],
      config
    );
    expect(problems).toEqual([expect.stringMatching(/^lib\/a\.ts:3: .*translate it\.$/)]);
    expect(problems[0]).not.toMatch(/letter|character/i);
  });

  test("passes an English comment that shares a single word", () => {
    const comment = { line: 1, text: " Reads the row for jest tests" };
    expect(languageProblems("lib/a.ts", [comment], config)).toEqual([]);
  });
});

describe("parseConfig", () => {
  test("validates the word list", () => {
    expect(parseConfig({ minWords: 2, words: ["dla"] })).toEqual({
      ok: true,
      value: { minWords: 2, words: ["dla"], ignore: [] },
    });
    expect(parseConfig({ minWords: 0, words: ["dla"] }).ok).toBe(false);
    expect(parseConfig({ minWords: 2, words: [] }).ok).toBe(false);
    expect(parseConfig({ minWords: 2, words: ["Dla"] }).ok).toBe(false);
    expect(parseConfig({ minWords: 2, words: ["dla"], ignore: "public/" }).ok).toBe(false);
  });
});

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

import { describe, expect, test } from "vitest";

import { allPathHeaders } from "../../scripts/static-headers.ts";

const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;

// A browser hashes the script text after turning CRLF into LF.
const html = readFileSync("index.html", "utf8").replaceAll("\r\n", "\n");
const inlineScripts = [...html.matchAll(INLINE_SCRIPT)].map((match) => match[1] ?? "");

/** Runs the page's inline scripts against the given globals; true when they flag the browser. */
const flags = (globals: Record<string, unknown>): boolean => {
  const attributes = new Set<string>();
  const document = {
    documentElement: { setAttribute: (name: string) => attributes.add(name) },
  };
  for (const script of inlineScripts) runInNewContext(script, { document, ...globals });
  return attributes.has("data-unsupported-browser");
};

const OKLCH_PROBE = "oklch(50% 0.1 100)";
// A current browser is asked about exactly this declaration; an old one knows every value but oklch().
const withOklch = {
  supports: (property: string, value: string) => property === "color" && value === OKLCH_PROBE,
};
const withoutOklch = {
  supports: (_property: string, value: string) => !value.startsWith("oklch("),
};

describe("the inline scripts of index.html", () => {
  test("are allowed by the content security policy, each by its hash", () => {
    const policy = allPathHeaders(readFileSync("public/_headers", "utf8"))[
      "Content-Security-Policy"
    ];
    const scriptSources = policy?.split(";").find((part) => part.trim().startsWith("script-src "));
    expect(inlineScripts).not.toEqual([]);
    for (const script of inlineScripts) {
      const hash = createHash("sha256").update(script).digest("base64");
      expect(scriptSources).toContain(`'sha256-${hash}'`);
    }
  });

  // An old browser cannot parse later syntax, and a script it cannot parse shows nothing. Lint does not
  // read inline scripts.
  test("use no syntax newer than ES5", () => {
    expect(inlineScripts).not.toEqual([]);
    for (const script of inlineScripts) {
      const code = script.replaceAll(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
      expect(code).not.toMatch(/catch\s*\{|=>|\?\.|\?\?|`|\b(?:let|const|class)\b/);
    }
  });

  test("leave a current browser alone", () => {
    expect(flags({ CSS: withOklch })).toBe(false);
  });

  test("flag a browser without oklch colours", () => {
    expect(flags({ CSS: withoutOklch })).toBe(true);
    expect(flags({})).toBe(true);
  });

  test("flag a browser without regular expression lookbehind", () => {
    const RegExpWithoutLookbehind = function () {
      throw new SyntaxError("invalid group specifier name");
    };
    expect(flags({ CSS: withOklch, RegExp: RegExpWithoutLookbehind })).toBe(true);
  });
});

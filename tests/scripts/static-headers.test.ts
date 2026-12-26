import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { allPathHeaders, headerRules, headersForPath } from "../../scripts/static-headers.ts";

describe("allPathHeaders", () => {
  test("reads the headers every response of the deployed game carries", () => {
    const headers = allPathHeaders(readFileSync("public/_headers", "utf8"));
    expect(headers["Content-Security-Policy"]).toContain("default-src 'self'");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers).not.toHaveProperty("Cache-Control");
  });

  test("keeps only the /* rule and skips comments", () => {
    const text = "# c\n/assets/*\n  A: 1\n/*\n  # c\n  B: x: y\n/\n  C: 3\n";
    expect(allPathHeaders(text)).toEqual({ B: "x: y" });
  });

  test("rejects a header line without a colon", () => {
    expect(() => allPathHeaders("/*\n  broken\n")).toThrow(/no colon/);
  });
});

describe("headerRules", () => {
  test("reads every rule with its path and headers", () => {
    expect(headerRules("# c\n/*\n  A: 1\n\n/sw.js\n  # c\n  B: x: y\n")).toEqual([
      { path: "/*", headers: { A: "1" } },
      { path: "/sw.js", headers: { B: "x: y" } },
    ]);
  });
});

describe("headersForPath", () => {
  const rules = headerRules("/*\n  A: 1\n/assets/*\n  B: 2\n/\n  C: 3\n/sw.js\n  D: 4\n");

  test("adds up the rules whose path is the request's, or starts it before a trailing *", () => {
    expect(headersForPath(rules, "/")).toEqual({ A: "1", C: "3" });
    expect(headersForPath(rules, "/assets/index-1.js")).toEqual({ A: "1", B: "2" });
    expect(headersForPath(rules, "/assets")).toEqual({ A: "1" });
  });

  test("refuses a header two rules matching the path set, names compared without case", () => {
    const twice = headerRules("/*\n  Cache-Control: 1\n/sw.js\n  cache-control: 2\n");
    expect(() => headersForPath(twice, "/sw.js")).toThrow(/set twice/);
    expect(headersForPath(twice, "/")).toEqual({ "Cache-Control": "1" });
  });

  test("refuses a header one rule sets twice", () => {
    expect(() => headerRules("/\n  A: 1\n  a: 2\n")).toThrow(/set twice/);
  });

  test.each(["/a/*/b", "/*.js", "/users/:id", "https://example.com/*", "sw.js"])(
    "refuses the pattern %s",
    (pattern) => {
      expect(() => headersForPath(headerRules(`${pattern}\n  A: 1\n`), "/")).toThrow(/pattern/);
    }
  );
});

import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

const SOURCE_FILE = "public/.well-known/security.txt";
const MAX_VALIDITY_MS = 366 * 24 * 60 * 60 * 1000;

const parseFields = (text: string): Map<string, string[]> => {
  const fields = new Map<string, string[]>();
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "" || line.startsWith("#")) continue;
    const colon = line.indexOf(":");
    if (colon <= 0) throw new Error(`security.txt: no field name in "${line}"`);
    const name = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    fields.set(name, [...(fields.get(name) ?? []), value]);
  }
  return fields;
};

const securityTxtProblems = (text: string, nowMs: number): string[] => {
  const fields = parseFields(text);
  const problems: string[] = [];
  const contacts = fields.get("Contact") ?? [];
  if (contacts.length === 0 || contacts.some((value) => value === "")) {
    problems.push("Contact is missing");
  }
  const expires = fields.get("Expires")?.[0];
  if (expires === undefined || expires === "") {
    problems.push("Expires is missing");
    return problems;
  }
  const expiresMs = Date.parse(expires);
  if (Number.isNaN(expiresMs)) {
    problems.push("Expires is not a date");
    return problems;
  }
  if (expiresMs <= nowMs) problems.push("security.txt is expired");
  if (expiresMs > nowMs + MAX_VALIDITY_MS) problems.push("Expires is more than a year ahead");
  return problems;
};

describe("public/.well-known/security.txt", () => {
  const text = readFileSync(SOURCE_FILE, "utf8");

  test("is in the folder Vite copies into the built output, with the required fields", () => {
    const fields = parseFields(text);
    expect(fields.get("Contact")).toEqual([
      "https://github.com/visvaya/deadline-day/security/advisories/new",
    ]);
    expect(fields.get("Preferred-Languages")).toEqual(["en, pl"]);
  });

  test("is neither expired nor more than a year ahead", () => {
    expect(securityTxtProblems(text, Date.now())).toEqual([]);
  });

  test("the check reports an expired file, a far date and a missing contact", () => {
    const now = Date.parse("2030-01-01T00:00:00Z");
    const file = (expires: string): string => `Contact: mailto:a@example.org\nExpires: ${expires}`;
    expect(securityTxtProblems(file("2029-12-31T00:00:00Z"), now)).toEqual([
      "security.txt is expired",
    ]);
    expect(securityTxtProblems(file("2031-06-01T00:00:00Z"), now)).toEqual([
      "Expires is more than a year ahead",
    ]);
    expect(securityTxtProblems("Expires: 2030-06-01T00:00:00Z", now)).toEqual([
      "Contact is missing",
    ]);
  });
});

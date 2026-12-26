import { globSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { brotliDecompressSync } from "node:zlib";

import { parseSync } from "oxc-parser";
import { describe, expect, test } from "vitest";

import { ruleBody, styles } from "./css-rules";

/**
 * A character no shipped font has is drawn by whatever the phone falls back
 * to, in that font's size and shape, so the game looks different on every
 * device. Every character the game prints has to come from a file it ships.
 */

/** The glyph of a code point in a cmap subtable of format 4 or 12. */
const mappedBy = (table: Buffer): number[] => {
  const points: number[] = [];
  if (table.readUInt16BE(0) === 12) {
    for (let group = 0; group < table.readUInt32BE(12); group++) {
      const at = 16 + group * 12;
      for (let code = table.readUInt32BE(at); code <= table.readUInt32BE(at + 4); code++) {
        points.push(code);
      }
    }
  }
  if (table.readUInt16BE(0) !== 4) return points;
  const size = table.readUInt16BE(6);
  for (let segment = 0; segment < size; segment += 2) {
    const end = table.readUInt16BE(14 + segment);
    const start = table.readUInt16BE(16 + size + segment);
    const delta = table.readUInt16BE(16 + 2 * size + segment);
    const rangeAt = 16 + 3 * size + segment;
    const range = table.readUInt16BE(rangeAt);
    for (let code = start; code <= end && code !== 0xffff; code++) {
      const glyph = range
        ? table.readUInt16BE(rangeAt + range + 2 * (code - start))
        : (code + delta) & 0xffff;
      if (glyph !== 0) points.push(code);
    }
  }
  return points;
};

/** The code points a WOFF2 file has a glyph for (W3C WOFF2, "Table directory format"). */
const codePointsOf = (file: string): Set<number> => {
  const woff2 = readFileSync(file);
  let at = 48;
  const base128 = (): number => {
    let value = 0;
    let byte: number;
    do {
      byte = woff2.readUInt8(at++);
      value = value * 128 + (byte & 127);
    } while (byte & 128);
    return value;
  };
  let offset = 0;
  let cmapAt = 0;
  for (let table = 0; table < woff2.readUInt16BE(12); table++) {
    const flags = woff2.readUInt8(at++);
    const tag = flags & 63;
    // 63 spells the tag out; 0 is cmap, 10 glyf, 11 loca. A transformed table
    // (glyf and loca unless version 3, others unless version 0) states both
    // lengths, and takes the second one in the data.
    if (tag === 63) at += 4;
    const length = base128();
    const transformed = tag === 10 || tag === 11 ? flags >> 6 !== 3 : flags >> 6 !== 0;
    const stored = transformed ? base128() : length;
    if (tag === 0) cmapAt = offset;
    offset += stored;
  }
  const data = brotliDecompressSync(woff2.subarray(at, at + woff2.readUInt32BE(20)));
  const cmap = data.subarray(cmapAt);
  return new Set(
    Array.from({ length: cmap.readUInt16BE(2) }, (_, index) =>
      mappedBy(cmap.subarray(cmap.readUInt32BE(8 + index * 8)))
    ).flat()
  );
};

const faces = () =>
  [...styles().matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body = ""]) => ({
    family: /font-family:\s*"([^"]+)"/.exec(body)![1]!,
    points: codePointsOf(resolve("src/ui", /url\("([^"?]+)/.exec(body)![1]!)),
    ranges: [...body.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/g)].map(
      ([, from = "", to = from]) => [Number.parseInt(from, 16), Number.parseInt(to, 16)] as const
    ),
  }));

/** A file's text without its comments, which no player reads, and with its escapes spelled out. */
const printedText = (file: string): string => {
  const source = readFileSync(file, "utf8");
  const code = /\.tsx?$/.test(file)
    ? parseSync(file, source).comments.reduceRight(
        (text, { start, end }) => text.slice(0, start) + text.slice(end),
        source
      )
    : source.replace(/\/\*[\s\S]*?\*\//g, "");
  return code.replace(/\\u([0-9a-f]{4})/gi, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16))
  );
};

describe("font coverage", () => {
  test("every character the game prints comes from a font it ships", () => {
    const shipped = faces();
    const covered = (code: number): boolean =>
      shipped.some(
        (face) =>
          face.points.has(code) && face.ranges.some(([from, to]) => code >= from && code <= to)
      );
    const missing = new Map<string, string>();
    // The refused words are compared with a typed name and never printed.
    const printed = globSync("src/**/*.{ts,tsx,css}", { exclude: ["src/data/profanity.ts"] });
    for (const file of [...printed, "index.html"]) {
      for (const character of printedText(file)) {
        const code = character.codePointAt(0)!;
        if (code > 127 && !covered(code)) {
          missing.set(`U+${code.toString(16).toUpperCase().padStart(4, "0")} ${character}`, file);
        }
      }
    }

    expect(Object.fromEntries(missing)).toEqual({});
  });

  test("the game's font stack names every family it ships", () => {
    const stack = ruleBody(styles(), ".dd-root");

    for (const { family } of faces()) expect(stack).toContain(`"${family}"`);
  });
});

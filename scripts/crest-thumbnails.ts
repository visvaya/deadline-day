// Draws the small crests of the club list (public/crests/list/) from the full ones, one PNG per screen
// density, and records which source each was drawn from. Run it after changing a league crest;
// tests/scripts/crest-thumbnails.test.ts fails until then.
//
// Usage: pnpm crests:thumbnails. Needs `pnpm exec playwright install chromium`.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium, type Page } from "@playwright/test";

import { CREST_THUMBNAIL_SIZES_PX, clubVisual, crestThumbnailPath } from "../src/data/club-visuals";
import { CLUBS } from "../src/data/clubs";
import { parseFlags } from "./cli-args";
import { crestThumbnail } from "./crest-thumbnails-core";

const PUBLIC_DIR = fileURLToPath(new URL("../public", import.meta.url));
const SOURCES_FILE = fileURLToPath(new URL("data/crest-thumbnail-sources.json", import.meta.url));
const OVERSAMPLING = 16;

/** The crest drawn large and centred in a square, as RGBA bytes in base64. Source text, because tsx adds a
 * helper to functions that the page does not have. */
const drawSource = (url: string, sizePx: number): string => `(async () => {
  const image = new Image();
  image.src = ${JSON.stringify(url)};
  await image.decode();
  const canvas = new OffscreenCanvas(${sizePx}, ${sizePx});
  const context = canvas.getContext("2d");
  const scale = Math.min(${sizePx} / image.naturalWidth, ${sizePx} / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, (${sizePx} - width) / 2, (${sizePx} - height) / 2, width, height);
  return new Uint8Array(context.getImageData(0, 0, ${sizePx}, ${sizePx}).data.buffer).toBase64();
})()`;

const encodePng = (rgba: readonly number[], sizePx: number): string => `(async () => {
  const canvas = new OffscreenCanvas(${sizePx}, ${sizePx});
  const pixels = new ImageData(new Uint8ClampedArray(${JSON.stringify(rgba)}), ${sizePx}, ${sizePx});
  canvas.getContext("2d").putImageData(pixels, 0, 0);
  const png = await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer();
  return new Uint8Array(png).toBase64();
})()`;

const convertAlpha = (rgba: ArrayLike<number>, factor: (alpha: number) => number): number[] =>
  Array.from(rgba, (value, index) =>
    index % 4 === 3 ? value : value * factor(rgba[index - (index % 4) + 3] ?? 0)
  );
const premultiplied = (rgba: ArrayLike<number>): number[] => convertAlpha(rgba, (a) => a / 255);
const straight = (rgba: ArrayLike<number>): number[] =>
  convertAlpha(rgba, (a) => (a === 0 ? 0 : 255 / a)).map((value) => Math.round(value));

const sourceOf = (clubId: string): { readonly file: Buffer; readonly url: string } => {
  const crest = clubVisual(clubId)?.crest;
  if (!crest) throw new Error(`${clubId} has no crest`);
  const file = readFileSync(path.join(PUBLIC_DIR, crest));
  const type = crest.endsWith(".svg") ? "image/svg+xml" : "image/png";
  return { file, url: `data:${type};base64,${file.toString("base64")}` };
};

const writeThumbnail = async (page: Page, clubId: string, sizePx: number): Promise<void> => {
  const sourcePx = sizePx * OVERSAMPLING;
  const drawn = await page.evaluate<string>(drawSource(sourceOf(clubId).url, sourcePx));
  const rgba = premultiplied(Buffer.from(drawn, "base64"));
  const small = crestThumbnail({ sizePx: sourcePx, rgba }, sizePx);
  const png = await page.evaluate<string>(encodePng(straight(small.rgba), sizePx));
  writeFileSync(
    path.join(PUBLIC_DIR, crestThumbnailPath(clubId, sizePx)),
    Buffer.from(png, "base64")
  );
};

parseFlags(process.argv.slice(2), []);
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const listDir = path.join(PUBLIC_DIR, "crests/list");
  rmSync(listDir, { recursive: true, force: true });
  mkdirSync(listDir);
  await Promise.all(
    CLUBS.flatMap(({ clubId }) =>
      CREST_THUMBNAIL_SIZES_PX.map((sizePx) => writeThumbnail(page, clubId, sizePx))
    )
  );
  const sources = Object.fromEntries(
    CLUBS.map(({ clubId }) => [
      clubId,
      createHash("sha256").update(sourceOf(clubId).file).digest("hex"),
    ])
  );
  writeFileSync(SOURCES_FILE, `${JSON.stringify(sources, null, 2)}\n`);
} finally {
  await browser.close();
}

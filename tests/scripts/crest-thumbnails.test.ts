import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { crestThumbnail } from "../../scripts/crest-thumbnails-core";
import sources from "../../scripts/data/crest-thumbnail-sources.json";
import {
  CREST_THUMBNAIL_SIZES_PX,
  LIST_CREST_MEDIA,
  clubVisual,
  crestThumbnailPath,
  listCrestSrcSet,
} from "../../src/data/club-visuals";
import { CLUBS } from "../../src/data/clubs";

const square = (sizePx: number, colourAt: (x: number) => readonly number[]) => ({
  sizePx,
  rgba: Array.from({ length: sizePx * sizePx }, (_, i) => colourAt(i % sizePx)).flat(),
});
const redOf = (image: { rgba: ArrayLike<number> }, x: number) =>
  Math.round(image.rgba[x * 4] ?? -1);

describe("crestThumbnail", () => {
  test("keeps a flat colour as it was", () => {
    const small = crestThumbnail(
      square(64, () => [200, 40, 10, 255]),
      4
    );
    expect(small.sizePx).toBe(4);
    expect(Array.from(small.rgba, Math.round)).toEqual(
      Array.from({ length: 16 }, () => [200, 40, 10, 255]).flat()
    );
  });

  test("makes the edge between two bands steeper and keeps their order", () => {
    const small = crestThumbnail(
      square(128, (x) => [x < 64 ? 60 : 180, 0, 0, 255]),
      8
    );
    expect(redOf(small, 0)).toBe(60);
    expect(redOf(small, 3)).toBeLessThan(60);
    expect(redOf(small, 4)).toBeGreaterThan(180);
    expect(redOf(small, 7)).toBe(180);
  });

  test("never gives a pixel more colour than its opacity carries", () => {
    const { rgba } = crestThumbnail(
      square(120, (x) => (x < 67 ? [255, 255, 255, 255] : [0, 0, 0, 0])),
      8
    );
    for (let i = 0; i < rgba.length; i += 4) {
      expect(rgba[i]).toBeGreaterThanOrEqual(0);
      expect(rgba[i]).toBeLessThanOrEqual(rgba[i + 3] ?? 0);
    }
  });
});

describe("the club list's crest files", () => {
  test("were drawn from the crests the game has now (pnpm crests:thumbnails)", () => {
    const current = Object.fromEntries(
      CLUBS.map(({ clubId }) => [
        clubId,
        createHash("sha256")
          .update(readFileSync(`public${clubVisual(clubId)?.crest}`))
          .digest("hex"),
      ])
    );
    expect(sources).toEqual(current);
  });

  test("are exactly the ones the list asks for, each in its size", () => {
    const wanted = CLUBS.flatMap(({ clubId }) =>
      CREST_THUMBNAIL_SIZES_PX.map((sizePx) => ({
        path: crestThumbnailPath(clubId, sizePx),
        sizePx,
      }))
    );
    expect(readdirSync("public/crests/list").sort()).toEqual(
      wanted.map(({ path }) => path.replace("/crests/list/", "")).sort()
    );
    for (const { path, sizePx } of wanted) {
      expect(readFileSync(`public${path}`).readUInt32BE(16), path).toBe(sizePx);
    }
  });

  test("are drawn pixel for pixel on exactly the screens that get them", () => {
    expect(readFileSync("src/ui/styles.css", "utf8")).toContain(`@media ${LIST_CREST_MEDIA} {`);
  });

  test("are offered by screen density", () => {
    expect(listCrestSrcSet("rakow-czestochowa")).toBe(
      "/crests/list/rakow-czestochowa-20.png 1x, /crests/list/rakow-czestochowa-25.png 1.25x, " +
        "/crests/list/rakow-czestochowa-30.png 1.5x"
    );
  });
});

/**
 * Scales a crest down to the few pixels of the club list. The browser's own drawing of a detailed crest at
 * 20 px smears its lettering; a Lanczos reduction followed by a light sharpening keeps bands and edges.
 * Pixels are RGBA with alpha-premultiplied colour, 0-255, in a square image.
 */
export type SquareImage = { readonly sizePx: number; readonly rgba: ArrayLike<number> };

const LANCZOS_LOBES = 3;
/** Chosen by eye at 20 to 30 px: more leaves light rims around red shields. */
const SHARPEN_AMOUNT = 0.6;
const CHANNELS = 4;
const ALPHA = 3;
const OPAQUE = 255;

const sinc = (x: number): number => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
const lanczos = (x: number): number =>
  Math.abs(x) < LANCZOS_LOBES ? sinc(x) * sinc(x / LANCZOS_LOBES) : 0;

/** Reduces every row to `targetPx` and writes it as a column, so running it twice reduces both axes. */
const reduceAndTranspose = (
  source: ArrayLike<number>,
  widthPx: number,
  heightPx: number,
  targetPx: number
): Float64Array => {
  const scale = widthPx / targetPx;
  const reduced = new Float64Array(targetPx * heightPx * CHANNELS);
  for (let x = 0; x < targetPx; x += 1) {
    const from = Math.max(0, Math.floor((x + 0.5 - LANCZOS_LOBES) * scale));
    const to = Math.min(widthPx, Math.ceil((x + 0.5 + LANCZOS_LOBES) * scale));
    const weights = Array.from({ length: to - from }, (_, i) =>
      lanczos((from + i + 0.5) / scale - x - 0.5)
    );
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    for (let cell = 0; cell < heightPx * CHANNELS; cell += 1) {
      const y = Math.floor(cell / CHANNELS);
      const channel = cell % CHANNELS;
      const sum = weights.reduce(
        (acc, weight, i) =>
          acc + weight * (source[(y * widthPx + from + i) * CHANNELS + channel] ?? 0),
        0
      );
      reduced[(x * heightPx + y) * CHANNELS + channel] = sum / total;
    }
  }
  return reduced;
};

const BLUR_3X3 = [-1, 0, 1].flatMap((dy) =>
  [-1, 0, 1].map((dx) => ({ dx, dy, weight: ((2 - Math.abs(dx)) * (2 - Math.abs(dy))) / 16 }))
);

/** The mean around a pixel; the outside of the image repeats its edge. */
const blurredAt = (pixels: Float64Array, sizePx: number, index: number): number => {
  const pixel = Math.floor(index / CHANNELS);
  const x = pixel % sizePx;
  const y = Math.floor(pixel / sizePx);
  const inside = (value: number): number => Math.max(0, Math.min(sizePx - 1, value));
  return BLUR_3X3.reduce(
    (sum, { dx, dy, weight }) =>
      sum +
      weight *
        (pixels[(inside(y + dy) * sizePx + inside(x + dx)) * CHANNELS + (index % CHANNELS)] ?? 0),
    0
  );
};

const clamp = (value: number, max: number): number => Math.max(0, Math.min(max, value));

/** Colour is sharpened and alpha is not, so the outline stays smooth. */
export const crestThumbnail = (image: SquareImage, targetPx: number): SquareImage => {
  const halfway = reduceAndTranspose(image.rgba, image.sizePx, image.sizePx, targetPx);
  const small = reduceAndTranspose(halfway, image.sizePx, targetPx, targetPx);
  const rgba = Array.from(small, (value, index) => {
    if (index % CHANNELS === ALPHA) return clamp(value, OPAQUE);
    const alpha = clamp(small[index - (index % CHANNELS) + ALPHA] ?? 0, OPAQUE);
    return clamp(value + SHARPEN_AMOUNT * (value - blurredAt(small, targetPx, index)), alpha);
  });
  return { sizePx: targetPx, rgba };
};

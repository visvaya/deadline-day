const channel = (hex: string, start: number): number => {
  const c = parseInt(hex.slice(start, start + 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** WCAG relative luminance of a `#rrggbb` colour, 0 (black) to 1 (white). */
const relativeLuminance = (hex: string): number =>
  0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);

/**
 * The reactive ink design-system.md asks for: light club colours (relative
 * luminance above the halfway point) get dark ink, dark ones get light ink.
 * Used for the outline and text inside a club-coloured shape - the shirt's
 * number - so yellow and white do not disappear on a light panel
 * and dark navy stays readable. It picks only the TONE; the colour lives in
 * styles.css as one of two palette tokens (`--text-primary` for "dark",
 * `--text-on-emphasis` for "light").
 */
export const accentOutlineTone = (hex: string): "dark" | "light" =>
  relativeLuminance(hex) > 0.5 ? "dark" : "light";

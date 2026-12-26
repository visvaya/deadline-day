// Fails when the gzip size of the production bundle exceeds a fixed budget,
// summed separately for JavaScript and CSS.
//
// Usage: node scripts/check-bundle-size.mjs
// Requires a build to exist already (`pnpm build`); this script never builds
// the project itself, so it stays fast and side-effect free.
import { gzipSync } from "node:zlib";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Budgets are about 15 percent above the measured gzip sizes on 2026-09-24
// (JS 114.74 kB, CSS 10.17 kB, after `pnpm build`). They are an assumption,
// not a derived limit, and may be tightened as the bundle is understood
// better - never raised just to make a failing build pass.
//
// The owner allows a raise for a feature added on purpose, with the reason
// written here and in the pull request (2026-12-23); a sudden, unexplained
// growth is a bug to investigate. Every .js file of the build is summed, so
// splitting a screen into its own chunk does not win anything back.
//
// Raises so far: 130 to 140 KiB on 2026-09-30 for React 19 (JS 113 694 ->
// 136 425 bytes); 140 to 142 KiB on 2026-12-23 for club crests, kits and
// flags (JS 143 431 bytes when raised, 144 790 with the whole feature, mostly
// the sixty-club visual table); 142 to 143 KiB on 2026-12-24 for the season-end
// explanations (JS 145 387 bytes before them, 21 under the budget, 145 528
// with them). The release notes, which grew with every version, left the bundle
// on 2026-12-25: they are src/data/changelog.json, a file of its own that this
// check does not count.
export const BUNDLE_SIZE_BUDGETS = {
  jsGzipBytesBudget: 143 * 1024,
  cssGzipBytesBudget: 12 * 1024,
};

const DIST_ASSETS_DIR = path.join("dist", "assets");

// Fonts (.woff2) are excluded: they are loaded separately from the JS/CSS
// bundle and are already compressed, so gzipping them again is meaningless
// and they play no part in the budget this script enforces.
const KIND_BY_EXTENSION = {
  ".js": "js",
  ".css": "css",
};

/**
 * Pure comparison: gzip byte sums in, list of budget problems out.
 *
 * @param {{ jsGzipBytes: number, cssGzipBytes: number }} sizes
 * @param {{ jsGzipBytesBudget: number, cssGzipBytesBudget: number }} budgets
 * @returns {string[]}
 */
export const findBundleSizeProblems = (sizes, budgets) => {
  const problems = [];
  if (sizes.jsGzipBytes > budgets.jsGzipBytesBudget) {
    problems.push(
      `JS bundle gzip size ${sizes.jsGzipBytes} bytes exceeds budget ${budgets.jsGzipBytesBudget} bytes`
    );
  }
  if (sizes.cssGzipBytes > budgets.cssGzipBytesBudget) {
    problems.push(
      `CSS bundle gzip size ${sizes.cssGzipBytes} bytes exceeds budget ${budgets.cssGzipBytesBudget} bytes`
    );
  }
  return problems;
};

const gzipBytesOf = (filePath) => gzipSync(readFileSync(filePath)).length;

const measureDistAssets = (assetsDir) =>
  readdirSync(assetsDir).reduce(
    (sums, fileName) => {
      const kind = KIND_BY_EXTENSION[path.extname(fileName).toLowerCase()];
      if (!kind) return sums;
      const bytes = gzipBytesOf(path.join(assetsDir, fileName));
      return kind === "js"
        ? { ...sums, jsGzipBytes: sums.jsGzipBytes + bytes }
        : { ...sums, cssGzipBytes: sums.cssGzipBytes + bytes };
    },
    { jsGzipBytes: 0, cssGzipBytes: 0 }
  );

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!existsSync(DIST_ASSETS_DIR)) {
    process.stderr.write(`${DIST_ASSETS_DIR} not found. Run \`pnpm build\` first.\n`);
    process.exit(1);
  }

  const sizes = measureDistAssets(DIST_ASSETS_DIR);
  const problems = findBundleSizeProblems(sizes, BUNDLE_SIZE_BUDGETS);

  process.stdout.write(
    `JS gzip: ${sizes.jsGzipBytes} bytes (budget ${BUNDLE_SIZE_BUDGETS.jsGzipBytesBudget})\n` +
      `CSS gzip: ${sizes.cssGzipBytes} bytes (budget ${BUNDLE_SIZE_BUDGETS.cssGzipBytesBudget})\n`
  );

  if (problems.length > 0) {
    process.stderr.write(`Bundle size budget exceeded:\n${problems.join("\n")}\n`);
    process.exit(1);
  }
}

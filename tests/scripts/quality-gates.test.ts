import { readFileSync } from "node:fs";

import { describe, expect, test, vi } from "vitest";

import oxlintConfig, { SIZE_EXCEPTIONS, SIZE_LIMITS } from "../../oxlint.config";
import { BUNDLE_SIZE_BUDGETS } from "../../scripts/check-bundle-size.mjs";
import { KNOWN_ABSENT } from "../../scripts/doc-links-core";
import viteConfig from "../../vite.config";

/**
 * Every numeric quality gate of the repository, pinned in one place.
 *
 * Gates only tighten. Each one sits in its own tool's config, where a looser
 * number would pass review unnoticed; this test fails when any of them moves
 * the wrong way. Tightening a gate means raising (or lowering) the pin here in
 * the same change. Loosening one needs a recorded decision with its reason,
 * named in the pull request, and the new pin here.
 */

const read = (path: string): string => readFileSync(path, "utf8");

describe("quality gates only tighten", () => {
  test("engine coverage floors stay at or above their pins", () => {
    const thresholds = viteConfig.test?.coverage?.thresholds ?? {};
    expect(thresholds).toMatchObject({
      lines: expect.any(Number),
      functions: expect.any(Number),
      branches: expect.any(Number),
      statements: expect.any(Number),
    });
    const pinned = { lines: 96, functions: 96, branches: 89, statements: 95 };
    for (const [metric, floor] of Object.entries(pinned)) {
      expect(thresholds[metric as keyof typeof pinned], metric).toBeGreaterThanOrEqual(floor);
    }
  });

  test("duplication allows no clone of 30 lines or more", () => {
    const script = (JSON.parse(read("package.json")) as { scripts: Record<string, string> })
      .scripts["quality:duplicates"];
    // A --threshold on the command line would override the value in the config.
    expect(script).not.toMatch(/(^|\s)(-t|--threshold)(\s|=|$)/);
    const jscpd = JSON.parse(read(".jscpd.json")) as { minLines: number; threshold?: number };
    expect(jscpd.threshold).toBe(0);
    expect(jscpd.minLines).toBeLessThanOrEqual(30);
  });

  test("Markdown lint runs in the gate and on documentation-only pull requests", () => {
    const scripts = (JSON.parse(read("package.json")) as { scripts: Record<string, string> })
      .scripts;
    expect(scripts["lint:md"]).toMatch(/^markdownlint-cli2 /);
    expect(scripts["verify"]).toContain("pnpm lint:md");
    expect(read(".github/workflows/ci.yml")).toMatch(
      /docs_only == 'true'\n\s+run: \|(?:\n {10}\S.*)*\n {10}pnpm lint:md\n/
    );
  });

  test("the comment language check runs in the gate and skips no file", () => {
    const scripts = (JSON.parse(read("package.json")) as { scripts: Record<string, string> })
      .scripts;
    // The exact string: an argument would point the check at another word list.
    expect(scripts["lint:comment-language"]).toBe("node scripts/check-comment-language.mjs");
    expect(scripts["verify"]).toContain("pnpm lint:comment-language");
    const list = JSON.parse(read("scripts/comment-language.json")) as {
      minWords: number;
      words: string[];
      ignore: string[];
    };
    expect(list.minWords).toBeLessThanOrEqual(2);
    expect(new Set(list.words).size).toBeGreaterThanOrEqual(113);
    expect(list.ignore).toEqual([]);
  });

  test("lint options and categories stay on", () => {
    expect(oxlintConfig.options).toMatchObject({
      typeAware: true,
      denyWarnings: true,
      reportUnusedDisableDirectives: "error",
    });
    expect(oxlintConfig.categories).toMatchObject({
      correctness: "error",
      suspicious: "error",
      perf: "error",
    });
  });

  test("the Playwright guards stay on for the browser tests", () => {
    const e2e = oxlintConfig.overrides?.find((entry) => entry.files.includes("tests/e2e/**"));
    expect(e2e?.jsPlugins).toContain("eslint-plugin-playwright");
    const rules: Record<string, unknown> = e2e?.rules ?? {};
    for (const rule of [
      "playwright/expect-expect",
      "playwright/no-focused-test",
      "playwright/no-wait-for-timeout",
      "playwright/no-networkidle",
      "playwright/missing-playwright-await",
    ]) {
      expect(rules[rule], rule).toBe("error");
    }
    expect(rules["playwright/no-skipped-test"]).toEqual(["error", { allowConditional: true }]);
  });

  test("browser runs stop early and reject flaky tests on CI only", async () => {
    try {
      vi.resetModules();
      vi.stubEnv("CI", "1");
      const ci = (await import("../../playwright.config")).default;
      expect(ci.maxFailures).toBe(10);
      expect(ci.failOnFlakyTests).toBe(true);

      vi.resetModules();
      vi.stubEnv("CI", "");
      const local = (await import("../../playwright.config")).default;
      expect(local.maxFailures).toBe(0);
      expect(local.failOnFlakyTests).toBe(false);
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });

  test("bundle budgets stay at or below their pins", () => {
    expect(BUNDLE_SIZE_BUDGETS.jsGzipBytesBudget).toBeLessThanOrEqual(143 * 1024);
    expect(BUNDLE_SIZE_BUDGETS.cssGzipBytesBudget).toBeLessThanOrEqual(12 * 1024);
  });

  test("dependencies wait at least seven days in the game and in deploy/", () => {
    // Owner's rule of 2026-11-15 (replacing three days): seven days, in pnpm and in Dependabot's cooldown.
    for (const path of ["pnpm-workspace.yaml", "deploy/pnpm-workspace.yaml"]) {
      const minutes = Number(/^minimumReleaseAge:\s*(\d+)/m.exec(read(path))?.[1]);
      expect(minutes, path).toBeGreaterThanOrEqual(7 * 24 * 60);
    }
    // Each update entry on its own, comments dropped, so one entry losing its cooldown fails the test.
    const entries = read(".github/dependabot.yml")
      .split("\n")
      .filter((line) => !line.trimStart().startsWith("#"))
      .join("\n")
      .split("- package-ecosystem:")
      .slice(1);
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      const ecosystem = entry.trim().split(/\s/)[0];
      expect(entry, ecosystem).toMatch(/default-days:\s*\d+/);
      // A semver-specific cooldown overrides the default for its update type.
      const days = [
        ...entry.matchAll(
          /(?:default|semver-major|semver-minor|semver-patch)-days["']?\s*:\s*["']?(\d+)/g
        ),
      ];
      for (const [, value] of days) expect(Number(value), ecosystem).toBeGreaterThanOrEqual(7);
      // Exact versions stay exact: Dependabot raises the pin instead of widening it into a range.
      if (ecosystem === "npm" || ecosystem === "uv")
        expect(entry).toMatch(/versioning-strategy: increase/);
    }
  });

  test("the Python gate stays strict and runs in verify", () => {
    const project = read("pyproject.toml");
    const floor = Number(/^fail_under = ([0-9.]+)$/m.exec(project)?.[1]);
    expect(floor).toBeGreaterThanOrEqual(98.44);
    expect(project).toMatch(/^strict = true$/m);
    expect(project).toContain('select = ["E", "F", "W", "I", "B", "UP", "SIM", "S"]');
    expect(project).toMatch(/^exclude-newer = "7 days"$/m);
    // Every entry of both arrays, so that one without a version cannot slip past a pattern.
    for (const key of ["dependencies", "dev"]) {
      const body = new RegExp(`^${key} = \\[([\\s\\S]*?)\\]$`, "m").exec(project)?.[1] ?? "";
      const entries = body
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
      expect(entries.length, key).toBeGreaterThan(0);
      for (const entry of entries) expect(entry, key).toMatch(/^"[A-Za-z0-9._-]+==[0-9.]+"$/);
    }

    const scripts = (JSON.parse(read("package.json")) as { scripts: Record<string, string> })
      .scripts;
    expect(scripts["verify"]).toContain("pnpm check:python");
    for (const step of [
      "ruff check",
      "ruff format --check",
      "lint-imports",
      "mypy",
      "vulture",
      "pytest --cov",
    ]) {
      expect(scripts["check:python"]).toContain(`uv run --locked ${step}`);
    }
    // The root package is found from the directory that the command itself puts on the path.
    expect(scripts["check:python"]).toContain(
      "cross-env PYTHONPATH=scripts uv run --locked lint-imports"
    );
  });

  test("every workflow installs the same uv", () => {
    const pins = ["ci", "security", "gate-canaries"].map((name) =>
      /version: "([0-9.]+)" # uv\n +checksum: ([0-9a-f]{64})\n/
        .exec(read(`.github/workflows/${name}.yml`))
        ?.slice(1)
        .join(" ")
    );
    expect(pins[0]).toBeDefined();
    expect(new Set(pins).size).toBe(1);
  });

  test("the game and deploy/ refuse the same Node versions", () => {
    const engines = (path: string): unknown =>
      (JSON.parse(read(path)) as { engines?: { node?: string } }).engines?.node;
    expect(engines("deploy/package.json")).toBe(engines("package.json"));
  });

  test("the documentation link check keeps its exception list from growing", () => {
    expect(KNOWN_ABSENT.size).toBeLessThanOrEqual(5);
  });

  test("size and complexity limits in src/ stay at or below their pins", () => {
    const pinned = {
      "max-lines": 800,
      "max-lines-per-function": 150,
      complexity: 20,
      "max-depth": 4,
      "max-params": 5,
      "max-nested-callbacks": 3,
    };
    for (const [rule, max] of Object.entries(pinned)) {
      expect(SIZE_LIMITS[rule as keyof typeof pinned], rule).toBeLessThanOrEqual(max);
    }
  });

  test("files over a size limit may shrink but not grow, and no file joins the list", () => {
    // Measured 2026-11-15. Lower a number when a file shrinks; drop the entry when it fits.
    const pinned: Record<string, Record<string, number>> = {
      "src/data/balance.ts": { "max-lines": 916 },
      "src/ui/app.tsx": { "max-lines": 808, "max-lines-per-function": 741, complexity: 54 },
      "src/ui/screens/club-select-screen.tsx": { "max-lines-per-function": 364 },
      "src/ui/screens/offer-window-screen.tsx": { "max-lines-per-function": 342, complexity: 23 },
      "src/ui/screens/manager-screen.tsx": { "max-lines-per-function": 284 },
      "src/ui/components/squad-drawer.tsx": { "max-lines-per-function": 271 },
      "src/ui/screens/season-end-screen.tsx": { "max-lines-per-function": 245, complexity: 28 },
      "src/ui/screens/final-screen.tsx": { "max-lines-per-function": 214, complexity: 23 },
      "src/ui/components/offer-card.tsx": { "max-lines-per-function": 196, complexity: 38 },
      "src/logic/offers.ts": { "max-lines-per-function": 176, complexity: 31, "max-params": 9 },
      "src/logic/epilogue.ts": { "max-lines-per-function": 165 },
      "src/ui/components/info-popover.tsx": { "max-lines-per-function": 162 },
      "src/ui/screens/market-screen.tsx": { "max-lines-per-function": 160 },
      "src/ui/components/player-reports.tsx": { "max-lines-per-function": 151 },
      "src/logic/european-cups.ts": { "max-params": 6 },
    };
    for (const [file, limits] of Object.entries(SIZE_EXCEPTIONS)) {
      expect(Object.keys(pinned), "a new file on the exception list").toContain(file);
      for (const [rule, max] of Object.entries(limits)) {
        expect(max, `${file} ${rule}`).toBeLessThanOrEqual(pinned[file]?.[rule] ?? 0);
      }
    }
  });

  test("every direct dependency is pinned to an exact version", () => {
    // Decided 2026-11-15: a version moves only through a pull request (Dependabot
    // or a person), never through a range a fresh install resolves differently.
    for (const path of ["package.json", "deploy/package.json"]) {
      const manifest = JSON.parse(read(path)) as Record<string, Record<string, string> | undefined>;
      for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
        for (const [name, spec] of Object.entries(manifest[field] ?? {})) {
          expect(spec, `${path} ${name}`).toMatch(/^\d+\.\d+\.\d+$/);
        }
      }
    }
  });
});

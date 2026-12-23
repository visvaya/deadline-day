/**
 * Proves that each gate of this repository fails on a planted violation. A gate
 * that has never failed proves nothing: it passes just as well when it checks
 * nothing. For every gate the script runs the gate's own command on the clean
 * tree (it must pass), plants the violations, runs it again (it must fail and
 * name each violation) and deletes exactly what it planted.
 *
 * Usage: pnpm gate-canaries (needs a clean tree, gitleaks, actionlint,
 * shellcheck, and pipx or uvx for zizmor; .github/workflows/gate-canaries.yml)
 * A canary that passes means a blind gate: fix the gate, never the canary.
 *
 * Gates without a canary, and why:
 * - e2e and accessibility (`pnpm test:e2e`): needs browsers and a build, minutes per run.
 * - unit tests of `pnpm test:coverage`: the same Vitest runner as the statistical canary, and the
 *   run takes a minute or more; the coverage canary runs that command for the thresholds.
 * - `pnpm check:version`: compares committed trees, so a canary would have to commit;
 *   tests/scripts/version-scripts.test.ts and release-version.test.ts cover its rules.
 * - `pnpm audit` and dependency review: depend on published advisories, not on files here.
 * - CodeQL, Scorecard, CodeRabbit: run by their services, not by a command of this repository.
 * - deployment dry run, served release, monitor, rollback, freshness: need the host, credentials or
 *   the network; freshness rules are tested in the shared script's source repository.
 * - git hooks (identity, absolute paths): local only, CI never runs them.
 * - mutation testing: reports a score, gates nothing.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** Every string of one entry must appear on the same line of the output. */
type Expected = readonly string[];
type Canary = { readonly file: string; readonly content: string; readonly expect: Expected[] };
type Gate = {
  readonly name: string;
  readonly command: string;
  /** Runs once before the clean run. */
  readonly prepare?: string;
  /** `git add` the planted files: the gate lists its files through git. */
  readonly staged?: boolean;
  readonly canaries: readonly Canary[];
};

const EM_DASH = String.fromCodePoint(0x2014);
const EMOJI = String.fromCodePoint(0x1f600);
const ID = "zz-gate-canary";
const TOP_DIRS = ["src", "scripts", "tests"];
// A fixture, not a suppression in this file: assembled so that a text scan does not count it as one.
const UNUSED_DIRECTIVE = `// ${["oxlint", "disable", "next", "line"].join("-")} no-debugger`;

/** A canary whose output must name the file, plus `texts` on the same line. */
const canary = (file: string, content: string, ...texts: string[]): Canary => ({
  file,
  content,
  expect: [[file, ...texts]],
});

/** The same violation in every top-level directory that holds code. */
const inEveryDir = (name: string, content: string, ...texts: string[]): Canary[] =>
  TOP_DIRS.map((dir) => canary(`${dir}/${ID}-${name}`, content, ...texts));

/** The command of a named step of security.yml, so the canary runs it exactly as CI does. */
const securityStep = (step: string): string => {
  const workflow = readFileSync(".github/workflows/security.yml", "utf8");
  const after = workflow.split(`- name: ${step}\n`)[1]?.split("\n      - ")[0] ?? "";
  const command = /^ +run: (.+)$/mu.exec(after)?.[1];
  if (command === undefined) throw new Error(`security.yml has no run line in step "${step}"`);
  return command;
};

/** ubuntu-latest has pipx; a developer machine may have uvx only. */
const zizmor = (): string => {
  const command = securityStep("Audit workflows with zizmor");
  // Asked through the shell: knip reads a spawned binary name as an unlisted dependency.
  return run("command -v pipx").ok ? command : command.replace("pipx run zizmor==", "uvx zizmor@");
};

const unused = (name: string): string => `export const ${name} = 1;\n`;

const floating = "const later = async (): Promise<void> => {};\nlater();\nexport {};\n";

const lintGate: Gate = {
  name: "lint (layer boundaries, local rules, type-aware, limits, warnings)",
  command: "pnpm lint",
  canaries: [
    canary(
      `src/logic/${ID}-ui.ts`,
      'export { App } from "../ui/app";\nimport "../ui/app";\n',
      "import is restricted"
    ),
    canary(
      `src/logic/${ID}-react.ts`,
      'import { useState } from "react";\nexport const x = useState;\n',
      "'react' import is restricted"
    ),
    canary(
      `src/data/${ID}-leaf.ts`,
      'import { createRng } from "../logic/rng";\nexport const x = createRng;\n',
      "import is restricted"
    ),
    canary(
      `src/logic/${ID}-clock.ts`,
      "export const now = () => Date.now();\n",
      "Unexpected use of 'Date'"
    ),
    canary(
      `src/logic/${ID}-window.ts`,
      "export const w = () => window.innerWidth;\n",
      "Unexpected use of 'window'"
    ),
    ...["src/logic", "src/ui", "scripts", "tests"].map((dir) =>
      canary(
        `${dir}/${ID}-random.ts`,
        "export const roll = () => Math.random();\n",
        "'Math.random' is restricted"
      )
    ),
    canary(
      `src/logic/${ID}-cycle-a.ts`,
      `import { b } from "./${ID}-cycle-b";\nexport const a = (): number => b();\n`,
      "Dependency cycle"
    ),
    canary(
      `src/logic/${ID}-cycle-b.ts`,
      `import { a } from "./${ID}-cycle-a";\nexport const b = (): number => a();\n`,
      "Dependency cycle"
    ),
    canary(
      `src/logic/${ID}-params.ts`,
      "export const f = (a: 1, b: 2, c: 3, d: 4, e: 5, g: 6) => [a, b, c, d, e, g];\n",
      "too many parameters"
    ),
    canary(
      `src/logic/${ID}-bang.ts`,
      "export const f = (x?: string) => x!.length;\n",
      "non-null assertion"
    ),
    canary(
      `src/ui/${ID}-html.ts`,
      "export const f = (el: HTMLElement, html: string) => {\n  el.innerHTML = html;\n};\n",
      "DOM XSS"
    ),
    canary(`src/ui/${ID}-dash.ts`, `export const label = "a ${EM_DASH} b";\n`, "w tek", "gracza"),
    canary(`src/ui/${ID}-class.ts`, "export class Tile {}\n", "Classes are allowed only"),
    canary(
      `src/ui/${ID}-a11y.tsx`,
      "export const Box = ({ go }: { go: () => void }) => <div onClick={go}>x</div>;\n",
      "Static HTML elements"
    ),
    canary(
      `src/ui/${ID}-key.tsx`,
      "export const L = ({ a }: { a: string[] }) => a.map((v, i) => <li key={i}>{v}</li>);\n",
      "Array index"
    ),
    canary(`src/logic/${ID}-directive.ts`, `${UNUSED_DIRECTIVE}\nexport const x = 1;\n`, "Unused"),
    ...inEveryDir("any.ts", "export const x: any = 1;\n", "Unexpected `any`"),
    ...inEveryDir("floating.ts", floating, "Promises must be awaited"),
    canary(`tests/${ID}-imports-test.ts`, 'import "./smoke.test";\n', "import is restricted"),
    canary(
      `tests/e2e/${ID}-wait.spec.ts`,
      'import { test } from "@playwright/test";\ntest("x", async ({ page }) => {\n  await page.waitForTimeout(1);\n});\n',
      "waitForTimeout"
    ),
  ],
};

const cloneOf = (name: string): string =>
  `export const ${name} = (input: number): number => {\n${Array.from(
    { length: 40 },
    (_, line) => `  const ${name}${line} = input * ${line} + input;\n`
  ).join("")}  return ${name}39;\n};\n`;

/** Enough uncovered code to take every metric under its threshold. */
const uncovered = Array.from(
  { length: 1500 },
  (_, index) =>
    `export const f${index} = (x: number) => {\n  if (x > 0) {\n    return 1;\n  }\n  return x ? 2 : 3;\n};\n`
).join("");

const bulk = (): string => randomBytes(200 * 1024).toString("base64");

const fileGates: readonly Gate[] = [
  {
    name: "format",
    command: "pnpm format:check",
    canaries: [...TOP_DIRS, "."].map((dir) =>
      canary(`${dir === "." ? "" : `${dir}/`}${ID}-format.ts`, "export const x  =   1\n")
    ),
  },
  {
    name: "character scan",
    command: "pnpm check:text",
    canaries: [
      ...["src", "tests"].map((dir) =>
        canary(`${dir}/${ID}-dash.css`, `/* a ${EM_DASH} b */\n`, "em dash")
      ),
      ...[...TOP_DIRS, "docs"].map((dir) =>
        canary(`${dir}/${ID}-emoji.txt`, `${EMOJI}\n`, "emoji")
      ),
    ],
  },
  {
    name: "comment language",
    command: "pnpm lint:comment-language",
    staged: true,
    canaries: inEveryDir(
      "language.ts",
      "// to jest tylko komentarz po polsku\nexport {};\n",
      "looks Polish"
    ),
  },
  {
    name: "Markdown lint",
    command: "pnpm lint:md",
    canaries: ["", "docs/", ".github/"].map((dir) =>
      canary(`${dir}${ID}.md`, "#No space\n", "MD018")
    ),
  },
  {
    name: "documentation links",
    command: "pnpm check:doc-links",
    staged: true,
    canaries: [canary(`docs/${ID}.md`, "# A\n\n[b](missing-file.md) and `src/missing-file.ts`\n")],
  },
  {
    name: "conventions",
    command: "pnpm check:conventions",
    canaries: [
      ...TOP_DIRS.map((dir) => canary(`${dir}/Zz_Gate_Canary.ts`, "export {};\n", "kebab-case")),
      canary(
        `src/ui/${ID}-style.tsx`,
        "export const B = () => <div style={{ color: 1 }} />;\n",
        "inline styles"
      ),
    ],
  },
  {
    name: "type check",
    command: "pnpm typecheck",
    canaries: inEveryDir("types.ts", 'export const n: number = "x";\n', "TS2322"),
  },
  {
    name: "duplication",
    command: "pnpm quality:duplicates",
    canaries: TOP_DIRS.flatMap((dir) =>
      ["a", "b"].map((copy) => canary(`${dir}/${ID}-clone-${copy}.ts`, cloneOf(`${dir}Clone`)))
    ),
  },
  {
    name: "dead code (knip)",
    command: "pnpm quality:dead",
    canaries: [
      canary(`src/${ID}-orphan.ts`, unused("orphan")),
      canary(`scripts/rho/${ID}-orphan.ts`, unused("orphanScript")),
      {
        file: `src/${ID}-exports.ts`,
        content: `${unused("usedByTest")}${unused("usedByNobody")}`,
        expect: [["usedByNobody", `src/${ID}-exports.ts`]],
      },
      {
        file: `tests/${ID}-exports.test.ts`,
        content: `import { usedByTest } from "../src/${ID}-exports";\nexport const x = usedByTest;\n`,
        expect: [],
      },
    ],
  },
  {
    // Exports only tests use are accepted by decision (docs/decisions/commands.md); the gate is
    // for files and dependencies the game does not reach.
    name: "dead code (knip --production)",
    command: "pnpm quality:dead:production",
    canaries: [
      canary(`src/${ID}-test-only.ts`, unused("testOnly")),
      {
        file: `tests/${ID}-test-only.test.ts`,
        content: `import { testOnly } from "../src/${ID}-test-only";\nexport const x = testOnly;\n`,
        expect: [],
      },
    ],
  },
  {
    name: "career handicap anchors",
    command: "pnpm check:career-handicap-anchors",
    canaries: [
      {
        file: "src/data/career-handicap-anchors.ts",
        content: `${readFileSync("src/data/career-handicap-anchors.ts", "utf8")}// hand edit\n`,
        expect: [["career-handicap-anchors.ts is stale"]],
      },
    ],
  },
  {
    name: "bundle size budget",
    prepare: "pnpm build",
    command: "pnpm check:bundle",
    canaries: ["js", "css"].map((kind) => ({
      file: `dist/assets/${ID}.${kind}`,
      content: bulk(),
      expect: [[`${kind.toUpperCase()} bundle gzip size`]],
    })),
  },
  {
    name: "statistical tests",
    command: "pnpm test:statistical",
    canaries: [
      canary(
        `tests/${ID}.statistical.test.ts`,
        'import { expect, test } from "vitest";\ntest("canary", () => expect(1).toBe(2));\n'
      ),
    ],
  },
  {
    // The text summary names no file, so the four threshold messages are the evidence.
    name: "coverage thresholds",
    command: "pnpm test:coverage",
    canaries: [
      {
        file: `src/logic/${ID}-coverage.ts`,
        content: uncovered,
        expect: ["lines", "functions", "branches", "statements"].map((metric) => [
          `Coverage for ${metric}`,
          "threshold",
        ]),
      },
    ],
  },
];

/** Gates of CI outside `pnpm verify`. */
const ciGates = (): Gate[] => [
  {
    name: "pull request title (commitlint)",
    // The planted file stands for the title CI reads from the API.
    command: `{ cat ${ID}-title.txt 2>/dev/null || echo "ci: x"; } | pnpm exec commitlint`,
    canaries: [
      { file: `${ID}-title.txt`, content: "Wrong title\n", expect: [["type may not be empty"]] },
    ],
  },
  {
    // CI reads the history (`gitleaks git .`); a canary there would need a commit, so this covers
    // the rules and the allowlist through the directory mode.
    name: "secret scan (gitleaks, directory mode)",
    command: "gitleaks dir src --redact --no-banner --verbose",
    canaries: [
      // Assembled here so that this file holds no match.
      canary(
        `src/${ID}-secret.ts`,
        `export const t = "${["ghp", randomBytes(18).toString("hex")].join("_")}";\n`
      ),
    ],
  },
  {
    name: "actionlint",
    command: securityStep("Lint workflows with actionlint"),
    canaries: [
      canary(
        `.github/workflows/${ID}-actionlint.yml`,
        "on: push\njobs:\n  a:\n    runs-on: no-such-runner\n    steps:\n      - run: echo\n"
      ),
    ],
  },
  {
    name: "zizmor",
    command: zizmor(),
    canaries: [
      canary(
        `.github/workflows/${ID}-zizmor.yml`,
        'on: pull_request_target\npermissions: {}\njobs:\n  a:\n    name: a\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo "${{ github.event.pull_request.title }}"\n'
      ),
    ],
  },
  {
    name: "ShellCheck",
    command: securityStep("Check shell scripts with ShellCheck"),
    staged: true,
    // ShellCheck prints the file and the rule on different lines.
    canaries: [
      {
        file: `scripts/${ID}.sh`,
        content: "#!/bin/sh\necho $1\n",
        expect: [[`scripts/${ID}.sh`], ["SC2086"]],
      },
    ],
  },
];

const git = (...args: string[]): string => {
  const result = spawnSync("git", args, { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout;
};

const run = (command: string): { ok: boolean; output: string } => {
  const result = spawnSync("bash", ["-c", `set -o pipefail; ${command}`], {
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.signal !== null) throw new Error(`${command}: stopped by ${result.signal}`);
  const slashed = `${result.stdout}${result.stderr}`.replaceAll(String.fromCharCode(92), "/");
  return { ok: result.status === 0, output: slashed };
};

/** What is wrong with a gate; empty when it passes clean and fails on every violation. */
const problemsOf = (gate: Gate): string[] => {
  for (const command of [gate.prepare, gate.command].filter((c) => c !== undefined)) {
    const clean = run(command);
    if (!clean.ok) return [`fails before any canary is planted (${command}):\n${clean.output}`];
  }
  const planted: string[] = [];
  try {
    for (const { file, content } of gate.canaries) {
      const original = existsSync(file) ? readFileSync(file, "utf8") : null;
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
      planted.push(file);
      originals.set(file, original);
    }
    if (gate.staged === true) git("add", "--", ...planted);
    const { ok, output } = run(gate.command);
    const lines = output.split("\n");
    const missed = gate.canaries
      .flatMap((c) => c.expect)
      .filter((texts) => !lines.some((line) => texts.every((text) => line.includes(text))));
    if (!ok && missed.length === 0) return [];
    const why = ok ? "passes with the violations planted" : "fails without reporting";
    return [`${why}: ${missed.map((texts) => texts.join(" + ")).join("; ")}\n${output}`];
  } finally {
    if (gate.staged === true && planted.length > 0) git("reset", "--quiet", "--", ...planted);
    for (const file of planted) {
      const original = originals.get(file);
      if (original === null || original === undefined) rmSync(file, { force: true });
      else writeFileSync(file, original);
    }
  }
};

const originals = new Map<string, string | null>();

const main = (): number => {
  if (git("status", "--porcelain") !== "") {
    throw new Error("the tree is not clean; commit or stash first");
  }
  // Without a handler a signal kills the process before `finally` deletes the planted files.
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => {});
  let failed = 0;
  for (const gate of [lintGate, ...fileGates, ...ciGates()]) {
    const started = performance.now();
    const problems = problemsOf(gate);
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    console.log(`${problems.length === 0 ? "ok  " : "FAIL"} ${gate.name} (${seconds} s)`);
    for (const problem of problems) console.error(`${gate.name}: ${problem}`);
    failed += problems.length;
  }
  if (git("status", "--porcelain") !== "") throw new Error("the canaries left the tree dirty");
  return failed === 0 ? 0 : 1;
};

process.exitCode = main();

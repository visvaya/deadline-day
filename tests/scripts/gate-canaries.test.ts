import { execFileSync, spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import path from "node:path";

import { describe, expect, onTestFinished, test, vi } from "vitest";

import { makeTestTempDir } from "../temp-dir";

/**
 * What the gate canaries do with the files they plant, in a throwaway repository with a `pnpm`
 * that does nothing but hang while the case's files are planted. The gates themselves are proved
 * by running the script (.github/workflows/gate-canaries.yml).
 */

const repoRoot = process.cwd();
const COPIED = [
  "package.json",
  "scripts/gate-canaries.ts",
  ".github/workflows/security.yml",
  "src/data/career-handicap-anchors.ts",
];

// The developer's git settings and a surrounding hook's GIT_DIR must not reach the throwaway repository.
const gitEnv = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_"))),
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "test",
  GIT_AUTHOR_EMAIL: "test@example.invalid",
  GIT_COMMITTER_NAME: "test",
  GIT_COMMITTER_EMAIL: "test@example.invalid",
};

const packageScripts = (dir: string): Record<string, string> =>
  (
    JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    }
  ).scripts;

const fixture = () => {
  const dir = makeTestTempDir("gate-canaries");
  const repo = path.join(dir, "repo");
  for (const file of COPIED) {
    mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    writeFileSync(path.join(repo, file), readFileSync(path.join(repoRoot, file)));
  }
  const bin = path.join(dir, "bin");
  mkdirSync(bin);
  writeFileSync(
    path.join(bin, "pnpm"),
    '#!/bin/sh\nif [ -n "$HANG_WHEN" ] && sh -c "$HANG_WHEN"; then : > "$READY"; sleep 30; fi\n'
  );
  chmodSync(path.join(bin, "pnpm"), 0o755);
  const git = (...args: string[]): string =>
    execFileSync("git", args, { cwd: repo, env: gitEnv, encoding: "utf8" });
  const commit = (): void => {
    git("add", "--all");
    git("commit", "--quiet", "-m", "fixture");
  };
  git("init", "--quiet");
  commit();
  const ready = path.join(dir, "ready");
  /** Runs the package script the way `pnpm gate-canaries` does, in its own process group. */
  const start = (hangWhen: string) => {
    const child = spawn("sh", ["-c", `exec ${packageScripts(repo)["gate-canaries"]}`], {
      cwd: repo,
      detached: true,
      env: {
        ...gitEnv,
        PATH: [bin, path.join(repoRoot, "node_modules", ".bin"), process.env["PATH"]].join(":"),
        HANG_WHEN: hangWhen,
        READY: ready,
      },
      stdio: ["ignore", "ignore", "pipe"],
    });
    let errors = "";
    child.stderr.on("data", (chunk: Buffer) => (errors += chunk.toString()));
    const closed = once(child, "close");
    onTestFinished(() => {
      if (child.exitCode === null && child.signalCode === null) process.kill(-Number(child.pid), 9);
    });
    return { child, closed, errors: () => errors };
  };
  return { repo, ready, start, git, commit };
};

/** A condition true only while the named gate's files are planted. */
const PLANTED = {
  lint: "test -e src/logic/zz-gate-canary-ui.ts",
  "staged documentation links": "test -e docs/zz-gate-canary.md",
  "tracked career anchors": 'grep -q "hand edit" src/data/career-handicap-anchors.ts',
};

// Process groups and signals: POSIX only.
describe.skipIf(process.platform === "win32")("gate canaries", () => {
  test.each([
    ["SIGINT", "lint", "group"],
    ["SIGTERM", "staged documentation links", "group"],
    ["SIGHUP", "tracked career anchors", "group"],
    ["SIGINT", "tracked career anchors", "group"],
    ["SIGTERM", "lint", "script"],
  ] as const)(
    "%s while the %s canaries are planted leaves a clean tree (sent to the %s)",
    { timeout: 30_000 },
    async (signal, gate, target) => {
      const { ready, start, git } = fixture();
      const { child, closed, errors } = start(PLANTED[gate]);
      await vi.waitFor(() => expect(existsSync(ready)).toBe(true), { timeout: 20_000 });
      process.kill(target === "group" ? -Number(child.pid) : Number(child.pid), signal);
      const [code] = (await closed) as [number | null];
      expect(code).not.toBe(0);
      // The run ends there: it does not go on to the next gates.
      expect(errors()).toContain(`stopped by ${signal}`);
      expect(git("status", "--porcelain", "--untracked-files=all")).toBe("");
    }
  );

  test("a command of verify without a canary gate fails the run", { timeout: 30_000 }, async () => {
    const { repo, start, commit } = fixture();
    const manifest = path.join(repo, "package.json");
    writeFileSync(
      manifest,
      readFileSync(manifest, "utf8").replace('"verify": "', '"verify": "pnpm check:new && ')
    );
    commit();
    const { closed, errors } = start("");
    const [code] = (await closed) as [number | null];
    expect(code).not.toBe(0);
    expect(errors()).toContain("pnpm check:new");
  });
});

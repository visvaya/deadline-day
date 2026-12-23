import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { beforeEach, describe, expect, test } from "vitest";

import { makeTestTempDir } from "../temp-dir";

/**
 * A file moved out of the game into docs/ is a change to the game. The pull request file list names
 * the new path in `filename`, so every CI step that reads it has to ask for `previous_filename` too.
 */
const ROOT = process.cwd();
const RENAMED = [
  { filename: "docs/_headers", previous_filename: "public/_headers", status: "renamed" },
];

// The CI scripts run on Linux runners only, and need bash and jq.
describe.skipIf(process.platform === "win32")("a renamed file, by its old path", () => {
  let dir: string;
  let env: NodeJS.ProcessEnv;

  const git = (...args: string[]): string =>
    execFileSync("git", args, { cwd: dir, env, encoding: "utf8" });

  const write = (file: string, text: string): void => {
    mkdirSync(path.join(dir, path.dirname(file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  };

  beforeEach(() => {
    dir = makeTestTempDir("renamed-paths");
    env = {
      PATH: `${path.join(dir, "bin")}:${process.env["PATH"]}`,
      HOME: dir,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.com",
      GITHUB_REPOSITORY: "owner/repo",
      GITHUB_OUTPUT: path.join(dir, "output"),
      RUNNER_TEMP: dir,
      EVENT_NAME: "pull_request",
      PR_NUMBER: "1",
    };
    // `gh api ... --jq <filter>`, answering with the file list of one renaming pull request.
    write("files.json", JSON.stringify(RENAMED));
    write("bin/gh", `#!/usr/bin/env bash\njq -r "\${@: -1}" "${path.join(dir, "files.json")}"\n`);
    chmodSync(path.join(dir, "bin/gh"), 0o755);
    git("init", "--quiet");
    git("commit", "--quiet", "--allow-empty", "--message", "base");
  });

  const runGate = (): string => {
    execFileSync("bash", [path.join(ROOT, ".github/scripts/ci-gate.sh"), "verify"], {
      cwd: dir,
      env,
    });
    return readFileSync(path.join(dir, "output"), "utf8");
  };

  const runDryRunDecision = (): string => {
    const workflow = readFileSync(path.join(ROOT, ".github/workflows/ci.yml"), "utf8");
    const step = workflow.slice(workflow.indexOf("- name: Does the deployment need a dry run"));
    const script = step.slice(step.indexOf("run: |\n") + 7, step.indexOf("      - name: The "));
    execFileSync("bash", ["-eo", "pipefail", "-c", script], { cwd: dir, env });
    return readFileSync(path.join(dir, "output"), "utf8");
  };

  test("the CI gate runs in full", () => {
    expect(runGate()).toContain("docs_only=false\n");
  });

  test("the deployment dry run is needed", () => {
    expect(runDryRunDecision()).toBe("needed=true\n");
  });

  // Guards the other side: a file that was not renamed must add no second name.
  test("a docs-only pull request still skips both", () => {
    write("files.json", JSON.stringify([{ filename: "docs/a.md", status: "modified" }]));
    expect(runGate()).toContain("docs_only=true\n");
    write("output", "");
    expect(runDryRunDecision()).toBe("needed=false\n");
  });
});

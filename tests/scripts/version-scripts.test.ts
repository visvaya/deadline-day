import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "vitest";

import { makeTestTempDir } from "../temp-dir";

const TSX = import.meta.resolve("tsx");
// The developer's git settings and a surrounding hook's GIT_DIR must not reach the throwaway repository.
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_"))),
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "test",
  GIT_AUTHOR_EMAIL: "test@example.invalid",
  GIT_COMMITTER_NAME: "test",
  GIT_COMMITTER_EMAIL: "test@example.invalid",
};
let repo = "";

const git = (...args: string[]): void => {
  execFileSync("git", args, { cwd: repo, env });
};

const script = (name: string, ...args: string[]) =>
  spawnSync(
    process.execPath,
    ["--import", TSX, fileURLToPath(new URL(`../../scripts/${name}`, import.meta.url)), ...args],
    { cwd: repo, env, encoding: "utf8" }
  );

const write = (file: string, text: string): void => {
  mkdirSync(path.join(repo, path.dirname(file)), { recursive: true });
  writeFileSync(path.join(repo, file), text);
};

/** A file the game ships moves out of public/: rename detection would list only its new path. */
const repoWithMovedFile = (): void => {
  repo = makeTestTempDir("version-scripts");
  git("init", "--quiet");
  write("package.json", JSON.stringify({ version: "0.1.0" }));
  write(
    "src/data/changelog.ts",
    'export const CURRENT_VERSION = "0.01";\nexport const CHANGELOG: readonly ChangelogEntry[] = [\n];\n'
  );
  write("public/notes.txt", "a file the game serves\n");
  git("add", "--all");
  git("commit", "--quiet", "-m", "base");
  mkdirSync(path.join(repo, "docs"));
  renameSync(path.join(repo, "public/notes.txt"), path.join(repo, "docs/notes.txt"));
  git("add", "--all");
  git("commit", "--quiet", "-m", "move");
};

test("check:version sees a file moved out of the shipped folders", () => {
  repoWithMovedFile();
  const result = script("check-version.ts", "--base", "HEAD~1", "--title", "fix: move notes");
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("package.json must say 0.1.1");
});

test("version:bump sees a file moved out of the shipped folders", () => {
  repoWithMovedFile();
  const result = script("bump-version.ts", "fix: move notes", "--base", "HEAD~1");
  expect(result.status).toBe(0);
  expect(JSON.parse(readFileSync(path.join(repo, "package.json"), "utf8"))).toEqual({
    version: "0.1.1",
  });
});

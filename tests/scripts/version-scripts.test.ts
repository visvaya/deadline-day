import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "vitest";

import { toReleaseVersion } from "../../scripts/release-version";
import { CURRENT_VERSION } from "../../src/data/changelog";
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

const read = (file: string): string => readFileSync(path.join(repo, file), "utf8");
const readJson = (file: string): unknown => JSON.parse(read(file));

const BASE_ENTRY = { version: "0.01", date: "2026-01-01", notes: ["the first release"] };

/** A repository on the base version, with one file the game serves. */
const baseRepo = (): void => {
  repo = makeTestTempDir("version-scripts");
  git("init", "--quiet");
  write("package.json", JSON.stringify({ version: "0.1.0" }));
  write("src/data/changelog.ts", 'export const CURRENT_VERSION = "0.01";\n');
  write("src/data/changelog.json", `[\n  ${JSON.stringify(BASE_ENTRY)}\n]\n`);
  write("public/notes.txt", "a file the game serves\n");
  git("add", "--all");
  git("commit", "--quiet", "-m", "base");
};

/** A file the game ships moves out of public/: rename detection would list only its new path. */
const repoWithMovedFile = (): void => {
  baseRepo();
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
  expect(readJson("package.json")).toEqual({ version: "0.1.1" });
});

test("version:bump starts the entry in the history file and moves it with the title", () => {
  baseRepo();
  write("public/notes.txt", "changed\n");

  const fix = script("bump-version.ts", "fix: notes", "--base", "HEAD");
  expect(fix.stderr).toBe("");
  expect(fix.stdout).toContain("notes of 0.01.1 in src/data/changelog.json");
  expect(readJson("src/data/changelog.json")).toEqual([
    { version: "0.01.1", date: expect.any(String), notes: [] },
    BASE_ENTRY,
  ]);

  // Bumped again for another title: the branch's own entry takes the new number.
  expect(script("bump-version.ts", "feat: notes", "--base", "HEAD").status).toBe(0);
  expect(read("src/data/changelog.ts")).toBe('export const CURRENT_VERSION = "0.02";\n');
  expect(readJson("src/data/changelog.json")).toEqual([
    { version: "0.02", date: expect.any(String), notes: [] },
    BASE_ENTRY,
  ]);
});

test("version:bump writes the stock note of a release the player cannot see", () => {
  baseRepo();
  write("public/notes.txt", "changed\n");

  expect(script("bump-version.ts", "perf: notes", "--base", "HEAD").status).toBe(0);
  expect(readJson("src/data/changelog.json")).toEqual([
    { version: "0.01.1", date: expect.any(String), notes: ["Drobne poprawki techniczne."] },
    BASE_ENTRY,
  ]);
});

test("release:notes prints the entry of the history file", () => {
  baseRepo();
  // The script takes CURRENT_VERSION from its own source tree and the files from where it runs.
  const version = toReleaseVersion(CURRENT_VERSION);
  write("package.json", JSON.stringify({ version }));
  write("src/data/changelog.json", JSON.stringify([{ ...BASE_ENTRY, version: CURRENT_VERSION }]));

  const result = script("release-notes.ts", `v${version}`);
  expect(result.stderr).toBe("");
  expect(result.stdout).toBe(`Wersja ${CURRENT_VERSION} · 2026-01-01\n\n- the first release\n`);
});

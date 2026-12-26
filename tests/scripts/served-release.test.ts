import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, test } from "vitest";

import {
  compareVersions,
  comparisonWithServed,
  contentIdOf,
  filesOfWorker,
} from "../../scripts/served-release.mjs";
import { headerRules, headersForPath } from "../../scripts/static-headers.ts";
import { makeTestTempDir } from "../temp-dir";
import { precacheOf, renderServiceWorker, workerOf } from "../../scripts/write-service-worker.mjs";

const files = [
  { path: "index.html", sha256: "a" },
  { path: "assets/index-1.js", sha256: "b" },
  { path: "sw.js", sha256: "c" },
];

describe("contentIdOf", () => {
  test("does not depend on release.json or on the order of the files", () => {
    const id = contentIdOf(files, "host");
    expect(contentIdOf([...files].reverse(), "host")).toBe(id);
    expect(contentIdOf([...files, { path: "release.json", sha256: "commit" }], "host")).toBe(id);
  });

  test("changes with any file or with the host's configuration", () => {
    const id = contentIdOf(files, "host");
    expect(contentIdOf([...files, { path: "favicon.png", sha256: "d" }], "host")).not.toBe(id);
    expect(contentIdOf(files, "other host")).not.toBe(id);
  });
});

describe("comparisonWithServed", () => {
  const local = { version: "0.35.3", contentId: "new" };
  const served = (version: string, contentId: string) => JSON.stringify({ version, contentId });

  test("the same content is not published again", () => {
    expect(comparisonWithServed({ ...local, contentId: "old" }, served("0.35.2", "old"))).toEqual({
      same: true,
      problems: [],
    });
  });

  test("other content needs a version above the served one", () => {
    expect(comparisonWithServed(local, served("0.35.2", "old"))).toEqual({
      same: false,
      problems: [],
    });
    expect(comparisonWithServed(local, served("0.35.3", "old")).problems).toEqual([
      expect.stringContaining("not above the served 0.35.3"),
    ]);
    expect(comparisonWithServed(local, served("0.36.0", "old")).problems).toHaveLength(1);
  });

  test("nothing served, or something else, puts no limit", () => {
    for (const text of ["", "<html>not found</html>", "{}"]) {
      expect(comparisonWithServed(local, text)).toEqual({ same: false, problems: [] });
    }
  });
});

test("compareVersions orders by number, not by text", () => {
  expect(compareVersions("0.35.10", "0.35.9")).toBe(1);
  expect(compareVersions("0.36.0", "0.35.12")).toBe(1);
  expect(compareVersions("0.35.1", "0.35.1")).toBe(0);
  expect(() => compareVersions("0.35", "0.35.1")).toThrow();
});

test("filesOfWorker includes the crests fetched on demand", () => {
  const worker = workerOf(readFileSync("scripts/service-worker-template.js", "utf8"), [
    { path: "index.html", sha256: "a" },
    { path: "crests/x.svg", sha256: "c" },
  ]);

  expect(filesOfWorker(worker)).toEqual([
    { url: "/", sha256: "a" },
    { url: "/crests/x.svg", sha256: "c" },
  ]);
  // The worker of a release from before the on-demand list is still served.
  expect(filesOfWorker('const RELEASE = {"precache": []\n};')).toEqual([]);
});

test("filesOfWorker reads the list the build writes into the worker", () => {
  const precache = precacheOf([
    { path: "index.html", sha256: "a" },
    { path: "assets/index-1.js", sha256: "b" },
  ]);
  const worker = renderServiceWorker(
    readFileSync("scripts/service-worker-template.js", "utf8"),
    precache
  );
  expect(filesOfWorker(worker)).toEqual(precache);
  expect(() => filesOfWorker("self.addEventListener('fetch', () => {});")).toThrow(/no release/);
});

describe("the command line against a host", () => {
  const release = { version: "0.35.2", contentId: "old", sourceSha: "aaa" };
  const worker = renderServiceWorker(
    readFileSync("scripts/service-worker-template.js", "utf8"),
    precacheOf([{ path: "assets/index-1.js", sha256: "b" }])
  );
  const rules = headerRules(readFileSync("public/_headers", "utf8"));
  // What a test changes in the headers of one path; null takes a header away.
  let altered: { path: string; headers: Record<string, string | null> } | undefined;
  let releaseStatus = 200;
  let requests = 0;
  const server = createServer((request, response) => {
    requests += 1;
    const url = request.url ?? "/";
    const served = {
      ...headersForPath(rules, url),
      ...(altered?.path === url ? altered.headers : {}),
    };
    for (const [name, value] of Object.entries(served)) {
      // Lower case: header names compare without case.
      if (value !== null) response.setHeader(name.toLowerCase(), value);
    }
    if (request.url === "/release.json") {
      response.writeHead(releaseStatus).end(JSON.stringify(release));
    } else {
      response.end(worker);
    }
  });
  let address = "";

  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const bound = server.address();
    if (bound === null || typeof bound === "string") throw new Error("no port");
    address = `http://127.0.0.1:${bound.port}`;
  });
  afterAll(() => {
    server.close();
  });

  const builtRelease = (): string => {
    const dist = makeTestTempDir("served-release");
    writeFileSync(
      path.join(dist, "release.json"),
      JSON.stringify({ version: "0.35.3", contentId: "new" })
    );
    return dist;
  };

  const run = (...args: string[]) =>
    new Promise<{ code: unknown; stdout: string; stderr: string }>((resolve) => {
      execFile(
        process.execPath,
        ["scripts/served-release.mjs", ...args],
        { env: { ...process.env, GITHUB_OUTPUT: "" }, timeout: 4_000 },
        (error, stdout, stderr) => resolve({ code: error ? error.code : 0, stdout, stderr })
      );
    });

  test("compare refuses a host that fails on release.json", async () => {
    releaseStatus = 500;
    const result = await run("compare", address, builtRelease());
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("HTTP 500");
  });

  test("compare takes a missing release.json as nothing served", async () => {
    releaseStatus = 404;
    const result = await run("compare", address, builtRelease());
    expect(result.code).toBe(0);
    expect(result.stdout.trim()).toBe("different");
  });

  test("check reports a release built from another commit", async () => {
    releaseStatus = 200;
    const result = await run("check", address, "--source-sha", "bbb");
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("built from aaa, not bbb");
  });

  test.each(["3m", "-1", "Infinity", ""])(
    "check rejects --wait-s=%s before any request",
    async (wait) => {
      releaseStatus = 500;
      requests = 0;
      const result = await run("check", address, `--wait-s=${wait}`);
      expect(result.code).toBe(1);
      expect(result.stderr).toContain("usage:");
      expect(requests).toBe(0);
    }
  );

  test("headers accepts a host that serves what public/_headers says", async () => {
    releaseStatus = 200;
    altered = undefined;
    const result = await run("headers", address);
    expect(result.stderr).toBe("");
    expect(result.code).toBe(0);
  });

  test.each([
    ["a missing header", "/", "X-Content-Type-Options", null],
    ["a changed policy", "/assets/index-1.js", "Content-Security-Policy", "default-src *"],
    ["another cache rule", "/sw.js", "Cache-Control", "max-age=60"],
    ["another manifest type", "/manifest.webmanifest", "Content-Type", "application/json"],
    ["a cached release.json", "/release.json", "Cache-Control", "max-age=60"],
  ])("headers reports %s", async (_, urlPath, name, value) => {
    releaseStatus = 200;
    altered = { path: urlPath, headers: { [name]: value } };
    const result = await run("headers", address);
    const expected = headersForPath(rules, urlPath)[name];
    expect(result.code).toBe(1);
    expect(result.stderr.trim()).toBe(
      `served-release: ${urlPath}: ${name}: expected "${expected}", served ${value === null ? "nothing" : `"${value}"`}`
    );
  });
});

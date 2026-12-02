import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import {
  evaluateWorkspace,
  getDefaultCacheDirs,
  hasAtLeastSourceFiles,
  hasIndexDb,
  resolveProjectRoot,
  toProjectDbName,
} from "../src/checker.mjs";

const tempDirs = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function makeTempDir(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function populateSourceFiles(rootDir, count, subDir = "src") {
  const target = path.join(rootDir, subDir);
  fs.mkdirSync(target, { recursive: true });
  for (let i = 0; i < count; i += 1) {
    fs.writeFileSync(path.join(target, `mod${i}.ts`), `export const n${i} = ${i};\n`);
  }
}

describe("codebase-memory-guard", () => {
  it("normalizes Windows and POSIX project paths identically to codebase-memory-mcp", () => {
    assert.equal(
      toProjectDbName("C:\\Users\\stillmvd\\Projects\\Android Apps\\Businka"),
      "C-Users-stillmvd-Projects-Android-Apps-Businka",
    );
    assert.equal(
      toProjectDbName("C:\\Users\\stillmvd\\Projects\\Freelance\\AM 2.0"),
      "C-Users-stillmvd-Projects-Freelance-AM-2.0",
    );
    assert.equal(
      toProjectDbName("/Users/max/Projects/My App"),
      "Users-max-Projects-My-App",
    );
  });

  it("collects cross-platform default cache dirs with env overrides first", () => {
    const dirs = getDefaultCacheDirs({
      homeDir: "/home/dev",
      env: {
        CBM_CACHE_DIR: "/custom/cbm",
        XDG_CACHE_HOME: "/xdg",
        LOCALAPPDATA: "/local",
      },
    });
    assert.ok(dirs[0].endsWith("cbm"));
    assert.ok(dirs.some((d) => d.includes("codebase-memory-mcp")));
  });

  it("ignores aggregator folders without git or project markers and ignores small repos", () => {
    const cacheDir = makeTempDir("cbm-cache-");
    const aggregator = makeTempDir("cbm-agg-");
    populateSourceFiles(aggregator, 25, "nested-app/src");

    assert.equal(resolveProjectRoot(aggregator, { gitRootResolver: () => null }), null);
    assert.equal(
      evaluateWorkspace(aggregator, { cacheDirs: [cacheDir], config: {}, gitRootResolver: () => null }),
      null,
    );

    const smallRepo = makeTempDir("cbm-small-");
    populateSourceFiles(smallRepo, 8);
    assert.equal(hasAtLeastSourceFiles(smallRepo, 20), false);
    assert.equal(
      evaluateWorkspace(smallRepo, { cacheDirs: [cacheDir], config: {}, gitRootResolver: () => smallRepo }),
      null,
    );
  });

  it("supports non-git projects when cwd has a root project marker", () => {
    const cacheDir = makeTempDir("cbm-cache-");
    const appDir = makeTempDir("cbm-pkg-");
    fs.writeFileSync(path.join(appDir, "package.json"), '{"name":"demo"}\n');
    populateSourceFiles(appDir, 22);

    assert.equal(resolveProjectRoot(appDir, { gitRootResolver: () => null }), appDir);
    const notice = evaluateWorkspace(appDir, {
      cacheDirs: [cacheDir],
      config: {},
      gitRootResolver: () => null,
    });
    assert.ok(notice && notice.includes("index_repository"));
    assert.ok(notice.includes("Проиндексировал"));
  });

  it("requires indexing for large unindexed repos and stays silent once db exists or ignored", () => {
    const cacheDir = makeTempDir("cbm-cache-");
    const bigRepo = makeTempDir("cbm-big-");
    populateSourceFiles(bigRepo, 22);
    populateSourceFiles(bigRepo, 50, "node_modules/pkg");

    const notice = evaluateWorkspace(bigRepo, {
      cacheDirs: [cacheDir],
      config: {},
      gitRootResolver: () => bigRepo,
    });
    assert.ok(notice && notice.includes("index_repository"));

    assert.equal(
      evaluateWorkspace(bigRepo, {
        cacheDirs: [cacheDir],
        config: { enabled: false },
        gitRootResolver: () => bigRepo,
      }),
      null,
    );

    assert.equal(
      evaluateWorkspace(bigRepo, {
        cacheDirs: [cacheDir],
        config: { ignore: [path.basename(bigRepo)] },
        gitRootResolver: () => bigRepo,
      }),
      null,
    );

    assert.equal(
      evaluateWorkspace(bigRepo, {
        cacheDirs: [cacheDir],
        config: { minSourceFiles: 30 },
        gitRootResolver: () => bigRepo,
      }),
      null,
    );

    fs.writeFileSync(path.join(cacheDir, `${toProjectDbName(bigRepo)}.db`), "");
    assert.equal(hasIndexDb(bigRepo, [cacheDir]), true);
    assert.equal(
      evaluateWorkspace(bigRepo, {
        cacheDirs: [cacheDir],
        config: {},
        gitRootResolver: () => bigRepo,
      }),
      null,
    );
  });
});

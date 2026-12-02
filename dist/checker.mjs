import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

export const DEFAULT_MIN_SOURCE_FILES = 20;
const MAX_DIRS = 400;

const IGNORED_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "target",
  ".next",
  ".nuxt",
  "out",
  "coverage",
  "vendor",
  ".venv",
  "venv",
  "__pycache__",
  ".gradle",
  ".idea",
  ".vscode",
  ".turbo",
  ".cache",
  "bin",
  "obj",
]);

const PROJECT_MARKERS = [
  "package.json",
  "Cargo.toml",
  "pyproject.toml",
  "go.mod",
  "pom.xml",
  "settings.gradle",
  "settings.gradle.kts",
  "composer.json",
  "Package.swift",
  "pubspec.yaml",
  "CMakeLists.txt",
];

const SOURCE_EXTS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".py",
  ".rs",
  ".go",
  ".kt",
  ".kts",
  ".java",
  ".cs",
  ".cpp",
  ".cc",
  ".c",
  ".h",
  ".hpp",
  ".swift",
  ".rb",
  ".php",
  ".vue",
  ".svelte",
  ".dart",
  ".scala",
  ".lua",
  ".zig",
  ".sql",
]);

export function toProjectDbName(rootPath) {
  const isWinAbs = /^[a-zA-Z]:[\\/]/.test(rootPath);
  const raw = isWinAbs || rootPath.startsWith("/") ? rootPath : path.resolve(rootPath);
  return raw
    .replace(/[:\\/\s]+/g, "-")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getDefaultCacheDirs({ homeDir = os.homedir(), env = process.env } = {}) {
  const dirs = [];
  if (env.CBM_CACHE_DIR && env.CBM_CACHE_DIR.trim()) {
    dirs.push(path.resolve(env.CBM_CACHE_DIR.trim()));
  }
  if (env.XDG_CACHE_HOME && env.XDG_CACHE_HOME.trim()) {
    dirs.push(path.join(env.XDG_CACHE_HOME.trim(), "codebase-memory-mcp"));
  }
  dirs.push(path.join(homeDir, ".cache", "codebase-memory-mcp"));
  dirs.push(path.join(homeDir, "Library", "Caches", "codebase-memory-mcp"));
  if (env.LOCALAPPDATA && env.LOCALAPPDATA.trim()) {
    dirs.push(path.join(env.LOCALAPPDATA.trim(), "codebase-memory-mcp"));
  }
  return [...new Set(dirs)];
}

export function loadUserConfig(
  configFile = path.join(os.homedir(), ".gemini", "config", "codebase-memory-guard.json"),
) {
  try {
    const parsed = JSON.parse(fs.readFileSync(configFile, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function resolveGitRoot(cwd) {
  try {
    const out = execFileSync("git", ["-C", cwd, "rev-parse", "--show-toplevel"], {
      encoding: "utf8",
      timeout: 2000,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return out ? path.resolve(out) : null;
  } catch {
    return null;
  }
}

export function resolveProjectRoot(cwd, { gitRootResolver = resolveGitRoot } = {}) {
  if (!cwd) return null;
  const resolved = path.resolve(cwd);
  const gitRoot = gitRootResolver(resolved);
  if (gitRoot) return gitRoot;

  for (const marker of PROJECT_MARKERS) {
    if (fs.existsSync(path.join(resolved, marker))) {
      return resolved;
    }
  }
  return null;
}

export function hasIndexDb(rootPath, cacheDirs) {
  const dbName = `${toProjectDbName(rootPath)}.db`;
  for (const dir of cacheDirs) {
    if (fs.existsSync(path.join(dir, dbName))) {
      return true;
    }
  }
  return false;
}

export function hasAtLeastSourceFiles(rootDir, threshold = DEFAULT_MIN_SOURCE_FILES) {
  let count = 0;
  let visitedDirs = 0;
  const queue = [rootDir];

  while (queue.length > 0 && visitedDirs < MAX_DIRS) {
    const dir = queue.shift();
    visitedDirs += 1;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) {
          queue.push(path.join(dir, entry.name));
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (SOURCE_EXTS.has(ext)) {
          count += 1;
          if (count >= threshold) return true;
        }
      }
    }
  }
  return false;
}

function isIgnoredProject(root, ignoreList) {
  if (!Array.isArray(ignoreList) || ignoreList.length === 0) return false;
  const baseLower = path.basename(root).toLowerCase();
  const normLower = root.replace(/\\/g, "/").toLowerCase();
  return ignoreList.some((item) => {
    const token = String(item || "").trim().replace(/\\/g, "/").toLowerCase();
    return Boolean(token) && (baseLower === token || normLower.endsWith(`/${token}`) || normLower === token);
  });
}

export function evaluateWorkspace(
  cwd,
  {
    cacheDirs = getDefaultCacheDirs(),
    config = loadUserConfig(),
    env = process.env,
    threshold,
    gitRootResolver = resolveGitRoot,
  } = {},
) {
  if (!cwd) return null;
  if (config.enabled === false) return null;

  const envThreshold = Number.parseInt(env.CBM_GUARD_MIN_FILES || "", 10);
  const effectiveThreshold =
    Number.isInteger(threshold) && threshold > 0
      ? threshold
      : Number.isInteger(envThreshold) && envThreshold > 0
        ? envThreshold
        : Number.isInteger(config.minSourceFiles) && config.minSourceFiles > 0
          ? config.minSourceFiles
          : DEFAULT_MIN_SOURCE_FILES;

  const root = resolveProjectRoot(cwd, { gitRootResolver });
  if (!root) return null;
  if (isIgnoredProject(root, config.ignore)) return null;
  if (hasIndexDb(root, cacheDirs)) return null;
  if (!hasAtLeastSourceFiles(root, effectiveThreshold)) return null;

  const projectName = path.basename(root);
  const posixRoot = root.replace(/\\/g, "/");
  return [
    `codebase-memory-guard: крупный проект «${projectName}» (${posixRoot}, от ${effectiveThreshold} исходных файлов) ещё не проиндексирован в codebase-memory-mcp.`,
    `Перед поиском, чтением или правкой кода сначала вызови index_repository (repo_path: "${posixRoot}") и коротко напиши пользователю «Проиндексировал ${projectName} в codebase-memory-mcp». После этого работай по графу.`,
  ].join("\n");
}

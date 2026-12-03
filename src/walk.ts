/**
 * @module walk
 *
 * Recursively walk through a directory and yield information about each file and directory encountered.
 *
 * @example
 * ```ts
 * import { walk, walkSync } from "elysius";
 *
 * for await (const entry of walk("src")) {
 *   console.log(entry);
 * }
 *
 * const files = Array.fromAsync(walk("src"));
 *
 * for (const entry of walkSync("src")) {
 *   console.log(entry);
 * }
 *
 * const files = Array.from(walkSync("src"));
 * ```
 */
import type { Stats } from "node:fs";
import { readdirSync, realpathSync, statSync } from "node:fs";
import { lstat, readdir, realpath, stat } from "node:fs/promises";
import { basename, join, normalize } from "node:path";

export interface WalkEntry {
  /**
   * The name of the entry.
   *
   * NOTE: This is the name of the file or directory, not the full path.
   */
  name: string;

  /**
   * Full path of the entry.
   */
  path: string;

  /**
   * Whether or not the entry is a file.
   */
  isFile: boolean;

  /**
   * Whether or not the entry is a directory.
   */
  isDirectory: boolean;

  /**
   * Whether or not the entry is a symbolic link.
   */
  isSymlink: boolean;
}

export interface WalkOptions {
  /**
   * The maximum depth to walk through.
   *
   * @default {Number.POSITIVE_INFINITY}
   */
  maxDepth?: number;

  /**
   * Whether to include files in the walk.
   *
   * @default {true}
   */
  includeFiles?: boolean;

  /**
   * Whether to include directories in the walk.
   * @default {true}
   */
  includeDirs?: boolean;

  /**
   * Whether to include symbolic links in the walk.
   *
   * NOTE:
   * This option is only meaningful if `followSymlinks` is set to `false`.
   *
   * @default {true}
   */
  includeSymlinks?: boolean;

  /**
   * Whether to follow symbolic links.
   *
   * @default {false}
   */
  followSymlinks?: boolean;

  /**
   * An array of regular expressions to exclude from the walk.
   *
   * @default {[]}
   */
  exclude?: RegExp[];
}

type ResolvedWalkOptions = Required<Omit<WalkOptions, "exclude">> & Pick<WalkOptions, "exclude">;
type WalkEntryInfo = Pick<Stats, "isFile" | "isDirectory" | "isSymbolicLink">;

function resolveWalkOptions({
  maxDepth = Number.POSITIVE_INFINITY,
  includeFiles = true,
  includeDirs = true,
  includeSymlinks = true,
  followSymlinks = false,
  exclude,
}: WalkOptions): ResolvedWalkOptions {
  return { maxDepth, includeFiles, includeDirs, includeSymlinks, followSymlinks, exclude };
}

function matchesWalkExclusion(path: string, pattern: RegExp): boolean {
  if (!pattern.global) return pattern.test(path);

  // Global matches start from the beginning of each path, as with String#match.
  pattern.lastIndex = 0;
  try {
    return pattern.test(path);
  } finally {
    pattern.lastIndex = 0;
  }
}

function shouldIncludePath(path: string, exclude?: RegExp[]): boolean {
  return !(exclude?.some((pattern) => matchesWalkExclusion(path, pattern)) ?? false);
}

function createWalkEntry(path: string, info: WalkEntryInfo, name = basename(path)): WalkEntry {
  return {
    path,
    name,
    isFile: info.isFile(),
    isDirectory: info.isDirectory(),
    isSymlink: info.isSymbolicLink(),
  };
}

function childWalkOptions(options: ResolvedWalkOptions): WalkOptions {
  const { maxDepth, includeFiles, includeDirs, includeSymlinks, followSymlinks } = options;
  return { maxDepth: maxDepth - 1, includeFiles, includeDirs, includeSymlinks, followSymlinks };
}

function walkPathError(dir: string, cause: unknown): Error {
  const message = cause instanceof Error ? cause.message : String(cause);
  return new Error(`Error walking path "${normalize(dir)}": ${message}`, { cause });
}

async function* walkDirectoryChildren(dir: string, options: ResolvedWalkOptions) {
  const entries = await readdir(dir, { withFileTypes: true, encoding: "utf-8" });
  for (const entry of entries) {
    const path = join(dir, entry.name);
    const initial = createWalkEntry(path, entry, entry.name);
    if (initial.isSymlink && !options.followSymlinks) {
      if (options.includeSymlinks && shouldIncludePath(path, options.exclude)) yield initial;
      continue;
    }

    // The target can become a symlink again between realpath and lstat.
    const resolved = initial.isSymlink
      ? createWalkEntry(path, await lstat(await realpath(path)), entry.name)
      : initial;
    if (resolved.isSymlink || resolved.isDirectory) {
      yield* walk(path, childWalkOptions(options));
    } else if (options.includeFiles && shouldIncludePath(path, options.exclude)) {
      yield resolved;
    }
  }
}

/** Recursively yield information about each file and directory encountered. */
export async function* walk(
  dir: string,
  options: WalkOptions = {},
): AsyncIterableIterator<WalkEntry> {
  const resolved = resolveWalkOptions(options);
  if (resolved.maxDepth < 0) return;

  if (resolved.includeDirs && shouldIncludePath(dir, resolved.exclude)) {
    yield createWalkEntry(dir, await stat(dir));
  }
  if (resolved.maxDepth < 1 || !shouldIncludePath(dir, resolved.exclude)) return;

  try {
    yield* walkDirectoryChildren(dir, resolved);
  } catch (error) {
    throw walkPathError(dir, error);
  }
}

function readWalkDirectorySync(dir: string) {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    throw walkPathError(dir, error);
  }
}

/** Recursively yield information about each file and directory encountered. */
export function* walkSync(dir: string, options: WalkOptions = {}): Iterable<WalkEntry> {
  const resolved = resolveWalkOptions(options);
  const { exclude, followSymlinks, includeDirs, includeFiles, includeSymlinks, maxDepth } =
    resolved;
  if (maxDepth < 0) return;

  if (includeDirs && shouldIncludePath(dir, exclude)) yield createWalkEntry(dir, statSync(dir));
  if (maxDepth < 1 || !shouldIncludePath(dir, exclude)) return;

  for (const entry of readWalkDirectorySync(dir)) {
    const path = join(dir, entry.name);
    const initial = createWalkEntry(path, entry, entry.name);
    if (initial.isSymlink && !followSymlinks) {
      if (includeSymlinks && shouldIncludePath(path, exclude)) yield initial;
      continue;
    }

    const followed = initial.isSymlink
      ? createWalkEntry(path, statSync(realpathSync(path)), entry.name)
      : initial;
    if (followed.isSymlink || followed.isDirectory) {
      yield* walkSync(path, childWalkOptions(resolved));
    } else if (includeFiles && shouldIncludePath(path, exclude)) {
      yield followed;
    }
  }
}

import { join, normalize } from "node:path";

import { expect, it } from "vitest";

import type { WalkEntry, WalkOptions } from "../src/walk";
import { walk, walkSync } from "../src/walk";

const fixtures = join(__dirname, "fixtures");
const symlinks = join(fixtures, "a", "symlinks");
const walkers = [
  { name: "walk", walkDirectory: walk },
  { name: "walkSync", walkDirectory: walkSync },
];

async function collectWalkEntries(
  walkDirectory: typeof walk | typeof walkSync,
  directory: string,
  options?: WalkOptions,
): Promise<WalkEntry[]> {
  const entries: WalkEntry[] = [];
  for await (const entry of walkDirectory(directory, options)) {
    entries.push(entry);
  }
  return entries;
}

it.each(walkers)("$name walks a directory with default options", async ({ walkDirectory }) => {
  const files = await collectWalkEntries(walkDirectory, fixtures);

  expect(files).toHaveLength(8);
  expect(files[0]).toMatchObject({ name: "fixtures", isDirectory: true, path: fixtures });
});

it.each(walkers)("$name throws when the root is not a directory", async ({ walkDirectory }) => {
  const location = normalize(join(fixtures, "package.json"));

  await expect(collectWalkEntries(walkDirectory, location)).rejects.toThrow(
    new Error(`Error walking path "${location}": ENOTDIR: not a directory, scandir '${location}'`),
  );
});

it.each(walkers)("$name can omit files and symlinks", async ({ walkDirectory }) => {
  const files = await collectWalkEntries(walkDirectory, fixtures, {
    includeFiles: false,
    includeSymlinks: false,
  });

  expect(files).toHaveLength(4);
  expect(files[0]).toMatchObject({ name: "fixtures", isDirectory: true, path: fixtures });
});

it.each(walkers)("$name can omit directories", async ({ walkDirectory }) => {
  const files = await collectWalkEntries(walkDirectory, fixtures, { includeDirs: false });

  expect(files).toHaveLength(4);
  expect(files[3]).toMatchObject({ name: "package.json" });
});

it.each(walkers)("$name stops at maxDepth", async ({ walkDirectory }) => {
  const files = await collectWalkEntries(walkDirectory, fixtures, { maxDepth: 1 });

  expect(files).toStrictEqual([
    {
      path: fixtures,
      name: "fixtures",
      isFile: false,
      isDirectory: true,
      isSymlink: false,
    },
    {
      path: join(fixtures, "a"),
      name: "a",
      isFile: false,
      isDirectory: true,
      isSymlink: false,
    },
    {
      path: join(fixtures, "minions.jpg"),
      name: "minions.jpg",
      isFile: true,
      isDirectory: false,
      isSymlink: false,
    },
    {
      path: join(fixtures, "package.json"),
      name: "package.json",
      isFile: true,
      isDirectory: false,
      isSymlink: false,
    },
  ]);
});

it.each(walkers)("$name can omit symlinks", async ({ walkDirectory }) => {
  const files = await collectWalkEntries(walkDirectory, symlinks, { includeSymlinks: false });

  expect(files).toHaveLength(1);
  expect(files[0]).toMatchObject({ name: "symlinks", isDirectory: true, path: symlinks });
});

it.each(walkers)("$name includes symlinks by default", async ({ walkDirectory }) => {
  const files = await collectWalkEntries(walkDirectory, symlinks);

  expect(files).toHaveLength(2);
  expect(files[1]).toStrictEqual({
    path: join(symlinks, "README.md"),
    name: "README.md",
    isFile: false,
    isDirectory: false,
    isSymlink: true,
  });
});

it.each(walkers)("$name can follow symlinks", async ({ walkDirectory }) => {
  const files = await collectWalkEntries(walkDirectory, symlinks, { followSymlinks: true });

  expect(files).toHaveLength(2);
  expect(files[1]).toStrictEqual({
    path: join(symlinks, "README.md"),
    name: "README.md",
    isFile: true,
    isDirectory: false,
    isSymlink: false,
  });
});

it.each(walkers)("$name omits files that match an exclusion", async ({ walkDirectory }) => {
  const files = await collectWalkEntries(walkDirectory, fixtures, { exclude: [/minions\.jpg/u] });

  expect(files).toHaveLength(7);
  expect(files[0]).toMatchObject({ name: "fixtures", isDirectory: true, path: fixtures });
  expect(files.map((file) => file.name)).not.toContain("minions.jpg");
});

it.each(walkers)(
  "$name resets a global exclusion before checking each path",
  async ({ walkDirectory }) => {
    const exclude = /minions\.jpg|package\.json/gu;
    exclude.lastIndex = 1000;

    const files = await collectWalkEntries(walkDirectory, fixtures, {
      exclude: [exclude],
      maxDepth: 1,
    });

    expect(files.map((file) => file.name)).toStrictEqual(["fixtures", "a"]);
    expect(exclude.lastIndex).toBe(0);
  },
);

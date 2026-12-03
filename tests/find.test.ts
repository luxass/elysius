import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";

import { describe, expect, it } from "vitest";

import { find, findSync } from "../src/find";

function hasVersionField(json: string): boolean {
  const data: unknown = JSON.parse(json);
  return typeof data === "object" && data !== null && "version" in data && data.version != null;
}

async function hasPackageVersion(file: string): Promise<boolean> {
  return basename(file) === "package.json" && hasVersionField(await readFile(file, "utf-8"));
}

function hasPackageVersionSync(file: string): boolean {
  return basename(file) === "package.json" && hasVersionField(readFileSync(file, "utf-8"));
}

it("finds a single file without cwd", async () => {
  const result = await find(["minions.jpg", "package.json"]);

  expect(result).toBe(join(__dirname, "..", "package.json"));
});

it("finds a single file with cwd", async () => {
  const result = await find("package.json", {
    cwd: join(__dirname, "fixtures", "a", "b"),
  });

  expect(result).toBe(join(__dirname, "fixtures", "package.json"));
  expect(result).not.toBe(join(__dirname, "package.json"));
});

it("expect null when no files found", async () => {
  const result = await find("package.json5");

  expect(result).toBeNull();
});

it("find file with custom test function", async () => {
  const result = await find("package.json", {
    cwd: join(__dirname, "fixtures", "a", "b"),
    test: hasPackageVersion,
  });

  expect(result).toBe(join(__dirname, "fixtures", "package.json"));
});

it("expect find to stop when stop is reached", async () => {
  const result = await find("package.json", {
    cwd: join(__dirname, "fixtures", "a", "b"),
    stop: join(__dirname, "fixtures", "a"),
  });

  expect(result).toBeNull();
});

it("uses the default paths when cwd and stop are empty", async () => {
  const options = { cwd: "", stop: "" };
  const expected = join(__dirname, "..", "package.json");

  await expect(find("package.json", options)).resolves.toBe(expected);
  expect(findSync("package.json", options)).toBe(expected);
});

describe("findSync lookup", () => {
  it("finds a single file without cwd", () => {
    const result = findSync(["minions.jpg", "package.json"]);

    expect(result).toBe(join(__dirname, "..", "package.json"));
  });

  it("finds a single file with cwd", () => {
    const result = findSync("package.json", {
      cwd: join(__dirname, "fixtures", "a", "b"),
    });

    expect(result).toBe(join(__dirname, "fixtures", "package.json"));
    expect(result).not.toBe(join(__dirname, "package.json"));
  });

  it("expect null when no files found", () => {
    const result = findSync("package.json5");

    expect(result).toBeNull();
  });
});

describe("findSync callback and stop options", () => {
  it("finds a file with a custom test function", () => {
    const result = findSync("package.json", {
      cwd: join(__dirname, "fixtures", "a", "b"),
      test: hasPackageVersionSync,
    });

    expect(result).toBe(join(__dirname, "fixtures", "package.json"));
  });

  it("throw error when using async test inside sync", () => {
    expect(() =>
      findSync("package.json", {
        cwd: join(__dirname, "fixtures", "a", "b"),
        async test(file) {
          return (await readFile(file, "utf-8")).length > 0;
        },
      }),
    ).toThrow(/^You are using a async test in sync mode\.$/u);
  });

  it("expect find to stop when stop is reached", () => {
    const result = findSync("package.json", {
      cwd: join(__dirname, "fixtures", "a", "b"),
      stop: join(__dirname, "fixtures", "a"),
    });

    expect(result).toBeNull();
  });
});

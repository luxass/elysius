# elysius

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]

## 📦 Installation

```sh
npm install elysius
```

## 📚 Usage

```ts
import { find, findSync, walk, walkSync } from "elysius";

const path = await find("package.json"); // returns `null` if not found
const path = findSync("package.json"); // returns `null` if not found

const path = await find(["package.json", "tsconfig.json"]); // returns the first found file
const path = findSync(["package.json", "tsconfig.json"]); // returns the first found file

const path = await find(["package.json", "tsconfig.json"], {
  cwd: "src",
  async test(path) {
    const base = basename(file);
    if (base === "package.json") {
      const content = JSON.parse(await readFile(file, "utf-8"));
      return content.version;
    }
    return false;
  },
}); // returns `package.json` if it has a version field

const path = findSync(["package.json", "tsconfig.json"], {
  cwd: "src",
  test(path) {
    const base = basename(file);
    if (base === "package.json") {
      const content = JSON.parse(readFileSync(file, "utf-8"));
      return content.version;
    }
    return false;
  },
}); // returns `package.json` if it has a version field

for await (const entry of walk("src")) {
  console.log(entry); // prints one file at a time
}

const paths = Array.fromAsync(walk("src")); // returns an array of all files in `src`

for (const entry of walkSync("src")) {
  console.log(entry); // prints one file at a time
}

const paths = Array.from(walkSync("src")); // returns an array of all files in `src`
```

## Development

Use Node.js 24 LTS and the pnpm version pinned in `package.json`. Run `pnpm install --frozen-lockfile` to install dependencies.

Run `pnpm lint` to check the code. Run `pnpm fmt:check` to check formatting. Run `pnpm fmt` to fix formatting. Change dependency versions in `pnpm-workspace.yaml`. Run `pnpm install` to update the lockfile.

## Releases

Before the first release, update the `npm-registry` environment to allow the `main` branch instead of only `v*` tags. Set up a `release-approval` environment that allows `main` and requires a reviewer.

Update the npm trusted publisher to use `release.yaml` instead of `release.yml`. Enable `npm stage publish` only.

Set an unpublished version in `package.json`. Merge the version change to `main`. Run the Release workflow from `main`. After you approve the staged version on npm, approve the `release-approval` job. The workflow then creates the tag and GitHub release. New releases go to npm only.

## 📄 License

Published under [MIT License](./LICENSE).

<!-- Badges -->

[npm-version-src]: https://img.shields.io/npm/v/elysius?style=flat&colorA=18181B&colorB=4169E1
[npm-version-href]: https://npmjs.com/package/elysius
[npm-downloads-src]: https://img.shields.io/npm/dm/elysius?style=flat&colorA=18181B&colorB=4169E1
[npm-downloads-href]: https://npmjs.com/package/elysius

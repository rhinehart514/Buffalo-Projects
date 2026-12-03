#!/usr/bin/env node
/**
 * Every primitive in components/ui and pattern in components/patterns has a
 * React Cosmos fixture that renders its states, so each Library atom has a
 * code version to set beside it. This fails for any component that no
 * `*.fixture.tsx` under src or app imports.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

/** Files in components/ui and components/patterns that are not components. */
const NOT_COMPONENTS = new Set([
  "fieldShared.tsx",
  "useReturnFocus.ts",
  "buffaloMarkDots.ts",
]);
const NOT_COMPONENT_SUFFIX = /\.(test|stories)\.[^.]+$|\.css$/;

/**
 * The components in a directory listing: `ui/*.tsx` files and everything in
 * `patterns` (a folder such as Say counts as one component).
 * @param {{ layer: "ui" | "patterns", entries: { name: string, directory: boolean }[] }} listing
 * @returns {{ layer: string, name: string, file: string }[]}
 */
export function componentsIn({ layer, entries }) {
  return entries
    .filter(
      ({ name, directory }) =>
        !name.startsWith(".") &&
        !NOT_COMPONENTS.has(name) &&
        (directory ? layer === "patterns" : true) &&
        !NOT_COMPONENT_SUFFIX.test(name) &&
        (directory || /\.tsx?$/.test(name)),
    )
    .map(({ name, directory }) => ({
      layer,
      name: directory ? name : name.replace(/\.tsx?$/, ""),
      file: `src/components/${layer}/${name}${directory ? "/" : ""}`,
    }));
}

/**
 * The components no fixture imports, by `components/<layer>/<Name>` in any
 * import path (alias or relative).
 * @param {{ layer: string, name: string, file: string }[]} components
 * @param {string[]} fixtureSources
 */
export function findMissingFixtures(components, fixtureSources) {
  const imported = (layer, name) =>
    new RegExp(`components/${layer}/${name}(?![\\w-])`).test(
      fixtureSources.join("\n"),
    );
  return components.filter(({ layer, name }) => !imported(layer, name));
}

function listFixtures(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "node_modules" || entry.name === ".next"
        ? []
        : listFixtures(full);
    }
    return entry.name.endsWith(".fixture.tsx") ? [full] : [];
  });
}

function main() {
  const components = ["ui", "patterns"].flatMap((layer) =>
    componentsIn({
      layer,
      entries: readdirSync(path.join(webRoot, "src/components", layer), {
        withFileTypes: true,
      }).map((entry) => ({ name: entry.name, directory: entry.isDirectory() })),
    }),
  );
  const fixtureSources = ["src", "app"]
    .map((dir) => path.join(webRoot, dir))
    .filter((dir) => statSync(dir, { throwIfNoEntry: false })?.isDirectory())
    .flatMap(listFixtures)
    .map((file) => readFileSync(file, "utf8"));
  const missing = findMissingFixtures(components, fixtureSources);
  for (const { file } of missing) {
    console.error(`${file} has no fixture: add it to a fixture in src/cosmos`);
  }
  console.log(
    `${components.length - missing.length}/${components.length} components have a Cosmos fixture`,
  );
  process.exit(missing.length > 0 ? 1 : 0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}

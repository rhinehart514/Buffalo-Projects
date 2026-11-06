import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import snapshotFiles from "../apps/web/src/data/snapshotFiles.json" with { type: "json" };

export const DATA_FILES = Object.values(snapshotFiles).map(
  (file) => `apps/web/src/data/${file}`,
);

if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  process.stdout.write(`${DATA_FILES.join("\n")}\n`);
}

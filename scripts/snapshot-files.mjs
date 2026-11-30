// Prints the published snapshot files, one per line, for scripts/refresh-data.sh.
import snapshotFiles from "../apps/web/src/data/snapshotFiles.json" with { type: "json" };

const files = Object.values(snapshotFiles).map((file) => `apps/web/src/data/${file}`);
process.stdout.write(`${files.join("\n")}\n`);

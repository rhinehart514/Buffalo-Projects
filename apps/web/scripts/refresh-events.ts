import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { collectEventSource } from "../src/events/acquisition/collect";
import {
  collectedEventsArtifactSchema,
  eventCollectorConfigSchema,
} from "../src/events/acquisition/contracts";
import { refreshCollectedEvents } from "../src/events/acquisition/refresh";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(root, "src/data/event-collector-sources.json");
const artifactPath = path.join(root, "src/data/collected-events.json");
const args = process.argv.slice(2);
if (args.some((arg) => !["--write", "--validate"].includes(arg))) {
  throw new Error(
    "Usage: refresh-events.ts [--write|--validate]. Default is a dry run.",
  );
}
const sources = z
  .array(eventCollectorConfigSchema)
  .max(500)
  .parse(JSON.parse(await readFile(sourcePath, "utf8")));
const previous = collectedEventsArtifactSchema.parse(
  JSON.parse(await readFile(artifactPath, "utf8")),
);
if (args.includes("--validate")) {
  console.log(
    JSON.stringify({
      valid: true,
      sources: sources.length,
      observations: previous.observations.length,
    }),
  );
} else {
  const enabled = sources.filter((source) => source.enabled);
  if (enabled.length === 0) {
    console.log(
      JSON.stringify({
        changed: false,
        status: "not-configured",
        message:
          "No reviewed source is enabled; existing Events remain unchanged.",
      }),
    );
  } else {
    const now = new Date();
    const results = [];
    // Bounded concurrency of three; no visitor-supplied URL reaches this path.
    for (let index = 0; index < enabled.length; index += 3) {
      results.push(
        ...(await Promise.all(
          enabled
            .slice(index, index + 3)
            .map((source) => collectEventSource(source, now)),
        )),
      );
    }
    const next = refreshCollectedEvents(previous, results, now.toISOString());
    if (args.includes("--write")) {
      const temporary = `${artifactPath}.${process.pid}.tmp`;
      await writeFile(temporary, `${JSON.stringify(next, null, 2)}\n`, {
        flag: "wx",
      });
      await rename(temporary, artifactPath);
    }
    console.log(
      JSON.stringify(
        {
          wrote: args.includes("--write"),
          observations: next.observations.length,
          newChanges: next.changes.length - previous.changes.length,
          sourceRuns: next.sourceRuns,
        },
        null,
        2,
      ),
    );
    if (
      results.every(
        (result) => result.errors.length > 0 && result.events.length === 0,
      )
    ) {
      process.exitCode = 1;
    }
  }
}

#!/usr/bin/env tsx
/**
 * Moves the five published snapshots between src/data and the snapshot store.
 * See src/composition/publicReadsSnapshots.ts for the two sources (SNAPSHOT_SOURCE).
 *
 *   pnpm snapshots mode                 print "bundled" or "storage"
 *   pnpm snapshots prepare-build        before next build: pull the live
 *                                       version (storage) or check the files
 *                                       exist (bundled; copies src/data/seed)
 *   pnpm snapshots ensure               bundled check only; never the network
 *   pnpm snapshots pull [--base-dir=d]  write the live version into src/data
 *                                       (and an untouched copy into d)
 *   pnpm snapshots publish --run-id=id  validate src/data and publish it as
 *                                       the live version; the backfill too
 *   pnpm snapshots status               print the live pointer
 *   pnpm snapshots publish-optional --name=n --run-id=id
 *                                       publish one optional snapshot
 *                                       (publicRecords) under its own pointer
 *   pnpm snapshots pull-optional --name=n [--base-dir=d]
 *                                       write its live version into src/data;
 *                                       nothing when the store has none
 *
 * prepare-build in storage mode also pulls each optional snapshot the store
 * has; a failed optional pull keeps the bundled copy and warns.
 *
 * --store-dir=<path> uses a local directory as the store instead of Cloud
 * Storage, for dry runs. Exit codes: 0 done, 1 failed, 2 bad usage.
 */
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  directoryBackend,
  ensureBundledSnapshots,
  isOptionalSnapshotName,
  OPTIONAL_SNAPSHOT_FILES,
  publishOptionalSnapshot,
  publishSnapshots,
  pullOptionalSnapshot,
  pullSnapshots,
  type OptionalSnapshotName,
} from "../src/composition/publicReadsSnapshots";
import {
  readPointer,
  snapshotSource,
  type SnapshotBackend,
} from "@/data/snapshotPointer";
import { firebaseSnapshotBackend } from "../src/data/snapshotStoreFirebase";

const appRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(appRoot, "src", "data");
const seedDir = join(dataDir, "seed");

function option(args: string[], name: string): string | undefined {
  return args
    .find((argument) => argument.startsWith(`--${name}=`))
    ?.slice(name.length + 3);
}

async function backendFor(args: string[]): Promise<SnapshotBackend> {
  const storeDir = option(args, "store-dir");
  if (storeDir) {
    return directoryBackend(resolve(storeDir));
  }
  const source = snapshotSource();
  if (source.kind !== "storage") {
    throw new Error(
      "This command needs SNAPSHOT_SOURCE=storage (or --store-dir=<path>)",
    );
  }
  return firebaseSnapshotBackend(source);
}

function optionalName(args: string[]): OptionalSnapshotName {
  const name = option(args, "name") ?? "";
  if (!isOptionalSnapshotName(name)) {
    throw new Error(
      `--name must be one of ${Object.keys(OPTIONAL_SNAPSHOT_FILES).join(", ")}`,
    );
  }
  return name;
}

/** Optional snapshots never fail a build: the bundled copy stays. */
async function pullOptionalForBuild(backend: SnapshotBackend): Promise<void> {
  for (const name of Object.keys(
    OPTIONAL_SNAPSHOT_FILES,
  ) as OptionalSnapshotName[]) {
    try {
      const pointer = await pullOptionalSnapshot({ backend, dataDir, name });
      if (pointer) {
        console.log(`Snapshots: optional ${name} version ${pointer.version}`);
      }
    } catch (error) {
      console.warn(
        `Snapshots: optional ${name} not pulled, keeping the bundled copy: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}

async function main(): Promise<number> {
  const [command, ...args] = process.argv.slice(2);
  switch (command) {
    case "mode": {
      console.log(snapshotSource().kind);
      return 0;
    }
    case "ensure": {
      const copied = ensureBundledSnapshots({ dataDir, seedDir });
      if (copied.length > 0) {
        console.log(`Copied seed snapshots: ${copied.join(", ")}`);
      }
      return 0;
    }
    case "prepare-build": {
      if (snapshotSource().kind === "bundled" && !option(args, "store-dir")) {
        const copied = ensureBundledSnapshots({ dataDir, seedDir });
        console.log(
          copied.length > 0
            ? `Snapshots: bundled, copied seed ${copied.join(", ")}`
            : "Snapshots: bundled files from the checkout",
        );
        return 0;
      }
      const backend = await backendFor(args);
      const pointer = await pullSnapshots({ backend, dataDir });
      console.log(
        `Snapshots: storage version ${pointer.version} (jobs ${pointer.jobsGeneratedAt}, events ${pointer.eventsGeneratedAt})`,
      );
      await pullOptionalForBuild(backend);
      return 0;
    }
    case "pull": {
      const baseDir = option(args, "base-dir");
      const pointer = await pullSnapshots({
        backend: await backendFor(args),
        dataDir,
        baseDir: baseDir === undefined ? undefined : resolve(baseDir),
      });
      console.log(`Pulled snapshot version ${pointer.version}`);
      return 0;
    }
    case "publish": {
      const runId = option(args, "run-id");
      if (!runId) {
        console.error("publish needs --run-id=<id>");
        return 2;
      }
      const result = await publishSnapshots({
        backend: await backendFor(args),
        dataDir,
        runId,
      });
      console.log(
        result.changed
          ? `Published snapshot version ${result.pointer.version}${result.pruned.length > 0 ? `; pruned ${result.pruned.length} old versions` : ""}`
          : `Unchanged; the live version stays ${result.pointer.version}`,
      );
      return 0;
    }
    case "publish-optional": {
      const runId = option(args, "run-id");
      if (!runId) {
        console.error("publish-optional needs --run-id=<id>");
        return 2;
      }
      const name = optionalName(args);
      const result = await publishOptionalSnapshot({
        backend: await backendFor(args),
        dataDir,
        name,
        runId,
      });
      console.log(
        result.changed
          ? `Published optional ${name} version ${result.pointer.version}`
          : `Unchanged; optional ${name} stays ${result.pointer.version}`,
      );
      return 0;
    }
    case "pull-optional": {
      const name = optionalName(args);
      const baseDir = option(args, "base-dir");
      const pointer = await pullOptionalSnapshot({
        backend: await backendFor(args),
        dataDir,
        name,
        baseDir: baseDir === undefined ? undefined : resolve(baseDir),
      });
      console.log(
        pointer
          ? `Pulled optional ${name} version ${pointer.version}`
          : `No optional ${name} in the store; keeping ${OPTIONAL_SNAPSHOT_FILES[name].file} as it is`,
      );
      return 0;
    }
    case "status": {
      const pointer = await readPointer(await backendFor(args));
      console.log(
        pointer ? JSON.stringify(pointer, null, 2) : "No live version yet",
      );
      return 0;
    }
    default: {
      console.error(
        "Usage: snapshots mode|prepare-build|ensure|pull|publish|publish-optional|pull-optional|status",
      );
      return 2;
    }
  }
}

main().then(
  (code) => process.exit(code),
  (error: Error) => {
    console.error(error.message);
    process.exit(1);
  },
);

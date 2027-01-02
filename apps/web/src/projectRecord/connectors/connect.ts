import "server-only";

// Connecting a source Buffalo Projects reads with a key, and reading it. A
// person, or their agent with the sources scope, brings a read-only key, or a
// person signs in at the service and it gives us one; the key is checked,
// sealed and stored, and from then on the source's own reader writes what the
// source says. Nothing a caller reports is written here.

import {
  SOURCE_CONNECTORS as CONNECTOR_FACTS,
  keyConnectorSchema,
  sourceConnectorSchema,
  type RecordSource,
  type SignInConnector,
  type SourceConnectInput,
  type SourceConnector,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { findProject } from "../collectionsStore";
import {
  OUTSIDE_KINDS,
  RecordRuleBroken,
  sourceKey,
  unread,
  type ActorGrant,
} from "../core";
import { writeEvents } from "../read/write";
import { sourceIsHeld } from "../sourceHolderStore";
import { readProjectFacts } from "../sourceReadStore";
import {
  noteRead,
  openSourceKey,
  readConnections,
  replaceSourceKey,
  saveSourceSecret,
  listKeyedSources,
  type SourceConnection,
} from "../sourceSecretStore";
import {
  attachSource,
  correctEvents,
  personGrant,
  projectsOf,
  readProjectSources,
  sourceAdapterGrant,
} from "../store";

import { canSeal, lastFour, seal, SealUnavailable } from "./seal";
import {
  KeyRefused,
  SourceReadFailed,
  type ConnectorDeps,
  type ReadState,
} from "./types";

import { KEY_CONNECTORS, readerOf } from "./index";

import { PROJECTS_PATH } from "@/lib/pagePaths";
import { logger } from "@/utils/logger";

export const WAITING_REASON =
  "Buffalo Projects can't open stored keys right now, so this source isn't read. Nothing you need to do.";

/**
 * Check a key, attach the one thing it names to the project, seal the key
 * and read it once. Connecting the same thing again replaces the key.
 */
export async function connectKeySource(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  input: SourceConnectInput,
  now: Date,
  deps: ConnectorDeps = {},
): Promise<{ source: RecordSource; connection: SourceConnection }> {
  assertCanStore();
  const def = KEY_CONNECTORS[input.connector];
  let identity: { ref: string; label: string };
  try {
    identity = await def.identify(input.key, input.site ?? null, deps);
  } catch (error) {
    if (error instanceof KeyRefused) {
      throw new RecordRuleBroken("invalid", error.message);
    }
    throw error;
  }
  const source = await attachAndKeep(
    db,
    grant,
    projectId,
    {
      connector: input.connector,
      ...identity,
      key: input.key,
      last4: lastFour(input.key),
      site: def.needsSite
        ? identity.ref.split("/").slice(1).join("/") || null
        : null,
    },
    now,
  );
  const connection = await readKeySource(db, source.id, now, deps);
  return { source, connection: connection! };
}

export function assertCanStore(): void {
  if (!canSeal()) {
    throw new RecordRuleBroken(
      "conflict",
      "Buffalo Projects can't store keys safely yet, so this source can't be connected. Nothing was stored.",
    );
  }
}

/** Attach what a key names, then seal the key and keep it. */
async function attachAndKeep(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  held: {
    connector: SourceConnector;
    ref: string;
    label: string;
    key: string;
    last4: string;
    site: string | null;
  },
  now: Date,
): Promise<RecordSource> {
  const source = await attachSource(
    db,
    grant,
    projectId,
    {
      kind: CONNECTOR_FACTS[held.connector].kind,
      ref: held.ref,
      label: held.label,
      countsPublicly: false,
    },
    now,
  );
  let sealed;
  try {
    sealed = seal(held.key, projectId, source.id);
  } catch (error) {
    if (error instanceof SealUnavailable) {
      throw new RecordRuleBroken("conflict", error.message);
    }
    throw error;
  }
  await saveSourceSecret(
    db,
    grant,
    source,
    {
      connector: held.connector,
      site: held.site,
      sealed,
      last4: held.last4,
    },
    now,
  );
  return source;
}

/** Ending something at the service, when nothing more depends on it. */
async function endQuietly(
  connector: SourceConnector,
  key: string,
  whole: boolean,
  deps: ConnectorDeps,
): Promise<void> {
  try {
    await readerOf(connector).end?.(key, whole, deps);
  } catch (error) {
    logger.error(
      "[sources] not ended at the service",
      connector,
      error instanceof Error ? error.name : "UnknownError",
    );
  }
}

/**
 * Keep what a service gave us when a person signed in there and said yes,
 * and read it once. If it can't be kept, it is ended at the service, so a
 * yes we don't use never stands; an account another project reads keeps its
 * own.
 */
export async function connectSignedIn(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  given: {
    connector: SignInConnector;
    key: string;
    ref: string;
    label: string;
  },
  now: Date,
  deps: ConnectorDeps = {},
): Promise<{ source: RecordSource; connection: SourceConnection }> {
  const kind = CONNECTOR_FACTS[given.connector].kind;
  let source: RecordSource;
  let before: Awaited<ReturnType<typeof openSourceKey>> = null;
  try {
    assertCanStore();
    const already = (
      await readProjectSources(db, grant, projectId)
    ).sources.find((s) => s.key === sourceKey(kind, given.ref));
    before = already ? await openSourceKey(db, already.id) : null;
    source = await attachAndKeep(
      db,
      grant,
      projectId,
      { ...given, last4: "", site: null },
      now,
    );
  } catch (error) {
    const held = await sourceIsHeld(db, kind, given.ref).catch(() => true);
    await endQuietly(given.connector, given.key, !held, deps);
    throw error;
  }
  if (before) {
    await endQuietly(given.connector, before.key, false, deps);
  }
  const connection = await readKeySource(db, source.id, now, deps);
  return { source, connection: connection! };
}

/**
 * The key to read with: the stored one, or a new one when a sign-in is due
 * to be renewed. A renewed key is stored before it is used, because the one
 * it replaces no longer works.
 */
async function currentKey(
  db: Firestore,
  opened: NonNullable<Awaited<ReturnType<typeof openSourceKey>>>,
  now: Date,
  deps: ConnectorDeps,
): Promise<string | null> {
  const { key, sealed, connection } = opened;
  const { connector, sourceId } = connection;
  let next: string | null | undefined;
  try {
    next = await readerOf(connector).renew?.(key, now, deps);
  } catch (error) {
    // Another read may have renewed it first: then its key is the good one.
    const latest = await openSourceKey(db, sourceId);
    if (latest && latest.sealed.data !== sealed.data) {
      return latest.key;
    }
    throw error;
  }
  if (!next) {
    return key;
  }
  const kept = await replaceSourceKey(db, connection, sealed, next);
  if (kept === "kept") {
    return next;
  }
  // Removed or connected again meanwhile: this one is nobody's now.
  await endQuietly(connector, next, kept === "gone", deps);
  return (await openSourceKey(db, sourceId))?.key ?? null;
}

/**
 * Read one keyed source now and write what it says as the source itself.
 * Returns the connection as it stands after, or null if it is gone.
 */
export async function readKeySource(
  db: Firestore,
  sourceId: string,
  now: Date,
  deps: ConnectorDeps = {},
): Promise<SourceConnection | null> {
  let opened: Awaited<ReturnType<typeof openSourceKey>>;
  try {
    opened = await openSourceKey(db, sourceId);
  } catch (error) {
    if (error instanceof SealUnavailable) {
      await noteRead(
        db,
        sourceId,
        { state: "waiting", reason: WAITING_REASON },
        now,
      );
      return null;
    }
    throw error;
  }
  if (!opened) {
    return null;
  }
  const { connection, cursor, holderId } = opened;
  const project = await findProject(db, connection.projectId);
  if (!project || project.status !== "active") {
    return connection;
  }
  // Read as someone on the project: the person who brought the key, else an owner.
  const principal = project.members[holderId]
    ? holderId
    : project.memberIds.find((uid) => project.members[uid] === "owner");
  if (!principal) {
    return connection;
  }
  const def = readerOf(connection.connector);
  try {
    const key = await currentKey(db, opened, now, deps);
    if (key === null) {
      return null;
    }
    const read = await def.read(key, connection.site, cursor, now, deps);
    const reader = sourceAdapterGrant(
      principal,
      project.id,
      sourceId,
      connection.connector,
    );
    const inputs = read.inputs.map((input) => ({ ...input, sourceId }));
    if (read.covers) {
      await correctEvents(db, reader, project.id, read.covers, inputs, now);
    }
    await writeEvents(db, reader, project.id, inputs, now);
    await noteRead(
      db,
      sourceId,
      { state: "reading", cursor: read.cursor },
      now,
    );
    return {
      ...connection,
      state: "reading",
      reason: null,
      lastReadAt: now.toISOString(),
    };
  } catch (error) {
    if (error instanceof SourceReadFailed) {
      await noteRead(
        db,
        sourceId,
        { state: error.state, reason: error.reason },
        now,
      );
      return { ...connection, state: error.state, reason: error.reason };
    }
    throw error;
  }
}

/** The nightly read of every keyed source; one failing never stops the rest. */
export async function refreshKeySources(
  db: Firestore,
  now: Date,
  deps: ConnectorDeps & {
    readonly clock?: () => number;
    readonly budgetMs?: number;
  } = {},
): Promise<{ sources: number }> {
  const clock = deps.clock ?? (() => Date.now());
  const started = clock();
  let sources = 0;
  // Least recently read first, so a short night never starves the same ones.
  const due = (await listKeyedSources(db)).sort((a, b) =>
    (a.lastReadAt ?? "").localeCompare(b.lastReadAt ?? ""),
  );
  for (const connection of due) {
    if (clock() - started > (deps.budgetMs ?? 60_000)) {
      break;
    }
    try {
      await readKeySource(db, connection.sourceId, now, deps);
      sources += 1;
    } catch (error) {
      console.error(
        "[record-read] keyed source not read",
        connection.sourceId,
        error instanceof Error ? error.name : "UnknownError",
      );
    }
  }
  return { sources };
}

/** Where a person finishes connecting a source themselves: the consent link. */
export function connectLink(
  origin: string,
  projectId: string,
  connector: string,
): string {
  const url = new URL(`${PROJECTS_PATH}?view=sources`, origin);
  url.searchParams.set("connect", connector);
  url.searchParams.set("project", projectId);
  return url.toString();
}

/** A project's keyed sources as anyone who may read it sees them: never a key. */
export async function projectConnections(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<{ sources: RecordSource[]; connections: SourceConnection[] }> {
  const { sources } = await readProjectSources(db, grant, projectId);
  return { sources, connections: await readConnections(db, [projectId]) };
}

/** One source as Sources shows it: what it fills and how its reading goes. Never a key. */
export interface SourceRow {
  readonly sourceId: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly kind: RecordSource["kind"];
  readonly label: string;
  readonly url: string | null;
  readonly connector: SourceConnector | null;
  readonly fills: readonly string[];
  /** not-connected: a keyed source whose key is gone; idle: nothing reads it. */
  readonly state: ReadState | "not-connected" | "idle";
  readonly reason: string | null;
  readonly lastReadAt: string | null;
  readonly last4: string | null;
  /** Owners connect, replace and remove; everyone else on the project sees. */
  readonly canChange: boolean;
}

const READ_FILLS: Partial<Record<RecordSource["kind"], readonly string[]>> = {
  repo: ["Days worked", "Made", "Work sessions"],
  site: ["Went live"],
};

function connectorOf(source: RecordSource): SourceConnector | null {
  return (
    sourceConnectorSchema.options.find((connector) =>
      source.key.startsWith(`${CONNECTOR_FACTS[connector].kind}:${connector}/`),
    ) ?? null
  );
}

/** Every source a person has brought across the projects they're on. */
export async function readSourcesOf(
  db: Firestore,
  uid: string,
): Promise<{
  projects: { id: string; name: string; owner: boolean }[];
  sources: SourceRow[];
}> {
  const projects = (await projectsOf(db, uid)).filter(
    (p) => p.status !== "archived",
  );
  const grant = personGrant(uid);
  const connections = new Map(
    (
      await readConnections(
        db,
        projects.map((p) => p.id),
      )
    ).map((c) => [c.sourceId, c]),
  );
  const rows = await Promise.all(
    projects.map(async (project) => {
      const owner = project.members[uid] === "owner";
      const [{ sources }, facts] = await Promise.all([
        readProjectSources(db, grant, project.id),
        readProjectFacts(db, project.id),
      ]);
      const readAt = new Map(facts.map((f) => [f.sourceId, f.readAt]));
      return sources.map((source): SourceRow => {
        const connector = connectorOf(source);
        const connection = connections.get(source.id);
        const base = {
          sourceId: source.id,
          projectId: project.id,
          projectName: project.name,
          kind: source.kind,
          label: source.label,
          url: source.url,
          connector,
          canChange: owner,
        };
        if (connector) {
          return {
            ...base,
            fills: readerOf(connector).fills,
            state: connection?.state ?? "not-connected",
            reason: connection
              ? connection.reason
              : keyConnectorSchema.safeParse(connector).success
                ? "Its key was removed. Connect it again to keep reading."
                : "The sign-in behind it was removed. Connect it again to keep reading.",
            lastReadAt: connection?.lastReadAt ?? null,
            last4: connection?.last4 ?? null,
          };
        }
        const fills = READ_FILLS[source.kind] ?? [];
        const githubRepo = source.key.startsWith("repo:github.com/");
        const reads =
          source.kind === "site" ||
          githubRepo ||
          (OUTSIDE_KINDS.includes(source.kind) && !unread(source));
        return {
          ...base,
          fills: reads ? fills : [],
          state: reads ? "reading" : "idle",
          reason: reads ? null : "Attached. Nothing reads this kind yet.",
          lastReadAt: readAt.get(source.id) ?? null,
          last4: null,
        };
      });
    }),
  );
  return {
    projects: projects.map((p) => ({
      id: p.id,
      name: p.name,
      owner: p.members[uid] === "owner",
    })),
    sources: rows.flat(),
  };
}

import type { RecordEvent, RecordSource } from "@buffalo/schema";
import { z } from "zod";

import { foldFacts, sourceStandsBehind, unread, type Stage } from "./core";

/*
 * What a person's own list of projects shows of one, worked out from its
 * sources and events. None of it moves with the clock, so it is kept with the
 * project's state (foldStore.ts). A project's page (publicRead.ts) reads the
 * same rules, so a project never says one thing in the list and another open.
 */

/** Any source-written event's data may carry the picture the source showed. */
const pictureDataSchema = z.looseObject({ picture: z.string().max(2048) });

export function https(value: string | undefined): string | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** The newest thing one of these sources wrote itself, and the newest picture one showed. */
export function shownBySources(
  sources: readonly RecordSource[],
  events: readonly RecordEvent[],
): { readonly lastSourcedAt: string | null; readonly picture: string | null } {
  const byId = new Map(sources.map((s) => [s.id, s]));
  // A picture is what a source showed about itself (og:image, a README image):
  // only an event the source's own adapter wrote carries one.
  const sourced = events.filter(
    (e) => sourceStandsBehind(e, byId.get(e.sourceId ?? "") ?? null) !== null,
  );
  let picture: string | null = null;
  for (const event of [...sourced].sort((a, b) =>
    b.recordedAt.localeCompare(a.recordedAt),
  )) {
    picture = https(pictureDataSchema.safeParse(event.data).data?.picture);
    if (picture) {
      break;
    }
  }
  return {
    lastSourcedAt:
      sourced
        .map((e) => e.at)
        .sort()
        .at(-1) ?? null,
    picture,
  };
}

/** One still waiting on proof is read for its own people like any other, so its stage counts for them. */
export function withoutProof(sources: readonly RecordSource[]): RecordSource[] {
  return sources.map(({ proof: _waiting, ...shown }) => shown);
}

/** Its last word from an agent key: what it says it did, and when. */
export interface AgentHere {
  readonly keyId: string;
  readonly did: string;
  readonly at: string;
}

/** For the project's own people only: private sources and their work count here. */
export interface ListCard {
  readonly stage: Stage;
  readonly lastSourcedAt: string | null;
  /** From an event; without one, what a source's own page showed stands in. */
  readonly picture: string | null;
  readonly sources: readonly Pick<
    RecordSource,
    "id" | "projectId" | "kind" | "key" | "label" | "url" | "proof"
  >[];
  readonly here: readonly AgentHere[];
}

/** How far back an agent's last word is looked for. */
const AGENT_EVENTS = 40;

export function listCardOf(input: {
  readonly sources: readonly RecordSource[];
  /** Newest first. */
  readonly recent: readonly RecordEvent[];
  /** Every event the project's state reads, `recent` among them. */
  readonly events: readonly RecordEvent[];
}): ListCard {
  const read = input.sources.filter((s) => !unread(s));
  const here = new Map<string, AgentHere>();
  for (const { actor, title, recordedAt } of input.recent.slice(
    0,
    AGENT_EVENTS,
  )) {
    if (actor.kind === "agent" && !here.has(actor.keyId)) {
      const { keyId } = actor;
      here.set(keyId, { keyId, did: title, at: recordedAt });
    }
  }
  return {
    stage: foldFacts({ sources: withoutProof(read), events: input.events })
      .publicStage,
    ...shownBySources(read, input.events),
    sources: input.sources.map(
      ({ id, projectId, kind, key, label, url, proof }) => ({
        id,
        projectId,
        kind,
        key,
        label,
        url,
        proof,
      }),
    ),
    here: [...here.values()],
  };
}

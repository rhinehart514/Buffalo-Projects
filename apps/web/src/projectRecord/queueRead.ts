import type { Firestore } from "firebase-admin/firestore";

import { RecordRuleBroken, type ActorGrant } from "./core";
import { readWaiting } from "./handoffStore";
import { readPeople } from "./people";
import { queueOf, type QueueItem } from "./queue";
import { readProjectReadings, type ProjectReadings } from "./readings";
import { personGrant, projectsOf } from "./store";

import { getBuilder } from "@/builders/service";
import { PROJECTS_PATH } from "@/lib/pagePaths";

/*
 * Needs you, read on the server (12/18, Jacob: "more of environement for
 * agents ... stuff that mcp and agent is able to handle"): the list the
 * Projects screen draws as cards, from the same rule (`queueOf`) and the same
 * reads, so a person and their agent are told the same thing in the same
 * order. Nothing is stored.
 *
 * It is always the person's list. Asked with an agent's key, it is that
 * person's list on the projects the key reaches, and the key must read.
 */

export interface QueueRead {
  /** In the order the screen shows them; "you" is the person, never the agent. */
  readonly items: readonly QueueItem[];
}

export async function readQueue(
  db: Firestore,
  grant: ActorGrant,
  now: Date,
): Promise<QueueRead> {
  const actor = grant.actor;
  if (actor.kind !== "person" && actor.kind !== "agent") {
    return { items: [] };
  }
  if (grant.scopes !== "person" && !grant.scopes.includes("read")) {
    throw new RecordRuleBroken("forbidden", "This key cannot read");
  }
  const uid = grant.principalId;
  const projects = (await projectsOf(db, uid)).filter(
    (project) =>
      project.status === "active" &&
      (grant.projectIds === null || grant.projectIds.includes(project.id)),
  );
  const reach = new Set(projects.map((project) => project.id));
  const ownerOf = (members: Readonly<Record<string, string>>) =>
    Object.entries(members).find(([, role]) => role === "owner")?.[0] ?? uid;
  const owners = [...new Set(projects.map((p) => ownerOf(p.members)))];
  const [read, waiting, people, handles] = await Promise.all([
    Promise.all(
      projects.map(async (project) => {
        try {
          const entry: [string, ProjectReadings] = [
            project.id,
            await readProjectReadings(db, grant, project.id, now, {
              privateSources: true,
            }),
          ];
          return entry;
        } catch (error) {
          if (error instanceof RecordRuleBroken) {
            return null;
          }
          throw error;
        }
      }),
    ),
    // The person's own handoffs; a key sees those on projects it reaches.
    readWaiting(db, personGrant(uid), { now }),
    readPeople(owners),
    Promise.all(
      owners.map(async (owner) => {
        const builder = await getBuilder(owner).catch(() => null);
        const entry: [string, string | null] = [owner, builder?.handle ?? null];
        return entry;
      }),
    ),
  ]);
  const handleOf = new Map(handles);
  const within = <T extends { readonly projectId: string }>(
    list: readonly T[],
  ) => list.filter((handoff) => reach.has(handoff.projectId));
  return {
    items: queueOf({
      projects: projects.map((project) => {
        const owner = ownerOf(project.members);
        const handle = handleOf.get(owner);
        return {
          id: project.id,
          name: project.name,
          href: handle ? `/b/${handle}/${project.id}` : PROJECTS_PATH,
          owner: owner === uid ? null : (people[owner]?.name ?? "its owner"),
        };
      }),
      readings: Object.fromEntries(read.filter((entry) => entry !== null)),
      waiting: {
        waiting: within(waiting.waiting),
        asked: within(waiting.asked),
        people: waiting.people,
      },
      viewerUid: uid,
      now,
    }),
  };
}

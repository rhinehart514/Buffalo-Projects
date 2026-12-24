import type { HandoffPartyView, HandoffState } from "@buffalo/schema";

import type { People } from "./contracts";
import { ESCALATE_DAYS } from "./queue";

import { DAY_MS } from "@/time/duration";

// The board by person (12/16): one lane per person or agent holding a move
// on the projects in view, read from open handoffs the viewer can already
// read on each project. Workload is counted in moves, never hours. Pure.

/** The parts of an open handoff a lane reads. */
export interface LaneHandoff {
  readonly id: string;
  readonly projectId: string;
  readonly projectName: string;
  readonly ask: string;
  readonly state: HandoffState;
  readonly from: HandoffPartyView;
  readonly to: HandoffPartyView;
  readonly updatedAt: string;
}

export interface LaneItem {
  readonly id: string;
  readonly projectName: string;
  readonly ask: string;
  /** Whole days since it last moved into this court. */
  readonly ageDays: number;
}

export type LaneWho =
  | { readonly kind: "you" }
  | { readonly kind: "person"; readonly uid: string }
  | {
      readonly kind: "agent";
      readonly keyId: string;
      readonly label: string;
      /** The person who holds the agent's key. */
      readonly holderId: string;
    }
  /** Someone outside the project: a Buffalo handle, or a name the asker gave a link. */
  | {
      readonly kind: "outside";
      readonly name: string;
      readonly handle: string | null;
    };

export interface Lane {
  readonly key: string;
  readonly who: LaneWho;
  /** Their moves, oldest first. */
  readonly holding: readonly LaneItem[];
  /** Of those, how many you asked for. */
  readonly fromYou: number;
  /** Moves you hold that they asked for. */
  readonly forThem: number;
  /** Projects in view they hold a move on. */
  readonly projects: readonly string[];
  /** The oldest move has waited past the escalation timeout. */
  readonly late: boolean;
}

/** Who holds the move: an answer waits on the asker, the rest on whoever has it. */
export function holderOf(
  handoff: Pick<LaneHandoff, "state" | "from" | "to">,
): HandoffPartyView {
  return handoff.state === "input-required" ? handoff.from : handoff.to;
}

function keyOf(party: HandoffPartyView): string {
  if (party.kind === "outside") {
    return party.handle ? `o:@${party.handle}` : `o:${party.name}`;
  }
  return party.kind === "person" ? `p:${party.id}` : `a:${party.keyId}`;
}

function personOf(party: HandoffPartyView): string | null {
  if (party.kind === "outside") {
    return null;
  }
  return party.kind === "person" ? party.id : party.holderId;
}

/**
 * Lanes for the open handoffs given, you first, then whoever holds the most
 * and the oldest. `within` keeps only the people (and the agents of the
 * people) it names: a team's members.
 */
export function lanesOf(
  open: readonly LaneHandoff[],
  viewerUid: string,
  now: Date,
  within: ReadonlySet<string> | null = null,
): Lane[] {
  const lanes = new Map<
    string,
    {
      who: LaneWho;
      holding: LaneItem[];
      fromYou: number;
      forThem: number;
      projects: Set<string>;
    }
  >();
  const laneFor = (party: HandoffPartyView) => {
    const key = keyOf(party);
    let lane = lanes.get(key);
    if (!lane) {
      const who: LaneWho =
        party.kind === "outside"
          ? { kind: "outside", name: party.name, handle: party.handle }
          : party.kind === "agent"
            ? {
                kind: "agent",
                keyId: party.keyId,
                label: party.label,
                holderId: party.holderId,
              }
            : party.id === viewerUid
              ? { kind: "you" }
              : { kind: "person", uid: party.id };
      lane = { who, holding: [], fromYou: 0, forThem: 0, projects: new Set() };
      lanes.set(key, lane);
    }
    return lane;
  };
  const inView = (party: HandoffPartyView) =>
    within === null || within.has(personOf(party) ?? "");
  for (const handoff of open) {
    const holder = holderOf(handoff);
    if (!inView(holder)) {
      continue;
    }
    const asker = holder === handoff.from ? handoff.to : handoff.from;
    const lane = laneFor(holder);
    lane.holding.push({
      id: handoff.id,
      projectName: handoff.projectName,
      ask: handoff.ask,
      ageDays: Math.max(
        0,
        Math.floor((now.getTime() - Date.parse(handoff.updatedAt)) / DAY_MS),
      ),
    });
    lane.projects.add(handoff.projectName);
    if (asker.kind === "person" && asker.id === viewerUid) {
      lane.fromYou += 1;
    }
    if (
      holder.kind === "person" &&
      holder.id === viewerUid &&
      asker.kind === "person" &&
      inView(asker)
    ) {
      laneFor(asker).forThem += 1;
    }
  }
  return [...lanes.entries()]
    .map(([key, lane]) => {
      const holding = lane.holding.sort((a, b) => b.ageDays - a.ageDays);
      return {
        key,
        who: lane.who,
        holding,
        fromYou: lane.fromYou,
        forThem: lane.forThem,
        projects: [...lane.projects].sort(),
        late: (holding[0]?.ageDays ?? 0) >= ESCALATE_DAYS,
      };
    })
    .sort(
      (a, b) =>
        Number(b.who.kind === "you") - Number(a.who.kind === "you") ||
        b.holding.length - a.holding.length ||
        (b.holding[0]?.ageDays ?? 0) - (a.holding[0]?.ageDays ?? 0) ||
        a.key.localeCompare(b.key),
    );
}

/** A lane's name: "You", the person's name, or "Claude · Sam's agent". */
export function laneName(
  who: LaneWho,
  people: People,
  viewerUid: string,
): string {
  if (who.kind === "you") {
    return "You";
  }
  if (who.kind === "person") {
    return people[who.uid]?.name ?? "A teammate";
  }
  if (who.kind === "outside") {
    return who.handle
      ? `@${who.handle} · outside the project`
      : `${who.name} · by private link`;
  }
  if (who.holderId === viewerUid) {
    return `${who.label} · your agent`;
  }
  const holder = people[who.holderId]?.name;
  return `${who.label} · ${holder ? `${holder}’s agent` : "an agent"}`;
}

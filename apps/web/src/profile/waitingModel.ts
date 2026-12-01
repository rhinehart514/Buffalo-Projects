// What waits on the owner, across every project they own: replies owed,
// credits to confirm and asks to approve. One read, so the board's count and
// its rows can never disagree. Pure and client-safe.

import type { Waiting } from "./readContract";

import type { ProjectAsk } from "@/projectAsks/contracts";
import { askIsRunning } from "@/projectAsks/lifecycle";
import {
  engagementPartyRoleLabels,
  engagementRoleLabels,
  type EngagementView,
} from "@/projectEngagements/contracts";

export type { Waiting };

/** A response as the store keeps it, reduced to what the board reads. */
export interface IncomingResponse {
  readonly id: string;
  readonly projectId: string;
  readonly responderName: string;
  readonly subject: string;
  readonly updatedAt: string;
  /** "sent" until the owner replies or declines. */
  readonly status: "sent" | "replied" | "closed" | "withdrawn";
}

/**
 * Everything waiting on the owner, newest first. A response is owed a reply
 * until they answer or decline it. A credit waits on them when the other side
 * proposed it, on their Project or naming them on someone else's. A draft ask
 * waits for their approval while it can still run.
 */
export function needsYouFrom(input: {
  readonly responses: readonly IncomingResponse[];
  readonly asks: readonly ProjectAsk[];
  readonly engagements: readonly EngagementView[];
  readonly now: Date;
}): Waiting[] {
  const replies = input.responses
    .filter((response) => response.status === "sent")
    .map(
      (response): Waiting => ({
        kind: "reply",
        id: response.id,
        projectId: response.projectId,
        who: response.responderName,
        what: response.subject,
        at: response.updatedAt,
      }),
    );
  const asks = input.asks
    .filter(
      (ask) => ask.publication === "draft" && askIsRunning(ask, input.now),
    )
    .map(
      (ask): Waiting => ({
        kind: "ask",
        id: ask.id,
        projectId: ask.project.projectId,
        what: ask.title,
        at: ask.updatedAt,
      }),
    );
  const credits = input.engagements
    .filter(
      (view) => view.state === "proposed" && view.proposal.side !== view.viewer,
    )
    .map(
      (view): Waiting => ({
        kind: "credit",
        id: view.id,
        projectId: view.projectId,
        view,
        at: view.updatedAt,
      }),
    );
  return [...replies, ...credits, ...asks].sort((a, b) =>
    b.at.localeCompare(a.at),
  );
}

/** The first word of a name: "Reply to Dan", never a whole formal name. */
function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** What doing it is called, in the words the row shows. */
export function waitingAction(item: Waiting): string {
  switch (item.kind) {
    case "reply":
      return `Reply to ${firstName(item.who)}`;
    case "ask":
      return "Approve your ask";
    case "credit":
      return item.view.viewer === "party"
        ? `Confirm your credit on ${item.view.projectTitle}`
        : `Confirm ${item.view.partyKind === "builder" ? firstName(item.view.counterpart.name) : item.view.counterpart.name}`;
  }
}

/** What it is about, in a few words under the action. */
export function waitingAbout(item: Waiting): string {
  switch (item.kind) {
    case "reply":
    case "ask":
      return item.what;
    case "credit":
      return item.view.viewer === "party"
        ? `${engagementPartyRoleLabels[item.view.role]} · ${item.view.counterpart.name}’s project`
        : `${engagementRoleLabels[item.view.role]} ${item.view.counterpart.name}`;
  }
}

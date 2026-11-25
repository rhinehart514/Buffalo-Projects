import {
  MAX_ENGAGEMENT_UPDATES,
  engagementSchema,
  type EngagementBrief,
  type EngagementCommand,
  type EngagementRole,
  type EngagementSide,
  type EngagementState,
  type PartyKind,
  type ProjectEngagement,
} from "./contracts";

export class EngagementRuleBroken extends Error {}

export interface EngagementActor {
  readonly side: EngagementSide;
  readonly actorId: string;
  readonly now: Date;
}

/** Facts the adapter resolved and authorized before a proposal. */
export interface ProposalFacts {
  readonly id: string;
  readonly partyKind: PartyKind;
  readonly partyId: string;
  readonly ownerId: string;
  readonly projectId: string;
  readonly role: EngagementRole;
  readonly brief: EngagementBrief | null;
}

export type EngagementAction =
  | "confirm"
  | "decline"
  | "withdraw"
  | "update"
  | "deliver"
  | "accept"
  | "request_changes"
  | "end"
  | "credit";

const REOPENABLE: ReadonlySet<EngagementState> = new Set([
  "declined",
  "withdrawn",
  "ended",
]);

/** Which actions a side may take now. The service enforces the same rules. */
export function allowedEngagementActions(
  engagement: ProjectEngagement,
  side: EngagementSide,
): EngagementAction[] {
  const proposer = engagement.proposal.side === side;
  const actions: EngagementAction[] = ["credit"];
  switch (engagement.state) {
    case "proposed":
      actions.push(
        ...(proposer
          ? (["withdraw"] as const)
          : (["confirm", "decline"] as const)),
      );
      break;
    case "active":
      actions.push("update", "end");
      if (engagement.role === "requester" && side === "project") {
        actions.push("deliver");
      }
      break;
    case "delivered":
      actions.push("update");
      if (side === "party") {
        actions.push("accept", "request_changes");
      } else {
        // A delivery the requester never answers must not hold the record open.
        actions.push("end");
      }
      break;
    default:
      break;
  }
  return actions;
}

function stamp(actor: EngagementActor) {
  return actor.now.toISOString();
}

export function proposeEngagement(
  current: ProjectEngagement | null,
  facts: ProposalFacts,
  command: { message: string; showCredit: boolean },
  actor: EngagementActor,
): ProjectEngagement {
  if (current && !REOPENABLE.has(current.state)) {
    throw new EngagementRuleBroken(
      current.state === "accepted"
        ? "This work was already accepted."
        : "This engagement is already open.",
    );
  }
  if (facts.role === "requester" && actor.side === "project" && !facts.brief) {
    throw new EngagementRuleBroken(
      "Answer a brief they published to record work they asked for.",
    );
  }
  if (facts.brief && facts.role !== "requester") {
    throw new EngagementRuleBroken(
      "A brief can only be answered as requested work.",
    );
  }
  const at = stamp(actor);
  return engagementSchema.parse({
    ...facts,
    revision: (current?.revision ?? 0) + 1,
    createdAt: current?.createdAt ?? at,
    updatedAt: at,
    state: "proposed",
    proposal: {
      side: actor.side,
      actorId: actor.actorId,
      message: command.message,
      at,
    },
    decision: null,
    delivery: null,
    updates: [],
    credit: {
      project: actor.side === "project" ? command.showCredit : false,
      party: actor.side === "party" ? command.showCredit : false,
    },
    confirmedAt: null,
    acceptedAt: null,
  });
}

function requireAllowed(
  engagement: ProjectEngagement,
  action: EngagementAction,
  actor: EngagementActor,
) {
  if (!allowedEngagementActions(engagement, actor.side).includes(action)) {
    throw new EngagementRuleBroken(
      `This engagement can't be changed that way while it is ${engagement.state}.`,
    );
  }
}

function withCredit(
  engagement: ProjectEngagement,
  side: EngagementSide,
  show: boolean | undefined,
): ProjectEngagement["credit"] {
  return show === undefined
    ? engagement.credit
    : { ...engagement.credit, [side]: show };
}

export function applyEngagementCommand(
  current: ProjectEngagement,
  command: Exclude<EngagementCommand, { action: "propose" }>,
  actor: EngagementActor,
): ProjectEngagement {
  requireAllowed(current, command.action, actor);
  const at = stamp(actor);
  const base = {
    ...current,
    revision: current.revision + 1,
    updatedAt: at,
  };
  const decision = (
    kind: NonNullable<ProjectEngagement["decision"]>["kind"],
    note: string,
  ) => ({
    kind,
    side: actor.side,
    actorId: actor.actorId,
    note,
    at,
  });
  const note = (text: string, url: string | null) => ({
    at,
    side: actor.side,
    actorId: actor.actorId,
    text,
    url,
  });
  let next: ProjectEngagement;
  switch (command.action) {
    case "confirm":
      next = {
        ...base,
        state: "active",
        decision: decision("confirmed", command.note),
        credit: withCredit(current, actor.side, command.showCredit),
        confirmedAt: at,
      };
      break;
    case "decline":
      next = {
        ...base,
        state: "declined",
        decision: decision("declined", command.note),
      };
      break;
    case "withdraw":
      next = {
        ...base,
        state: "withdrawn",
        decision: decision("withdrawn", command.note),
      };
      break;
    case "end":
      next = {
        ...base,
        state: "ended",
        decision: decision("ended", command.note),
      };
      break;
    case "update":
      next = {
        ...base,
        updates: [...current.updates, note(command.text, command.url)].slice(
          -MAX_ENGAGEMENT_UPDATES,
        ),
      };
      break;
    case "deliver":
      next = {
        ...base,
        state: "delivered",
        delivery: note(command.text, command.url),
      };
      break;
    case "accept":
      next = {
        ...base,
        state: "accepted",
        decision: decision("accepted", command.note),
        credit: withCredit(current, actor.side, command.showCredit),
        acceptedAt: at,
      };
      break;
    case "request_changes":
      if (!command.note) {
        throw new EngagementRuleBroken(
          "Say what should change before sending it back.",
        );
      }
      next = {
        ...base,
        state: "active",
        decision: decision("changes_requested", command.note),
      };
      break;
    case "credit":
      next = { ...base, credit: withCredit(current, actor.side, command.show) };
      break;
  }
  return engagementSchema.parse(next);
}

/**
 * The state in which a role's relationship has been agreed and can be
 * credited. A relationship that was active and then ended stays credited:
 * that it happened is still true. One never confirmed (declined, withdrawn)
 * has no `confirmedAt` and never is.
 */
export function isCreditedState(engagement: ProjectEngagement): boolean {
  if (engagement.role === "requester") {
    return engagement.state === "accepted";
  }
  return (
    engagement.state === "active" ||
    (engagement.state === "ended" && engagement.confirmedAt !== null)
  );
}

/** Both sides opted in and the relationship reached its credited state. */
export function isPubliclyCredited(engagement: ProjectEngagement): boolean {
  return (
    engagement.credit.project &&
    engagement.credit.party &&
    isCreditedState(engagement)
  );
}

export function creditedAt(engagement: ProjectEngagement): string {
  return (
    (engagement.role === "requester"
      ? engagement.acceptedAt
      : engagement.confirmedAt) ?? engagement.updatedAt
  );
}

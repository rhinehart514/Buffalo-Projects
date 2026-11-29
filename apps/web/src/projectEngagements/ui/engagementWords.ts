import {
  engagementPartyRoleLabels,
  engagementRoleLabels,
  type EngagementView,
} from "../contracts";
import { isCreditedState, isPubliclyCredited } from "../core";

/** One line the way its reader's side says it: the part, then what it is about. */
export function engagementHeadline(view: EngagementView): {
  part: string;
  subject: string;
} {
  return view.viewer === "project"
    ? { part: engagementRoleLabels[view.role], subject: view.counterpart.name }
    : {
        part: engagementPartyRoleLabels[view.role],
        subject: view.projectTitle,
      };
}

export interface EngagementState {
  readonly word: string;
  /** `yours` waits on the reader; `waiting` waits on the other side. */
  readonly tone: "good" | "yours" | "waiting";
}

/** Where it stands, said as a word, from the reader's side. */
export function engagementState(view: EngagementView): EngagementState {
  const them = view.counterpart.name;
  switch (view.state) {
    case "proposed":
      return view.proposal.side === view.viewer
        ? { word: `Waiting for ${them}`, tone: "waiting" }
        : { word: "Asks you to confirm", tone: "yours" };
    case "delivered":
      return view.viewer === "party"
        ? { word: "Delivered, your call", tone: "yours" }
        : { word: `Delivered, waiting for ${them}`, tone: "waiting" };
    case "accepted":
      return { word: "Accepted", tone: "good" };
    case "active":
      return view.role === "requester"
        ? { word: "In progress", tone: "good" }
        : { word: "Confirmed", tone: "good" };
    default:
      return { word: view.state, tone: "waiting" };
  }
}

/**
 * Whether the line shows on the public pages, and whose word it waits on.
 * Said only once the relationship itself is agreed.
 */
export function creditWords(view: EngagementView): string | null {
  if (!isCreditedState(view)) {
    return null;
  }
  if (isPubliclyCredited(view)) {
    return "Shown on both pages";
  }
  const mine = view.credit[view.viewer];
  return mine
    ? `You show it; it appears once ${view.counterpart.name} does too`
    : "You have taken it back; it shows nowhere";
}

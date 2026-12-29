import type { Actor, AgentScope } from "@buffalo/schema";

/** The credential behind an Actor. A person has none. */
export interface ActorGrant {
  readonly actor: Actor;
  /** The person whose access an agent borrows; the person themselves otherwise. */
  readonly principalId: string;
  readonly scopes: readonly AgentScope[] | "person";
  readonly projectIds: readonly string[] | null;
}

/** Whether this caller was let do this kind of thing. A person always was. */
export function hasScope(who: ActorGrant, scope: AgentScope): boolean {
  return who.scopes === "person" || who.scopes.includes(scope);
}

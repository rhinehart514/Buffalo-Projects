export type SpaceSessionStatus =
  | "draft"
  | "confirmed"
  | "full"
  | "cancelled"
  | "completed";

export interface AssignedSessionResponsibility {
  readonly owner: string;
  readonly detail: string;
}

export interface AssignedSessionPerson {
  readonly owner: string;
  readonly name: string;
}

export interface SpaceSessionPlan {
  readonly id: string;
  readonly spaceId: string;
  readonly name: string;
  readonly status: SpaceSessionStatus;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly capacity: number;
  readonly host: AssignedSessionPerson | null;
  readonly registration:
    | (AssignedSessionResponsibility & { href: string })
    | null;
  readonly access: AssignedSessionResponsibility | null;
  readonly accessibility: AssignedSessionResponsibility | null;
  readonly equipment: AssignedSessionResponsibility | null;
  readonly conduct: AssignedSessionResponsibility | null;
  readonly safety: AssignedSessionResponsibility | null;
  readonly cancellation: AssignedSessionResponsibility | null;
  readonly emergency: AssignedSessionResponsibility | null;
  readonly communications: AssignedSessionResponsibility | null;
  readonly followThrough: AssignedSessionResponsibility | null;
  readonly facilitator: AssignedSessionPerson | null;
  readonly backup: AssignedSessionPerson | null;
  readonly participationTerms: AssignedSessionResponsibility | null;
}

export interface SpaceSessionReadiness {
  readonly ready: boolean;
  readonly missing: readonly string[];
}

const REQUIRED_RESPONSIBILITIES = [
  ["host", "host"],
  ["registration", "registration"],
  ["access", "access"],
  ["accessibility", "accessibility"],
  ["equipment", "equipment"],
  ["conduct", "conduct"],
  ["safety", "safety"],
  ["cancellation", "cancellation"],
  ["emergency", "emergency"],
  ["communications", "communications"],
  ["followThrough", "follow-through"],
  ["facilitator", "facilitator"],
  ["backup", "backup facilitator"],
  ["participationTerms", "participation terms"],
] as const satisfies ReadonlyArray<readonly [keyof SpaceSessionPlan, string]>;

function validTimeWindow(plan: SpaceSessionPlan): boolean {
  const startsAt = Date.parse(plan.startsAt);
  const endsAt = Date.parse(plan.endsAt);
  return (
    Number.isFinite(startsAt) && Number.isFinite(endsAt) && endsAt > startsAt
  );
}

function isAssigned(value: unknown): boolean {
  if (!value || typeof value !== "object") {
    return false;
  }
  const assignment = value as Record<string, unknown>;
  if (typeof assignment["owner"] !== "string" || !assignment["owner"].trim()) {
    return false;
  }
  const statement =
    assignment["detail"] ?? assignment["name"] ?? assignment["href"];
  if (typeof statement !== "string" || !statement.trim()) {
    return false;
  }
  return (
    assignment["href"] === undefined ||
    (typeof assignment["href"] === "string" &&
      Boolean(assignment["href"].trim()))
  );
}

/** Refuses to hide an unowned operating obligation behind a confirmed state. */
export function assessSpaceSessionReadiness(
  plan: SpaceSessionPlan,
): SpaceSessionReadiness {
  const missing: string[] = [];
  if (!Number.isInteger(plan.capacity) || plan.capacity <= 0) {
    missing.push("positive capacity");
  }
  if (!validTimeWindow(plan)) {
    missing.push("valid time window");
  }
  for (const [field, label] of REQUIRED_RESPONSIBILITIES) {
    if (!isAssigned(plan[field])) {
      missing.push(label);
    }
  }
  return { ready: missing.length === 0, missing };
}

/** Creates a confirmed immutable projection only after the readiness gate passes. */
export function confirmSpaceSession(
  plan: SpaceSessionPlan,
): SpaceSessionPlan & { readonly status: "confirmed" } {
  if (plan.status !== "draft") {
    throw new Error("Only a draft Session can be confirmed");
  }
  const readiness = assessSpaceSessionReadiness(plan);
  if (!readiness.ready) {
    throw new Error(`Session is not ready: ${readiness.missing.join(", ")}`);
  }
  return { ...plan, status: "confirmed" };
}

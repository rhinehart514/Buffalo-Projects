import type { NetworkSubject } from "@/services/http/networkAuth";

export class OrganizationTeamError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export function requireVerified(subject: NetworkSubject) {
  if (!subject.emailVerified || !subject.email) {
    throw new OrganizationTeamError(
      "Verify your email before managing organization access.",
      403,
    );
  }
}

import type { PublicEngagementCredit } from "./contracts";

import type { Statement } from "@/record/statements";

/**
 * What a credit both sides kept leaves on a Record. Each is a tie with two
 * signers: the Project's builder and the party, a person or an Organization.
 * `project` reads credits on the Record's own Projects ("Built for The Hub");
 * `party` reads credits where the Record's person is the party ("Helped make
 * Mural wall"). Pass only credits the public reads already admitted.
 */
export function engagementStatements(
  credits: readonly PublicEngagementCredit[],
  perspective: "project" | "party",
): Statement[] {
  return credits.map((credit) => {
    const at = Date.parse(credit.creditedAt);
    return {
      id: `credit:${credit.id}:${perspective}`,
      about: credit.projectTitle,
      says:
        perspective === "project"
          ? `${credit.label} ${credit.party.name}.`
          : `${credit.partyLabel} ${credit.projectTitle}.`,
      source: "credit",
      kind: "tie",
      standsBehind:
        perspective === "project"
          ? credit.party.name
          : (credit.builderName ?? "The project’s builder"),
      saidAt: at,
      checkedAt: at,
      holds: true,
    };
  });
}

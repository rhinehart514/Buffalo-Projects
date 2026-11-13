import type { Background } from "./contracts";

import type { Statement } from "@/record/statements";

/**
 * What a person's Background puts on their Record: each past role, in their
 * own words, dated when they last said it. Their own lines are never stated.
 */
export function backgroundStatements(
  background: Background,
  about: string,
): Statement[] {
  if (background.saidAt === null) {
    return [];
  }
  const at = Date.parse(background.saidAt);
  return background.roles.map((role, index) => ({
    id: `background#role-${index}`,
    about,
    says: [
      role.title,
      role.at ? `at ${role.at}` : null,
      role.when ? `(${role.when})` : null,
    ]
      .filter(Boolean)
      .join(" ")
      .concat("."),
    source: "you",
    kind: "work",
    standsBehind: "You",
    saidAt: at,
    checkedAt: at,
    holds: true,
  }));
}

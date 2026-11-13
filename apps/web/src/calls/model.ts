// Calls for one person: the events coming up, the roles their work fits and
// the doors open to them, each with where it stands. Pure: jobs, events and
// doors are read by their owners and passed in.

import type { CallRow, FitRef, OpenModel } from "./contract";
import type { CallEvent } from "./eventContract";
import { doorLead } from "./open";

import type { Exchange } from "@/exchanges/contracts";
import { isClosed } from "@/exchanges/core";
import type { JobMatch, SkillJobMatch } from "@/jobs/projectMatchContract";

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

/** A source's own small mark, through the route that serves favicons from our origin. */
function markOf(url: string): string | null {
  try {
    return `/api/project-import/icon?host=${encodeURIComponent(new URL(url).hostname)}`;
  } catch {
    return null;
  }
}

/** What a set of roles fits, best first. */
export function fitsOf(
  roles: readonly JobMatch[],
  skillMatches: readonly SkillJobMatch[],
): FitRef[] {
  const scored = new Map(skillMatches.map((match) => [match.path, match]));
  return roles
    .map((role): FitRef => {
      const skills = scored.get(role.path);
      return {
        id: role.path,
        name: role.jobTitle,
        from: role.employer,
        score: skills
          ? {
              met: skills.skills.length,
              of:
                skills.skills.length +
                skills.notShownYet.length +
                skills.credentials.length,
            }
          : null,
        href: role.path,
      };
    })
    .sort(
      (a, b) =>
        (b.score ? b.score.met / b.score.of : 0) -
        (a.score ? a.score.met / a.score.of : 0),
    );
}

export interface CallsInput {
  readonly events: readonly CallEvent[];
  readonly roles: readonly JobMatch[];
  readonly skillMatches: readonly SkillJobMatch[];
  /** Everything between the person and anyone: applications are read from it. */
  readonly exchanges: readonly Exchange[];
  readonly open: OpenModel;
  /** Each project's shown name, by its id. */
  readonly names: ReadonlyMap<string, string>;
}

/** Every call, events first, then roles, then doors. */
export function composeCalls(input: CallsInput): CallRow[] {
  const scores = new Map(
    fitsOf(input.roles, input.skillMatches).map((fit) => [fit.id, fit.score]),
  );
  // Newest first, and a withdrawn one is no longer a yes: taking "going" back
  // leaves the event as it was before the person said anything.
  const applications = input.exchanges
    .filter(
      (exchange) =>
        exchange.kind === "application" &&
        exchange.moves.at(-1)?.did !== "withdrawn",
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return [
    ...input.events.map((event): CallRow => {
      const going = applications.find((item) => item.subject === event.name);
      const projectId = going?.about?.projectId;
      return {
        id: event.id,
        kind: "event",
        name: event.name,
        from: `${event.host} · ${DAY.format(new Date(`${event.date}T17:00:00Z`))}`,
        withProject: projectId ? (input.names.get(projectId) ?? null) : null,
        // Only a choice says Going. An event nobody touched asks.
        state: going
          ? { word: "Going", tone: "good" }
          : { word: "Going?", tone: "quiet" },
        score: null,
        mark: null,
        image: event.image,
        bring: { event: event.name, host: event.host },
        going: going
          ? { exchangeId: going.id, projectId: projectId ?? null }
          : undefined,
        at: going?.createdAt,
        closes: event.date.slice(0, 10),
        next: "See the event",
        href: event.href,
        external: false,
      };
    }),
    ...input.roles.map((role): CallRow => {
      const applied = applications.find(
        (item) => item.subject === role.jobTitle,
      );
      return {
        id: role.path,
        kind: "job",
        name: role.jobTitle,
        from: `${role.employer} · ${role.location}`,
        withProject: role.projectTitle,
        state: applied
          ? isClosed(applied)
            ? { word: "Heard back", tone: "good" }
            : { word: "Applied", tone: "waiting" }
          : { word: "Fits", tone: "yours" },
        score: scores.get(role.path) ?? null,
        mark: null,
        apply: applied
          ? undefined
          : { role: role.jobTitle, employer: role.employer },
        at: applied?.createdAt,
        next: applied ? "Waiting on them" : "Open the role",
        meta:
          role.because.length > 0
            ? `shares ${role.because.join(", ")}`
            : undefined,
        href: role.path,
        external: false,
      };
    }),
    ...input.open.doors.map(
      ({ door, missing }): CallRow => ({
        id: door.id,
        kind: "rule",
        name: door.says,
        from: `${door.source.name} · read ${DAY.format(new Date(`${door.source.readOn}T12:00:00Z`))}`,
        withProject: null,
        state:
          missing.length === 0
            ? { word: "Ready", tone: "good" }
            : { word: `Needs ${missing.length}`, tone: "quiet" },
        score:
          door.needs.length > 0
            ? {
                met: door.needs.length - missing.length,
                of: door.needs.length,
              }
            : null,
        mark: markOf(door.source.url),
        next: door.next.label,
        meta: door.worth,
        href: door.next.href,
        external: true,
        // A door that asks for nothing has no papers to say.
        door:
          door.needs.length > 0
            ? {
                lead: doorLead(missing),
                papers: door.needs.flatMap((kind) =>
                  input.open.papers.filter((paper) => paper.kind === kind),
                ),
              }
            : undefined,
      }),
    ),
  ];
}

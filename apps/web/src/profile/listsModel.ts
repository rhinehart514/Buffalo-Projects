// People and Jobs as lists people already know how to read: a contacts list
// grouped by what is waiting, each person with what happened to every link
// they were sent, and roles with the one line that says why they fit. Pure:
// everything comes from the TableModel. Nothing is inferred; a row is in a
// group, and a line on a timeline, because a record says so.

import type { AwayEvent } from "./awayModel";
import { plural } from "./modelShared";
import type { CallRow, PersonModel, ProjectRow } from "./tableModel";

/** "Thu, Nov 19": an event's day, said the way a calendar says it. */
export const DAY = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});

/** What a call is, when it has no day to show. */
export const KIND_WORD: Record<CallRow["kind"], string> = {
  job: "Role",
  event: "Event",
  rule: "Way in",
};

export type PeopleGroupKey = "yours" | "opened" | "sent" | "rest";

export interface PeopleGroup {
  readonly key: PeopleGroupKey;
  readonly title: string;
  readonly people: readonly PersonModel[];
}

const PEOPLE_TITLES: Record<PeopleGroupKey, string> = {
  yours: "Waiting on you",
  opened: "Opened your work",
  sent: "Sent, not opened yet",
  rest: "Everyone else",
};

/**
 * Everyone, in the order a person acts on them: whoever is waiting on an
 * answer, then whoever opened something, then whoever was sent something and
 * hasn't opened it, then the rest. Empty groups are left out; within a group
 * the order People already gave is kept.
 */
export function peopleGroups(people: readonly PersonModel[]): PeopleGroup[] {
  const keyOf = (person: PersonModel): PeopleGroupKey =>
    person.question
      ? "yours"
      : person.opensTotal > 0
        ? "opened"
        : person.projects.length > 0
          ? "sent"
          : "rest";
  return (["yours", "opened", "sent", "rest"] as const)
    .map((key) => ({
      key,
      title: PEOPLE_TITLES[key],
      people: people.filter((person) => keyOf(person) === key),
    }))
    .filter((group) => group.people.length > 0);
}

/** What sits at the end of a person's row: the one word worth scanning for. */
export function personStatus(person: PersonModel): {
  readonly word: string;
  readonly tone?: "yours" | "new" | undefined;
} {
  if (person.question) {
    return { word: "Yours to answer", tone: "yours" };
  }
  if (person.unseen.length > 0) {
    return { word: "New", tone: "new" };
  }
  if (person.lastOpen) {
    return {
      word: `${plural(person.opensTotal, "open", "opens", true)} · ${person.lastOpen}`,
    };
  }
  if (person.projects.length > 0) {
    return { word: "Not opened yet" };
  }
  return { word: person.lines[0]?.state?.word ?? "" };
}

/** One thing that happened to a link, in the order it happened. */
export interface LinkStep {
  /** "Nov 17, 3:04 PM", or the day alone when only the day is on record. */
  readonly when: string;
  readonly what: string;
  /** Their own words, when the step is something they said. */
  readonly quote?: string | undefined;
}

/** One project sent to one person, and everything its link has seen since. */
export interface PersonLink {
  readonly exchangeId: string;
  readonly project: string;
  /** "Nov 16". Null once the share is closed and its record says only how it ended. */
  readonly sentOn: string | null;
  readonly opens: number;
  /** Their latest open, as an instant: what a "last opened" is counted from. */
  readonly lastOpen: string | null;
  /** False once the link was taken back or the exchange ended. */
  readonly live: boolean;
  /** Set while they can still be handed a fresh link to it. */
  readonly linkFor?: string | undefined;
  /** Set while it can still be taken back. */
  readonly takeBack?: string | undefined;
  readonly steps: readonly LinkStep[];
}

const STAMP = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/New_York",
});

const stamp = (iso: string) => STAMP.format(new Date(iso));

/** More opens than this fold their middle into one line. */
const OPENS_SHOWN = 4;

function openSteps(times: readonly string[]): LinkStep[] {
  const [first] = times;
  if (first === undefined) {
    return [];
  }
  if (times.length <= OPENS_SHOWN) {
    return times.map((at, index) => ({
      when: stamp(at),
      what: index === 0 ? "Opened" : "Opened again",
    }));
  }
  const last = times.at(-1)!;
  const between = times.length - 2;
  return [
    { when: stamp(first), what: "Opened" },
    {
      when: `${stamp(times[1]!).split(",")[0]} to ${stamp(times.at(-2)!).split(",")[0]}`,
      what: `Opened ${plural(between, "more time", "more times", true)}`,
    },
    { when: stamp(last), what: "Last opened" },
  ];
}

/**
 * Each project a person was sent, with its link's own history: sent on a day,
 * opened (when), opened again, what they said, taken back. Read from their
 * People lines (one per share), the project's openers (every open instant)
 * and what the records say they did. A share with none of these says only
 * what it has.
 */
export function personLinks(
  person: PersonModel,
  rows: readonly ProjectRow[],
  away: readonly AwayEvent[],
): PersonLink[] {
  const suffix = `, sent to ${person.name}`;
  const name = person.name.trim().toLowerCase();
  return person.lines
    .filter((line) => line.lead.endsWith(suffix))
    .map((line): PersonLink => {
      const project = line.lead.slice(0, -suffix.length);
      const opener = rows
        .find((row) => row.name === project)
        ?.openers.find((one) => one.exchangeId === line.id);
      const times = opener?.times ?? [];
      const sentOn = /\bsent ([A-Z][a-z]{2} \d{1,2})\b/.exec(
        line.detail ?? "",
      )?.[1];
      // A closed share's record says how it ended and when: "withdrawn Nov 17".
      const ended = /· ([a-z]+) ([A-Z][a-z]{2} \d{1,2})$/.exec(
        line.detail ?? "",
      );
      const said = away
        .filter(
          (event) =>
            event.id.startsWith(`${line.id}:`) &&
            !event.id.startsWith(`${line.id}:open:`) &&
            event.who.trim().toLowerCase() === name,
        )
        .sort((a, b) => a.at.localeCompare(b.at));
      const timed = [
        ...times.map((at) => ({ at, step: null as LinkStep | null })),
        ...said.map((event) => ({
          at: event.at,
          step: {
            when: stamp(event.at),
            what: sentence(event.what.replace(project, "it")),
            quote: event.detail ?? undefined,
          },
        })),
      ].sort((a, b) => a.at.localeCompare(b.at));
      // Opens fold among themselves; what they said keeps its place in time.
      const steps: LinkStep[] = [];
      let run: string[] = [];
      const flush = () => {
        steps.push(
          ...openSteps(run).map((step, index) =>
            steps.some((made) => made.what.startsWith("Opened")) && index === 0
              ? { ...step, what: "Opened again" }
              : step,
          ),
        );
        run = [];
      };
      for (const item of timed) {
        if (item.step) {
          flush();
          steps.push(item.step);
        } else {
          run.push(item.at);
        }
      }
      flush();
      return {
        exchangeId: line.id,
        project,
        sentOn: sentOn ?? null,
        opens: times.length,
        lastOpen: times.at(-1) ?? null,
        live: !ended,
        linkFor: line.linkFor,
        takeBack: line.takeBack,
        steps: [
          ...(sentOn ? [{ when: sentOn, what: "Sent" }] : []),
          ...steps,
          ...(line.note
            ? [{ when: "", what: "Replied", quote: line.note }]
            : []),
          ...(ended
            ? [
                {
                  when: ended[2]!,
                  what:
                    ended[1] === "withdrawn"
                      ? "Link taken back"
                      : sentence(ended[1]!),
                },
              ]
            : []),
        ],
      };
    });
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * The word at the end of a person's row in the People list. The group already
 * says whether they opened anything, so a row says what the group doesn't:
 * when it went, or how often and how lately it was opened.
 */
export function personWord(
  person: PersonModel,
  links: readonly PersonLink[],
): { readonly word: string; readonly tone?: "yours" | "new" | undefined } {
  const status = personStatus(person);
  if (status.word !== "Not opened yet") {
    return status;
  }
  const sent = links.find((link) => link.sentOn)?.sentOn;
  return { word: sent ? `Sent ${sent}` : "" };
}

/** A role of yours whose project is private is out of every call until let out. */
export function matchableRoles(
  calls: readonly CallRow[],
  rows: readonly ProjectRow[],
): CallRow[] {
  const kept = new Set(
    rows
      .filter((row) => row.projectId && row.sharing.level === "private")
      .map((row) => row.name),
  );
  return calls.filter(
    (call) =>
      call.kind === "job" &&
      !(call.withProject && kept.has(call.withProject) && call.apply),
  );
}

/** A piece of a reason: the words the match was made on are marked. */
export interface ReasonPart {
  readonly text: string;
  readonly mark?: true;
}

/**
 * Why a role is in your list, in one line, from what the match really holds:
 * the words your project and the role's title share, and how many of the
 * things the posting asks for your work shows. Nothing when the match holds
 * neither, so no reason is ever made up.
 */
export function fitReason(call: CallRow): ReasonPart[] | null {
  const words =
    call.meta?.startsWith("shares ") === true
      ? call.meta
          .slice("shares ".length)
          .split(", ")
          .map((word) => word.trim())
          .filter(Boolean)
      : [];
  const parts: ReasonPart[] = [];
  if (words.length > 0) {
    parts.push({
      text: call.withProject
        ? `${call.withProject} and the title both say `
        : "The title says ",
    });
    words.forEach((word, index) => {
      if (index > 0) {
        parts.push({ text: index === words.length - 1 ? " and " : ", " });
      }
      parts.push({ text: word, mark: true });
    });
    parts.push({ text: "." });
  }
  if (call.score) {
    parts.push(
      { text: parts.length > 0 ? " Your work shows " : "Your work shows " },
      { text: `${call.score.met} of the ${call.score.of}`, mark: true },
      { text: " things it asks for." },
    );
  }
  return parts.length > 0 ? parts : null;
}

/** Where one of your projects stands for matching, and what would change it. */
export function matchState(
  row: ProjectRow,
  fitting: number,
): { readonly kept: boolean; readonly text: string } {
  if (row.sharing.level === "private") {
    return { kept: true, text: "Private, so not matched" };
  }
  return {
    kept: false,
    text:
      fitting > 0
        ? `${plural(fitting, "role fits", "roles fit", true)}`
        : "Matched. Nothing fits it yet",
  };
}

/** Today's date in Buffalo, as YYYY-MM-DD. */
export function buffaloDay(nowMs: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
  }).format(new Date(nowMs));
}

// For you: the few things on the home the person can do right now, each with
// one move. Pure: everything comes from the TableModel. A project's own next
// step is not here: the project rows right under the week already say it.

import { personHref } from "./findModel";
import { projectPath } from "./paths";
import type { TableModel } from "./tableModel";

/** Never more than this: a glance, not a to-do list. */
export const FOR_YOU_MAX = 3;

export type ForYouMove =
  | { readonly kind: "open"; readonly label: string; readonly href: string }
  | {
      readonly kind: "copy";
      readonly label: string;
      /** The share whose link is copied again. */
      readonly exchangeId: string;
    };

export interface ForYouItem {
  readonly id: string;
  readonly title: string;
  readonly sub: string;
  readonly move: ForYouMove;
  /** Who it waits on, when it is someone who has not opened what was sent. */
  readonly waitingOn?: string | undefined;
}

/**
 * Questions waiting on the person first, then what changed on their projects
 * (an answer to read, a score that fell), then people who were sent something
 * and have not opened it.
 */
export function forYou(
  model: Pick<TableModel, "people" | "rows">,
): ForYouItem[] {
  const questions = model.people.flatMap((person): ForYouItem[] =>
    person.question
      ? [
          {
            id: `q-${person.id}`,
            title: person.question.question,
            // The question already says who asks it.
            sub: person.askedAbout
              ? `About ${person.askedAbout}`
              : "Waiting on your answer",
            move: {
              kind: "open",
              label: "Answer",
              href: personHref(person.id),
            },
          },
        ]
      : [],
  );
  const asked = new Set(questions.map((item) => item.title));
  const news = model.rows
    .filter(
      (row) =>
        row.projectId &&
        !row.owner &&
        (row.needsYou || row.next.news) &&
        row.next.text &&
        !asked.has(row.next.text),
    )
    .map(
      (row): ForYouItem => ({
        id: `n-${row.id}`,
        title: row.next.text,
        sub: row.name,
        move: {
          kind: "open",
          label: "Open",
          href: row.next.href ?? projectPath(row),
        },
      }),
    );
  const unopened = model.people.flatMap((person): ForYouItem[] => {
    const [project] = person.projects;
    if (person.question || !project || person.opensTotal > 0) {
      return [];
    }
    const share = person.lines.find((line) => line.linkFor);
    return [
      {
        id: `u-${person.id}`,
        waitingOn: person.name,
        title: `${person.name} hasn’t opened ${project.name}`,
        sub: share?.linkFor
          ? "Their link still works. Send it again where they’ll see it."
          : "Their link no longer opens. Send it again from the project.",
        move: share?.linkFor
          ? {
              kind: "copy",
              label: "Copy their link",
              exchangeId: share.linkFor,
            }
          : { kind: "open", label: "Open", href: personHref(person.id) },
      },
    ];
  });
  return [...questions, ...news, ...unopened].slice(0, FOR_YOU_MAX);
}

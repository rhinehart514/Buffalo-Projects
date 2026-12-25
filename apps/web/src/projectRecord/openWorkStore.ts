import type { RecordSource } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import type { NewestOpen } from "./doneWhen";
import { sourceFactsOf } from "./evidenceStore";
import { openWorkSchema, type OpenWork } from "./openWork";
import { githubRepoOf } from "./repoName";
import type { RepoWork } from "./waitingOn";

/*
 * What each of a project's repositories last showed open on GitHub, read for
 * the project's own people only: the caller has already checked who asks,
 * and nothing public or shared with a team reads this.
 */

export async function readOpenWork(
  db: Firestore,
  projectId: string,
): Promise<Map<string, OpenWork>> {
  const snap = await sourceFactsOf(db, projectId).get();
  return new Map(
    snap.docs.flatMap((doc) => {
      const work = openWorkSchema.safeParse(doc.get("work")).data;
      return work ? [[doc.id, work] as const] : [];
    }),
  );
}

/** Each GitHub repository among a project's sources, with what it showed open. */
export function repoWorkOf(
  sources: readonly RecordSource[],
  work: ReadonlyMap<string, OpenWork>,
): RepoWork[] {
  return sources.flatMap((source) => {
    const repo = githubRepoOf(source);
    return repo
      ? [
          {
            sourceId: source.id,
            label: source.label,
            repo,
            work: work.get(source.id) ?? null,
          },
        ]
      : [];
  });
}

/** The newest open issue and pull request on each, to offer as a done-when. */
export function newestOpen(
  repos: readonly RepoWork[],
): Map<string, NewestOpen> {
  return new Map(
    repos.flatMap(({ sourceId, work }) =>
      work
        ? [
            [
              sourceId,
              { issue: work.issues.newest, merge: work.pulls.newest },
            ] as const,
          ]
        : [],
    ),
  );
}

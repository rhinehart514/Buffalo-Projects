import "server-only";

import { STAGE_WORD } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { daysToAnswer } from "./contracts";
import { scoutOpenFor } from "./gate";
import { answersOn } from "./store";

import { toCsv } from "@/lib/csv";
import { OPENING_KIND_LABELS } from "@/openings/contracts";
import { type ActorGrant, RecordRuleBroken } from "@/projectRecord/core";
import { readTeamTable } from "@/teams/tableStore";

const HEADINGS = [
  "Project",
  "Stage (from its sources)",
  "Asked about",
  "What",
  "From",
  "Asked on",
  "Answer (as they noted it)",
  "Answered on",
  "Days to an answer",
] as const;

/**
 * What a team's projects asked for and what came back, for whoever runs the
 * team to report. A row for each time someone asked, one for a project that
 * hasn't, and nobody's name. Everyone on a team already reads its projects,
 * so this shows its owner nothing new.
 */
export async function teamResultsCsv(
  db: Firestore,
  grant: ActorGrant,
  teamId: string,
  now: Date,
): Promise<string> {
  if (!scoutOpenFor(grant.principalId)) {
    throw new RecordRuleBroken("not-found", "Not found");
  }
  const { team, rows } = await readTeamTable(db, grant, teamId, now);
  if (team.role !== "owner") {
    throw new RecordRuleBroken("forbidden", "Only a team owner can do this");
  }
  const asked = await Promise.all(
    rows.map(async ({ project, readings }) => {
      const start = [project.name, STAGE_WORD[readings.health.stage]] as const;
      const answers = await answersOn(db, project.id);
      return answers.length
        ? answers.map((answer) => [
            ...start,
            OPENING_KIND_LABELS[answer.kind],
            answer.title,
            answer.organization,
            answer.askedOn,
            answer.said ?? "waiting",
            answer.answeredOn,
            daysToAnswer(answer),
          ])
        : [[...start, null, null, null, null, null, null, null]];
    }),
  );
  return toCsv(HEADINGS, asked.flat());
}

import {
  companyFactsOf,
  type RecordEvent,
  submissionDataSchema,
  type RecordProject,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import { storedEvent } from "./eventLogStore";
import type { HealthFunding } from "./health";
import { loadProject, readBrief, type ProjectBrief } from "./store";

import { getOpenFunding, listOpenFunding } from "@/funding/catalog";
import type { FundingProgram } from "@/funding/contracts";
import { fundingFit } from "@/funding/fit";
import {
  fundingAnswersOf,
  fundingOverview,
  fundingPacket,
  type PacketEvidence,
  type PacketInput,
} from "@/funding/projectPacket";

/**
 * A Project's funding, read by its people and their agents only: its
 * confirmed company facts, what its record shows and who already applied,
 * against the programs open on /funding today.
 */

/** What the record shows, each line with its source and when it was checked. */
function evidenceOf(brief: ProjectBrief): PacketEvidence[] {
  const { state } = brief;
  const lines: PacketEvidence[] = [];
  for (const check of state.checks) {
    if (!check.simulated) {
      lines.push({
        what: `Check: ${check.name}`,
        detail: `${check.result}: ${check.title}`,
        sourceUrl: null,
        checkedAt: check.at,
      });
    }
  }
  for (const measure of state.measures) {
    lines.push({
      what: `Measure: ${measure.name}`,
      detail: `${measure.value}${measure.unit ? ` ${measure.unit}` : ""}`,
      sourceUrl: null,
      checkedAt: measure.at,
    });
  }
  for (const event of brief.recent) {
    if (event.kind === "deploy" || event.kind === "release") {
      lines.push({
        what: event.kind === "deploy" ? "Deploy" : "Release",
        detail: event.title,
        sourceUrl: event.url,
        checkedAt: event.at,
      });
    }
  }
  for (const source of brief.sources) {
    lines.push({
      what: `Source: ${source.kind}`,
      detail: source.label,
      sourceUrl: source.url,
      checkedAt: source.attachedAt,
    });
  }
  return [
    {
      what: "Stage",
      detail: state.stage,
      sourceUrl: null,
      checkedAt: state.lastMovementAt ?? brief.project.updatedAt,
    },
    ...lines,
  ];
}

/** A project's submissions, newest first: who applied where, so nobody applies twice. */
async function readSubmissions(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<RecordEvent[]> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.events)
    .where("kind", "==", "submission")
    .limit(200)
    .get();
  return snap.docs
    .map((d) => storedEvent(d.data()))
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** Every open program for the project, or one program's packet. */
export async function readProjectFunding(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  options: {
    readonly programId: string | undefined;
    readonly today: string;
    readonly now: Date;
    /** The programs to read; the open catalog unless a test names its own. */
    readonly programs?: readonly FundingProgram[];
  },
) {
  const [brief, submissions] = await Promise.all([
    readBrief(db, grant, projectId, options.now),
    readSubmissions(db, grant, projectId),
  ]);
  const input: PacketInput = {
    company: companyFactsOf(brief.project.brief),
    evidence: evidenceOf(brief),
    submissions: submissions.flatMap((event) => {
      const data = submissionDataSchema.safeParse(event.data);
      return data.success
        ? [
            {
              programId: data.data.programId,
              at: event.at,
              holderId: event.holderId,
              receiptUrl: data.data.receiptUrl ?? null,
            },
          ]
        : [];
    }),
    today: options.today,
  };
  if (!options.programId) {
    return fundingOverview(
      listOpenFunding(options.today, options.programs),
      input,
    );
  }
  const program = getOpenFunding(
    options.programId,
    options.today,
    options.programs,
  );
  if (!program) {
    throw new RecordRuleBroken(
      "not-found",
      `${options.programId} isn't open today. Call buffalo.funding without programId for what is.`,
    );
  }
  return fundingPacket(program, input);
}

/**
 * How many programs open today a project's confirmed company facts meet, and
 * how many ask a fact it hasn't confirmed: the count beside its health score.
 */
export function fundingCountOf(
  brief: RecordProject["brief"],
  today: string,
  programs?: readonly FundingProgram[],
): HealthFunding {
  const answers = fundingAnswersOf(companyFactsOf(brief).facts, today);
  // Open means taking applications today, the count every page shows: a
  // program that opens later is not one of them yet.
  const open = listOpenFunding(today, programs).filter(
    (program) => program.status !== "upcoming",
  );
  const fits = open.map((program) => fundingFit(program, answers).state);
  return {
    meets: fits.filter((state) => state === "open").length,
    unknown: fits.filter((state) => state === "unknown").length,
    open: open.length,
  };
}

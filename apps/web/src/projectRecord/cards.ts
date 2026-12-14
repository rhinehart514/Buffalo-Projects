import { randomBytes } from "node:crypto";

import {
  RECORD_LIMITS,
  type RecordProject,
  type RecordStage,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { RECORD_COLLECTIONS } from "./collectionsStore";
import { authorize, RecordRuleBroken, type ActorGrant } from "./core";
import type { ProjectMeasures } from "./measures";
import { readProjectReadings } from "./readings";
import { loadProject, readBrief, systemGrant } from "./store";

// Opt-in project cards (docs/product.md, 12/14): an owner makes a card for a
// project with its name, one line in the owner's words, its Stage, and the
// charts the owner picks. Built, and off until Jacob sets PROJECT_CARDS_OPEN=1:
// off, every card route answers 404, nothing is listed or in a sitemap, and
// the project read carries no card. A card never names a person.

/** The gate. Nothing sets it but Jacob. */
export function projectCardsOpen(): boolean {
  return process.env["PROJECT_CARDS_OPEN"] === "1";
}

/** The charts an owner may put on a card: our own measures, read from sources. */
export const CARD_CHARTS = [
  "days",
  "pace",
  "quiet",
  "happened",
  "sessions",
  "when",
] as const;
export type CardChartKey = (typeof CARD_CHARTS)[number];

export const cardInputSchema = z
  .object({
    /** One line in the owner's own words. */
    line: z.string().trim().min(1).max(RECORD_LIMITS.lineLength),
    charts: z
      .array(z.enum(CARD_CHARTS))
      .max(CARD_CHARTS.length)
      .refine((keys) => new Set(keys).size === keys.length, "Each chart once"),
  })
  .strict();
export type CardInput = z.infer<typeof cardInputSchema>;

const storedCardSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{20,64}$/u),
  projectId: z.string(),
  line: z.string(),
  charts: z.array(z.enum(CARD_CHARTS)),
  madeAt: z.string(),
  updatedAt: z.string(),
});
export type StoredCard = z.infer<typeof storedCardSchema>;

const cardIdSchema = z.string().regex(/^[A-Za-z0-9_-]{20,64}$/u);

const CARD_JOB = "project-card";

const CHART_NAMES: Readonly<Record<CardChartKey, string>> = {
  days: "Days worked",
  pace: "Pace",
  quiet: "Quiet stretches",
  happened: "What happened",
  sessions: "Work sessions",
  when: "When work happens",
};

export interface CardChart {
  readonly key: CardChartKey;
  readonly name: string;
  /** The figure the chart heads with, in plain words. */
  readonly figure: string;
  /** Only this chart's numbers, oldest first: a card carries nothing else. */
  readonly series: readonly (number | null)[];
}

export interface PublicCard {
  readonly name: string;
  readonly line: string;
  readonly stage: RecordStage;
  /** The twelve weeks' first day, Buffalo date. */
  readonly from: string;
  readonly charts: readonly CardChart[];
}

function cardsCollection(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.cards);
}

function closed(): RecordRuleBroken {
  return new RecordRuleBroken("not-found", "Not found");
}

async function cardOfProject(
  db: Firestore,
  projectId: string,
): Promise<StoredCard | null> {
  const snap = await cardsCollection(db)
    .where("projectId", "==", projectId)
    .limit(1)
    .get();
  const doc = snap.docs[0];
  return doc ? (storedCardSchema.safeParse(doc.data()).data ?? null) : null;
}

/** A project's card, for anyone who may read the project; null when it has none. */
export async function readOwnCard(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<StoredCard | null> {
  if (!projectCardsOpen()) {
    throw closed();
  }
  authorize(grant, await loadProject(db, projectId), "read");
  return cardOfProject(db, projectId);
}

/** An owner makes or changes the card: publishing, so a person's act. */
export async function saveCard(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  input: CardInput,
  now: Date,
): Promise<StoredCard> {
  if (!projectCardsOpen()) {
    throw closed();
  }
  authorize(grant, await loadProject(db, projectId), "publish");
  const held = await cardOfProject(db, projectId);
  const card: StoredCard = {
    id: held?.id ?? randomBytes(18).toString("base64url"),
    projectId,
    line: input.line,
    charts: input.charts,
    madeAt: held?.madeAt ?? now.toISOString(),
    updatedAt: now.toISOString(),
  };
  await cardsCollection(db).doc(card.id).set(card);
  return card;
}

/** An owner takes the card down; its address stops answering at once. */
export async function removeCard(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
): Promise<void> {
  if (!projectCardsOpen()) {
    throw closed();
  }
  authorize(grant, await loadProject(db, projectId), "publish");
  const held = await cardsCollection(db)
    .where("projectId", "==", projectId)
    .get();
  await Promise.all(held.docs.map((doc) => doc.ref.delete()));
}

function quietDays(m: ProjectMeasures): number[] {
  const days = m.days.map(() => 0);
  for (const stretch of m.quiet) {
    for (let d = stretch.start; d < stretch.start + stretch.days; d += 1) {
      if (d >= 0 && d < days.length) {
        days[d] = 1;
      }
    }
  }
  return days;
}

/** One chart's figure and numbers, and nothing the other charts read. */
export function cardChart(key: CardChartKey, m: ProjectMeasures): CardChart {
  const name = CHART_NAMES[key];
  switch (key) {
    case "days":
      return {
        key,
        name,
        figure: `${m.daysWorked} of the last 28 days had progress`,
        series: m.days,
      };
    case "pace": {
      const pace = m.pace.at(-1) ?? null;
      return {
        key,
        name,
        figure:
          pace === null
            ? "Not enough days yet"
            : `${pace.toFixed(2)}× its usual pace`,
        series: m.pace,
      };
    }
    case "quiet":
      return {
        key,
        name,
        figure:
          m.longestQuiet === null
            ? "Nothing yet"
            : `Longest quiet stretch: ${m.longestQuiet} days`,
        series: quietDays(m),
      };
    case "happened": {
      const live = m.happened.reduce((total, w) => total + w.live, 0);
      return {
        key,
        name,
        figure: `${live} ${live === 1 ? "day" : "days"} something went live`,
        series: m.happened.map((w) => w.live),
      };
    }
    case "sessions": {
      const total = m.sessions.reduce((a, b) => a + b, 0);
      return {
        key,
        name,
        figure: `${total} work ${total === 1 ? "session" : "sessions"}`,
        series: m.sessions,
      };
    }
    case "when":
      return {
        key,
        name,
        figure:
          m.busiestHour === null
            ? "Nothing yet"
            : `Busiest at ${m.busiestHour}:00, Buffalo time`,
        series: m.when.map((day) => day.reduce((a, b) => a + b, 0)),
      };
  }
}

function ownerOf(project: RecordProject): string | null {
  return (
    project.memberIds.find((uid) => project.members[uid] === "owner") ?? null
  );
}

/**
 * The card anyone with its address sees: null when the gate is off, the card
 * is gone, or its project is. Stage and charts count only sources the owners
 * let count publicly.
 */
export async function readPublicCard(
  db: Firestore,
  cardId: string,
  now: Date,
): Promise<PublicCard | null> {
  if (!projectCardsOpen() || !cardIdSchema.safeParse(cardId).success) {
    return null;
  }
  const snap = await cardsCollection(db).doc(cardId).get();
  const card = snap.exists
    ? storedCardSchema.safeParse(snap.data()).data
    : undefined;
  if (!card) {
    return null;
  }
  const project = await loadProject(db, card.projectId).catch(() => null);
  const owner = project ? ownerOf(project) : null;
  if (!project || !owner || project.status === "archived") {
    return null;
  }
  const grant = systemGrant(CARD_JOB, owner);
  const [brief, readings] = await Promise.all([
    readBrief(db, grant, project.id, now),
    readProjectReadings(db, grant, project.id, now),
  ]);
  return {
    name: project.name,
    line: card.line,
    stage: brief.state.publicStage,
    from: readings.from,
    charts: card.charts.map((key) => cardChart(key, readings.measures)),
  };
}

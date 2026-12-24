import "server-only";

import { createHash, randomBytes } from "node:crypto";

import type { DocumentData, Firestore } from "firebase-admin/firestore";

import {
  employerReadLinkSchema,
  READ_LINK_DAYS,
  type EmployerReadLink,
  type ReadQuestion,
} from "./employerRead";

import {
  isFreshAnswer,
  type EmployerAnswer,
  type PublishedAnswer,
} from "@/organizationRecord/employerAnswer";
import { EMPLOYER_READS_COLLECTION } from "@/organizationRecord/storagePaths";
import { adminDb } from "@/services/firebaseAdmin";

// employerReads/{sha256(token)}   one private link: who it went to, what it asks, what they published

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/u;
const ID_PATTERN = /^[0-9a-f]{64}$/u;

const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export const isEmployerReadToken = (value: string): boolean =>
  TOKEN_PATTERN.test(value);

/** The path an employer opens. The token is the whole secret. */
export const employerReadPath = (token: string): string => `/ask/${token}`;

export interface CreateEmployerReadInput {
  readonly organizationId: string;
  readonly organizationSlug: string;
  readonly organizationName: string;
  readonly siteDomain: string | null;
  readonly recipientEmail: string;
  readonly createdBy: string;
  readonly questions: readonly ReadQuestion[];
  readonly now?: Date;
}

export interface StoredEmployerRead {
  /** The document id: a hash of the token, safe to show an operator. */
  readonly id: string;
  readonly link: EmployerReadLink;
}

export type PublishOutcome =
  | {
      readonly kind: "saved";
      /** The link's id: a hash of its token. */
      readonly id: string;
      readonly link: EmployerReadLink;
      /** Questions whose answer is new or changed with this publish. */
      readonly changed: readonly ReadQuestion[];
    }
  | { readonly kind: "closed" };

export interface EmployerReadStore {
  create(
    input: CreateEmployerReadInput,
  ): Promise<{ token: string; link: EmployerReadLink }>;
  /** The link while it is open: not revoked, not expired. `touch` notes the first time it was opened. */
  open(
    token: string,
    options?: { now?: Date; touch?: boolean },
  ): Promise<EmployerReadLink | null>;
  /**
   * Makes what is public match `answers` for the roles it names: an answer
   * publishes (keeping its date when unchanged) and null withdraws. Roles it
   * does not name are left as they were; roles the link never asked about are
   * ignored.
   */
  publish(
    token: string,
    answers: Readonly<Record<string, EmployerAnswer | null>>,
    now?: Date,
  ): Promise<PublishOutcome>;
  /**
   * Stops a link by its id. Returns its Organization's id, so the answers it
   * gave can be taken back from the roles (`adjustments.withdrawLinkAnswers`),
   * or null when no open link has that id.
   */
  revoke(id: string, now?: Date): Promise<string | null>;
  /** Fresh published answers, newest per role, from links not revoked. */
  publicAnswers(
    organizationId: string,
    now?: Date,
  ): Promise<ReadonlyMap<string, PublishedAnswer>>;
  /** Whose jobs a link was about, open or not: "stop" works on an old email. */
  about(
    token: string,
  ): Promise<{ organizationId: string; organizationName: string } | null>;
  /** The newest links across every Organization, for the operator. */
  recent(limit?: number): Promise<readonly StoredEmployerRead[]>;
  /** One Organization's links that still open: not revoked, not expired. */
  openFor(
    organizationId: string,
    now?: Date,
  ): Promise<readonly EmployerReadLink[]>;
}

function isOpen(link: EmployerReadLink, now: Date): boolean {
  return link.revokedAt === null && Date.parse(link.expiresAt) > now.getTime();
}

function parseLink(data: DocumentData | undefined): EmployerReadLink | null {
  const parsed = employerReadLinkSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export function createEmployerReadStore(
  db: Firestore = adminDb,
): EmployerReadStore {
  const collection = () => db.collection(EMPLOYER_READS_COLLECTION);
  const ref = (token: string) => collection().doc(digest(token));

  return {
    async create(input) {
      const now = input.now ?? new Date();
      const token = randomBytes(32).toString("base64url");
      const link = employerReadLinkSchema.parse({
        schemaVersion: 1,
        organizationId: input.organizationId,
        organizationSlug: input.organizationSlug,
        organizationName: input.organizationName,
        siteDomain: input.siteDomain,
        recipientEmail: input.recipientEmail.trim().toLowerCase(),
        createdBy: input.createdBy,
        createdAt: now.toISOString(),
        expiresAt: new Date(
          now.getTime() + READ_LINK_DAYS * 86_400_000,
        ).toISOString(),
        revokedAt: null,
        firstOpenedAt: null,
        questions: input.questions,
        published: {},
        lastPublishedAt: null,
      });
      const document = ref(token);
      await db.runTransaction((transaction) => {
        transaction.create(document, link);
        return Promise.resolve();
      });
      return { token, link };
    },

    async open(token, options = {}) {
      if (!isEmployerReadToken(token)) {
        return null;
      }
      const now = options.now ?? new Date();
      const document = ref(token);
      const snapshot = await document.get();
      const link = snapshot.exists ? parseLink(snapshot.data()) : null;
      if (!link || !isOpen(link, now)) {
        return null;
      }
      if (options.touch && link.firstOpenedAt === null) {
        const opened = { ...link, firstOpenedAt: now.toISOString() };
        await document.set(opened);
        return opened;
      }
      return link;
    },

    async about(token) {
      if (!isEmployerReadToken(token)) {
        return null;
      }
      const snapshot = await ref(token).get();
      const link = snapshot.exists ? parseLink(snapshot.data()) : null;
      return (
        link && {
          organizationId: link.organizationId,
          organizationName: link.organizationName,
        }
      );
    },

    async publish(token, answers, now = new Date()) {
      if (!isEmployerReadToken(token)) {
        return { kind: "closed" };
      }
      const document = ref(token);
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(document);
        const link = snapshot.exists ? parseLink(snapshot.data()) : null;
        if (!link || !isOpen(link, now)) {
          return { kind: "closed" } as const;
        }
        const asked = new Map(
          link.questions.map((question) => [question.key, question]),
        );
        const published = { ...link.published };
        const changed: ReadQuestion[] = [];
        for (const [key, answer] of Object.entries(answers)) {
          const question = asked.get(key);
          if (!question) {
            continue;
          }
          const before = published[key];
          if (answer === null) {
            delete published[key];
          } else if (before?.answer !== answer) {
            published[key] = { answer, at: now.toISOString() };
            changed.push(question);
          }
        }
        const next = employerReadLinkSchema.parse({
          ...link,
          published,
          lastPublishedAt:
            changed.length > 0 ? now.toISOString() : link.lastPublishedAt,
        });
        transaction.set(document, next);
        return {
          kind: "saved",
          id: document.id,
          link: next,
          changed,
        } as const;
      });
    },

    async revoke(id, now = new Date()) {
      if (!ID_PATTERN.test(id)) {
        return null;
      }
      const document = collection().doc(id);
      return db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(document);
        const link = snapshot.exists ? parseLink(snapshot.data()) : null;
        if (!link || link.revokedAt !== null) {
          return null;
        }
        transaction.set(document, { ...link, revokedAt: now.toISOString() });
        return link.organizationId;
      });
    },

    async publicAnswers(organizationId, now = new Date()) {
      const snapshot = await collection()
        .where("organizationId", "==", organizationId)
        .get();
      const shown = new Map<string, PublishedAnswer>();
      for (const document of snapshot.docs) {
        const link = parseLink(document.data());
        // A revoked link withdraws what it said; an expired one keeps its dated answers.
        if (!link || link.revokedAt !== null) {
          continue;
        }
        for (const [key, published] of Object.entries(link.published)) {
          const known = shown.get(key);
          if (
            isFreshAnswer(published.at, now.getTime()) &&
            (!known || Date.parse(published.at) > Date.parse(known.at))
          ) {
            shown.set(key, published);
          }
        }
      }
      return shown;
    },

    async openFor(organizationId, now = new Date()) {
      const snapshot = await collection()
        .where("organizationId", "==", organizationId)
        .get();
      return snapshot.docs.flatMap((document) => {
        const link = parseLink(document.data());
        return link && isOpen(link, now) ? [link] : [];
      });
    },

    async recent(limit = 50) {
      const snapshot = await collection()
        .orderBy("createdAt", "desc")
        .limit(limit)
        .get();
      return snapshot.docs.flatMap((document) => {
        const link = parseLink(document.data());
        return link ? [{ id: document.id, link }] : [];
      });
    },
  };
}

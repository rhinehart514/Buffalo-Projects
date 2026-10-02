import "server-only";
import { createHash, randomUUID } from "node:crypto";

import { TypeSafeClient } from "@typesafe-ai/sdk";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";


import { retrieveCandidates, type Candidate } from "./candidates";
import {
  type Assessment,
  AssessmentSchema,
  assessmentOrder,
  rankCandidates,
  RANKING_VERSION,
  SEARCH_MODEL,
} from "./jev-ranking";
import type { IndexedPerson, Manifest, SearchResult } from "./types";

import { adminDb } from "@/services/firebaseAdmin";
export class SearchError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
const cacheSchema = z.object({
  assessments: z.array(AssessmentSchema).max(40),
});
export type RankPeople = (
  query: string,
  candidates: Candidate[],
) => Promise<Assessment[]>;

/** Jev ranks the candidates; a missing key refuses instead of guessing. */
async function rankWithJev(query: string, candidates: Candidate[]) {
  if (!process.env["TYPESAFE_API_KEY"]) {
    throw new SearchError("JEV is not configured. Choose Keyword search.", 503);
  }
  const client = new TypeSafeClient({
    logLevel: "off",
    timeout: 10_000,
    retry: { maxRetries: 0 },
  });
  return rankCandidates(query, candidates, (request) =>
    client.systemOne(request),
  );
}

export type RelevantPeople = ReturnType<typeof createRelevanceSearch>;

/** JEV search with a shared per-snapshot cache and hourly spending limits. */
export function createRelevanceSearch(
  database: Firestore = adminDb,
  rank: RankPeople = rankWithJev,
) {
  return async function relevantPeople(
    index: IndexedPerson[],
    manifest: Manifest,
    query: string,
    collector: string,
    page: number,
    session: string,
  ): Promise<SearchResult> {
    const { candidates, total } = retrieveCandidates(index, query, collector);
    const snapshot = {
      version: manifest.version,
      createdAt: manifest.createdAt,
      counts: manifest.counts,
      collectors: manifest.collectors,
    };
    if (!candidates.length) {
      return {
        people: [],
        total: 0,
        page: 1,
        pageSize: 30,
        snapshot,
        ranking: {
          model: SEARCH_MODEL,
          candidateCount: 0,
          reviewed: 0,
          cached: false,
        },
      };
    }
    const key = createHash("sha256")
      .update(
        JSON.stringify([
          RANKING_VERSION,
          SEARCH_MODEL,
          manifest.version,
          query,
          collector,
        ]),
      )
      .digest("hex");
    const ref = database.collection("communityCommonsSearches").doc(key);
    const owner = randomUUID();
    const now = Date.now();
    const window = Math.floor(now / 3_600_000);
    const limitId = createHash("sha256").update(session).digest("hex");
    const limits = [
      database.collection("communityCommonsSearchLimits").doc(limitId),
      database.collection("communityCommonsSearchLimits").doc("global"),
    ];
    const cache = await database.runTransaction(async (tx) => {
      const [record, ...limitDocs] = await tx.getAll(ref, ...limits);
      if (record?.get("status") === "complete") {
        return cacheSchema.parse(record.data());
      }
      if (Number(record?.get("leaseUntil") ?? 0) > now) {
        throw new SearchError(
          "This search is being assessed. Try again in a moment.",
          409,
        );
      }
      const counts = limitDocs.map((doc) =>
        doc.get("window") === window ? Number(doc.get("count") ?? 0) : 0,
      );
      if (counts[0]! >= 20 || counts[1]! >= 100) {
        throw new SearchError(
          "JEV search has reached its hourly limit. Use Keyword search or try later.",
          429,
        );
      }
      limits.forEach((limit, i) =>
        tx.set(limit, { window, count: counts[i]! + 1 }),
      );
      tx.set(ref, {
        status: "pending",
        owner,
        leaseUntil: now + 60_000,
        version: manifest.version,
      });
      return null;
    });
    let assessments = cache?.assessments;
    if (!assessments) {
      try {
        assessments = await rank(query, candidates);
        await database.runTransaction(async (tx) => {
          const current = await tx.get(ref);
          if (current.get("owner") !== owner) {
            throw new SearchError("Search lease expired. Please retry.", 409);
          }
          tx.set(ref, {
            status: "complete",
            assessments,
            version: manifest.version,
            model: SEARCH_MODEL,
            createdAt: new Date(),
          });
        });
      } catch (error) {
        await database.runTransaction(async (tx) => {
          const current = await tx.get(ref);
          if (current.get("owner") === owner) {
            tx.delete(ref);
          }
        });
        if (error instanceof SearchError) {
          throw error;
        }
        throw new SearchError(
          "JEV could not assess this search. Retry or choose Keyword search.",
          503,
        );
      }
    }
    const byId = new Map(
      candidates.map((candidate) => [candidate.person.id, candidate]),
    );
    const sorted = [...assessments].sort(assessmentOrder);
    const safePage = Math.min(page, Math.max(1, Math.ceil(sorted.length / 30)));
    const people = sorted
      .slice((safePage - 1) * 30, safePage * 30)
      .map((assessment) => {
        const candidate = byId.get(assessment.id);
        if (!candidate) {
          throw new Error("Invalid cached candidate");
        }
        const { searchFields: _fields, ...person } = candidate.person;
        return {
          ...person,
          matchedFields: candidate.matchedFields,
          assessment: {
            ...assessment,
            excerpt:
              assessment.field === "none"
                ? ""
                : (candidate.person.searchFields[assessment.field] ?? "").slice(
                    0,
                    220,
                  ),
          },
        };
      });
    return {
      people,
      total: sorted.length,
      page: safePage,
      pageSize: 30,
      snapshot,
      ranking: {
        model: SEARCH_MODEL,
        candidateCount: total,
        reviewed: sorted.length,
        cached: cache !== null,
      },
    };
  };
}

import "server-only";

import { createHash } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";

import type { OrganizationGrantV1 } from "./contracts";
import { invalidateOrganizationPublicReads } from "./invalidation";
import { isOrganizationGrantActive } from "./policy";
import { parseGrantSnapshot } from "./repository";
import {
  ORGANIZATION_GRANTS_SUBCOLLECTION,
  ORGANIZATIONS_COLLECTION,
} from "./storagePaths";

import { adminDb } from "@/services/firebaseAdmin";

/**
 * The issuer an Organization's team signs its grants with (ADR 0006). Only
 * grants carrying it are taken back when someone leaves the team; a grant
 * that came some other way, such as an owner's own claim, is never touched.
 */
export function teamIssuer(teamId: string): string {
  return `team:${teamId}`;
}

/** One grant per team and person, so joining twice never makes two. */
function teamGrantId(teamId: string, uid: string): string {
  const digest = createHash("sha256")
    .update(`${teamId}:${uid}`)
    .digest("hex")
    .slice(0, 32);
  return `grant-team-${digest}`;
}

function grants(db: Firestore, organizationId: string) {
  return db
    .collection(ORGANIZATIONS_COLLECTION)
    .doc(organizationId)
    .collection(ORGANIZATION_GRANTS_SUBCOLLECTION);
}

/**
 * Someone joined the team that speaks for this Organization: they may now
 * work on its record as a steward. A person who already holds an active
 * grant (the claimant, or an owner) keeps it unchanged.
 */
export async function issueTeamGrant(
  {
    organizationId,
    teamId,
    uid,
  }: { organizationId: string; teamId: string; uid: string },
  { db = adminDb, now = new Date() }: { db?: Firestore; now?: Date } = {},
): Promise<"issued" | "held"> {
  const at = now.toISOString();
  const outcome = await db.runTransaction(async (tx) => {
    const existing = (await tx.get(grants(db, organizationId))).docs
      .map((snapshot) => parseGrantSnapshot(snapshot, organizationId))
      .filter((grant): grant is OrganizationGrantV1 => grant !== null);
    if (
      existing.some(
        (grant) =>
          grant.subjectId === uid &&
          grant.subjectKind === "person" &&
          isOrganizationGrantActive(grant, now),
      )
    ) {
      return "held" as const;
    }
    const id = teamGrantId(teamId, uid);
    const previous = existing.find((grant) => grant.id === id);
    const grant: OrganizationGrantV1 = {
      schemaVersion: 1,
      id,
      organizationId,
      subjectId: uid,
      subjectKind: "person",
      role: "steward",
      issuerId: teamIssuer(teamId),
      status: "active",
      effectiveAt: at,
      expiresAt: null,
      revokedAt: null,
      createdAt: previous?.createdAt ?? at,
      updatedAt: at,
      revision: (previous?.revision ?? -1) + 1,
    };
    tx.set(grants(db, organizationId).doc(id), grant);
    return "issued" as const;
  });
  if (outcome === "issued") {
    invalidateOrganizationPublicReads();
  }
  return outcome;
}

/** They left the team: the grant the team gave them goes with them. */
export async function revokeTeamGrant(
  {
    organizationId,
    teamId,
    uid,
  }: { organizationId: string; teamId: string; uid: string },
  { db = adminDb, now = new Date() }: { db?: Firestore; now?: Date } = {},
): Promise<"revoked" | "none"> {
  const ref = grants(db, organizationId).doc(teamGrantId(teamId, uid));
  const outcome = await db.runTransaction(async (tx) => {
    const grant = parseGrantSnapshot(await tx.get(ref), organizationId);
    if (
      !grant ||
      grant.status !== "active" ||
      grant.issuerId !== teamIssuer(teamId)
    ) {
      return "none" as const;
    }
    const at = now.toISOString();
    tx.set(ref, {
      ...grant,
      status: "revoked",
      revokedAt: at,
      updatedAt: at,
      revision: grant.revision + 1,
    });
    return "revoked" as const;
  });
  if (outcome === "revoked") {
    invalidateOrganizationPublicReads();
  }
  return outcome;
}

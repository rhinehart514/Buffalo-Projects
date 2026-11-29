import "server-only";
import type {
  DocumentData,
  DocumentSnapshot,
  Firestore,
} from "firebase-admin/firestore";
import { z } from "zod";

import { isProjectVisibleOnBuilderPage, projectDocument } from "./repository";

import {
  builderPrivacySchema,
  resolveBuilderPrivacy,
} from "@/domain/builderPrivacy";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { publicProfilesOpen } from "@/domain/publicProfiles";
const builderHandleSchema = z.object({ handle: z.string().min(1) });
export const projectCreditSourceSchema = z.object({
  title: z.string(),
  privacy: z.enum(["public", "private", "link", "encrypted"]),
  slug: z.string().nullish(),
  coOwnerIds: z.array(z.string()).optional(),
  ownerPageVisible: z.array(z.string()).optional(),
  ownerPageHidden: z.array(z.string()).optional(),
});

const ownerPrivacyFieldsSchema = z.object({
  privacy: builderPrivacySchema.optional().catch(undefined),
  profilePublic: z.boolean().optional().catch(undefined),
  showInDirectory: z.boolean().optional().catch(undefined),
});

export function publicCreditOwnerIsPublic(ownerData: DocumentData): boolean {
  const fields = ownerPrivacyFieldsSchema.safeParse(ownerData);
  return (
    publicProfilesOpen() &&
    fields.success &&
    resolveBuilderPrivacy(
      fields.data.privacy,
      fields.data.profilePublic === true,
    ) === "public"
  );
}

/**
 * Public and listed. An owner who opted out of the directory is not surfaced
 * on Organization pages either, even with a public profile.
 */
function ownerProfileIsPublicAndListed(ownerData: DocumentData): boolean {
  const fields = ownerPrivacyFieldsSchema.safeParse(ownerData);
  return (
    fields.success &&
    fields.data.showInDirectory !== false &&
    publicCreditOwnerIsPublic(ownerData)
  );
}

export interface PublicCreditProject {
  readonly path: string;
  /** The Project's title as it reads now, so a rename reaches every credit. */
  readonly title: string;
}

/**
 * The public path and current title of a Project whose credit may be shown. Readers that have
 * not already passed the profile's own visibility check (an Organization page)
 * also require the owner's profile to be public and listed in the directory,
 * so a link-only, private, or unlisted profile's work never surfaces there.
 * A Project its owner took off their own page shows no credit anywhere.
 */
export async function publicProjectCreditPath(
  database: Firestore,
  ownerId: string,
  projectId: string,
  audience: "directory" | "admitted-project",
  preloaded?: readonly [DocumentSnapshot, DocumentSnapshot],
): Promise<PublicCreditProject | null> {
  const [owner, project] =
    preloaded ??
    (await Promise.all([
      database.collection("builders").doc(ownerId).get(),
      projectDocument(ownerId, projectId, database).get(),
    ]));
  const ownerData = owner.data() ?? {};
  const handle = builderHandleSchema.safeParse(ownerData);
  const parsed = project.exists
    ? projectCreditSourceSchema.safeParse(project.data())
    : null;
  if (
    !owner.exists ||
    !handle.success ||
    isBuilderAccountDisabled(ownerData) ||
    (audience === "directory" && !ownerProfileIsPublicAndListed(ownerData)) ||
    !parsed?.success ||
    parsed.data.privacy !== "public" ||
    !isProjectVisibleOnBuilderPage(
      { ...parsed.data, builderId: ownerId },
      ownerId,
    )
  ) {
    return null;
  }
  return {
    path: `/b/${encodeURIComponent(handle.data.handle)}/${encodeURIComponent(
      parsed.data.slug || projectId,
    )}`,
    title: parsed.data.title,
  };
}

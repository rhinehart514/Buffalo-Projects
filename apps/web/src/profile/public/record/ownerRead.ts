import "server-only";

import { ownerFacts } from "./recordFacts";
import type { RecordFacts } from "./recordView";

import { readBackground } from "@/background/store";
import { getBuilder } from "@/builders/service";
import { resolveOwnerBuilderPreviewRecord } from "@/composition/publicBuilderReads";
import { admittedToProfilesBeta } from "@/domain/profilesBeta";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import type { NetworkSubject } from "@/lib/http/networkAuth";
import { readImportState } from "@/projectImport/store";
import { getSiteUrl } from "@/utils/env";
import { readWants } from "@/wants/store";

export interface OwnerReadDependencies {
  readonly getBuilder: typeof getBuilder;
  readonly readPreview: typeof resolveOwnerBuilderPreviewRecord;
  readonly readWants: typeof readWants;
  readonly readBackground: typeof readBackground;
  readonly readGrid: typeof readImportState;
  readonly profilesOpen: () => boolean;
}

const DEFAULT_DEPENDENCIES: OwnerReadDependencies = {
  getBuilder,
  readPreview: resolveOwnerBuilderPreviewRecord,
  readWants,
  readBackground,
  readGrid: readImportState,
  profilesOpen: publicProfilesOpen,
};

export type OwnerRead =
  | { readonly status: "owner"; readonly facts: RecordFacts }
  /** Not this person's page, or not let into the beta: read as a visitor. */
  | { readonly status: "visitor" }
  | { readonly status: "unavailable" };

/**
 * The owner's own page, decided on the server from the signed-in subject. It
 * answers only about the caller's own record: asked about any other handle it
 * says "visitor" and reads nothing, so it never reveals whether that handle
 * exists or is private.
 */
export async function readOwnerPage(
  subject: NetworkSubject,
  handle: string,
  dependencies: OwnerReadDependencies = DEFAULT_DEPENDENCIES,
): Promise<OwnerRead> {
  if (!admittedToProfilesBeta(subject)) {
    return { status: "visitor" };
  }
  const builder = await dependencies.getBuilder(subject.uid);
  if (!builder || builder.handle.toLowerCase() !== handle.toLowerCase()) {
    return { status: "visitor" };
  }
  const [preview, wants, background, grid] = await Promise.all([
    dependencies.readPreview({
      uid: subject.uid,
      handle: builder.handle,
      siteUrl: getSiteUrl(),
      includeHiddenVouches: true,
    }),
    dependencies.readWants(subject.uid),
    dependencies.readBackground(subject.uid),
    dependencies.readGrid(subject.uid).catch(() => null),
  ]);
  if (preview.status !== "found") {
    return { status: "unavailable" };
  }
  return {
    status: "owner",
    facts: ownerFacts({
      projection: preview.value,
      name: builder.name,
      oneLiner: builder.oneLiner ?? null,
      grid,
      wants,
      background,
      profilesOpen: dependencies.profilesOpen(),
    }),
  };
}

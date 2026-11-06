import { createHash } from "node:crypto";

import type { ProjectAuthority } from "@/projects/relationships";

/** Existing approvals use this exact unversioned title/currentAsk digest. */
export function outputSourceFingerprint(project: ProjectAuthority): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        title: project.title,
        currentAsk: project.currentAsk ?? "",
      }),
    )
    .digest("hex");
}

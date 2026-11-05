import { createHash } from "node:crypto";

import type { ProjectAuthority } from "@/projects/relationships";

// Existing approvals contain this unversioned digest. Its input must stay compatible until those records are migrated.
export function exhibitSourceFingerprint(project: ProjectAuthority): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        title: project.title,
        currentAsk: project.currentAsk ?? "",
      }),
    )
    .digest("hex");
}

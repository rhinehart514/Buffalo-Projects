import type { Metadata } from "next";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { ProfileShell } from "@/profile/ProfileShell";
import { ProjectRecordScreen } from "@/projectRecord/ui/ProjectRecordScreen";

export const metadata: Metadata = { title: "Project" };

/** /app/p/:id: one project, everything it holds, edited where it is read. */
export default async function ProjectRecordPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return (
    <ProfileShell publicOpen={publicProfilesOpen()}>
      <ProjectRecordScreen projectId={projectId} />
    </ProfileShell>
  );
}

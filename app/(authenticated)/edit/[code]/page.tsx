"use client";

import { useParams } from "next/navigation";

import { CohortGate } from "@/components/cohort/CohortGate";
import { WorkspaceEditor } from "@/components/workspace/layout/WorkspaceEditor";

export default function EditPage() {
  const params = useParams<{ code: string }>();
  const code = params.code;

  if (!code) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Invalid workspace code</p>
      </div>
    );
  }

  return (
    <CohortGate>
      <WorkspaceEditor workspaceId={code} />
    </CohortGate>
  );
}

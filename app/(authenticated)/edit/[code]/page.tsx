"use client";

import { useParams } from "next/navigation";

import { WorkspaceEditor } from "@/components/workspace/layout/WorkspaceEditor";

export default function EditPage() {
  const params = useParams<{ code: string }>();
  const code = params.code;

  if (!code) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090b]">
        <p className="text-sm text-white/40">Invalid workspace code</p>
      </div>
    );
  }

  return <WorkspaceEditor workspaceId={code} />;
}

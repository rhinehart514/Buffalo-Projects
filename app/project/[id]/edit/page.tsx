import type { Metadata } from "next";

import { WorkspaceEditor } from "@/components/workspace/WorkspaceEditor";

interface WorkspaceEditPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: WorkspaceEditPageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Edit Workspace • ${id} • Buffalo Projects`,
    description:
      "Edit your project canvas, evidence, updates, and structured comments inside Buffalo Projects Workspace.",
  };
}

export default async function WorkspaceEditPage({
  params,
}: WorkspaceEditPageProps) {
  const { id } = await params;
  return <WorkspaceEditor workspaceId={id} />;
}

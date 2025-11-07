import type { Metadata } from "next";

import { WorkspaceEditor } from "@/components/workspace/WorkspaceEditor";

interface ProjectWorkspacePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ProjectWorkspacePageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Project Workspace • ${id} • Buffalo Projects`,
    description:
      "Edit your project canvas, evidence, updates, and structured comments inside Buffalo Projects Workspace.",
  };
}

export default async function ProjectWorkspacePage({
  params,
}: ProjectWorkspacePageProps) {
  const { id } = await params;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
      <WorkspaceEditor workspaceId={id} />
    </div>
  );
}

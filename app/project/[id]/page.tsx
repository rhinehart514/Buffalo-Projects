import type { Metadata } from "next";

import { ProjectWorkspaceScreen } from "./ProjectWorkspaceScreen";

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
  return <ProjectWorkspaceScreen workspaceId={id} />;
}

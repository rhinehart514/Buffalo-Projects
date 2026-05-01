import { ProjectWorkspace } from "../../../components/ProjectWorkspace";

interface Props {
  params: Promise<{ projectId: string; section: string }>;
}

export default async function AppProjectSectionPage({ params }: Props) {
  const { projectId, section } = await params;
  return <ProjectWorkspace projectId={projectId} section={section} />;
}

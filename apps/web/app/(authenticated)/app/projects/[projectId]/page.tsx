import { ProjectWorkspace } from "../../components/ProjectWorkspace";

interface Props {
  params: Promise<{ projectId: string }>;
}

export default async function AppProjectPage({ params }: Props) {
  const { projectId } = await params;
  return <ProjectWorkspace projectId={projectId} section="overview" />;
}

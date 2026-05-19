import { ProjectDetailScreen } from "../projects/[projectId]/ProjectDetailScreen";

interface Props {
  params: Promise<{ projectId: string }>;
}

export default async function AppProjectPage({ params }: Props) {
  const { projectId } = await params;
  return <ProjectDetailScreen projectId={projectId} />;
}

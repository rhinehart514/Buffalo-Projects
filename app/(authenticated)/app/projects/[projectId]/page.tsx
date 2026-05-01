import { redirect } from "next/navigation";

interface Props {
  params: Promise<{ projectId: string }>;
}

export default async function AppProjectPage({ params }: Props) {
  const { projectId } = await params;
  redirect(`/app/projects/${projectId}/overview`);
}

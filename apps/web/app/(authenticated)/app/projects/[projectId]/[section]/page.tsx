import { redirect } from "next/navigation";

interface Props {
  params: Promise<{ projectId: string; section: string }>;
}

export default async function AppProjectSectionPage({ params }: Props) {
  const { projectId } = await params;
  redirect(`/app/${projectId}`);
}

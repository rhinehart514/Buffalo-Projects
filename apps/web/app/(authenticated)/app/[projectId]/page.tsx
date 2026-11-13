import { LegacyProjectRedirect } from "./LegacyProjectRedirect";

// The old project page by id, folded into /app/project/[owner]/[name].
export default async function LegacyProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return <LegacyProjectRedirect projectId={projectId} />;
}

import { redirect, notFound } from "next/navigation";

import { getBuilder } from "@/services/acceleratorService";
import { getProjectByShareToken } from "@/services/projectService";

interface Props {
  params: Promise<{ token: string }>;
}

/**
 * Share token redirect page.
 * Looks up the project by its share token and redirects to the builder's
 * project page with the token as a query parameter for access.
 */
export default async function ShareRedirectPage({ params }: Props) {
  const { token } = await params;

  const project = await getProjectByShareToken(token);
  if (!project) {
    notFound();
  }

  const builder = await getBuilder(project.builderId);
  if (!builder) {
    notFound();
  }

  redirect(`/b/${builder.handle}?token=${token}`);
}

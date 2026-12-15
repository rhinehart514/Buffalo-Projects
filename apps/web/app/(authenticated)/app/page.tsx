import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";

import { HomeLanding } from "./HomeLanding";
import { OwnPageRedirect } from "./OwnPageRedirect";

const projectParam = z.string().nullable().catch(null);

export const metadata: Metadata = { title: "Your projects" };

/**
 * /app: where signing in lands with nowhere else to go (and every old /app
 * address the middleware folds into it): Projects once you have a project,
 * Your week before that; one project with ?project=. ?add= carries an
 * address pasted before signing in to Projects.
 */
export default async function AppHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { project, add } = await searchParams;
  const one = projectParam.parse(project ?? null);
  if (!one) {
    const address = projectParam.parse(add ?? null);
    if (address) {
      redirect(`/projects?add=${encodeURIComponent(address)}`);
    }
    return <HomeLanding />;
  }
  return <OwnPageRedirect project={one} />;
}

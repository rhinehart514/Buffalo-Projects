import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";

import { OwnPageRedirect } from "./OwnPageRedirect";

const projectParam = z.string().nullable().catch(null);

export const metadata: Metadata = { title: "Your page" };

/**
 * /app: a builder's projects are their workspace, so /app (and every old
 * /app address the middleware folds into it) lands on /projects, or on one
 * project with ?project=.
 */
export default async function AppHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { project } = await searchParams;
  const one = projectParam.parse(project ?? null);
  if (!one) {
    redirect("/projects");
  }
  return <OwnPageRedirect project={one} />;
}

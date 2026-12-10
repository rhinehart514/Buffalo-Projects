import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";

import { OwnPageRedirect } from "./OwnPageRedirect";

const projectParam = z.string().nullable().catch(null);

export const metadata: Metadata = { title: "Your projects" };

/**
 * /app: a builder's projects are their workspace, so /app (and every old
 * /app address the middleware folds into it) lands on /projects, or on one
 * project with ?project=. ?add= carries an address pasted before signing in.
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
    redirect(
      address ? `/projects?add=${encodeURIComponent(address)}` : "/projects",
    );
  }
  return <OwnPageRedirect project={one} />;
}

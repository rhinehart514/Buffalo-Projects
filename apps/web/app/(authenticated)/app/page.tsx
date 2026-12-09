import type { Metadata } from "next";
import { z } from "zod";

import { OwnPageRedirect } from "./OwnPageRedirect";

const projectParam = z.string().nullable().catch(null);

export const metadata: Metadata = { title: "Your page" };

/**
 * /app: a builder's page is their workspace, so /app (and every old /app
 * address the middleware folds into it) lands on /b/{handle}, or on one
 * project with ?project=. ?add= carries an address pasted before signing in.
 */
export default async function AppHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { project, add } = await searchParams;
  return (
    <OwnPageRedirect
      project={projectParam.parse(project ?? null)}
      add={projectParam.parse(add ?? null)}
    />
  );
}

import type { Metadata } from "next";
import { cookies } from "next/headers";

import { Projects } from "./ProjectsDoor";

import { canvasFonts } from "@/fonts/funnel";
import { publicPageMetadata } from "@/lib/publicPages";

export const metadata: Metadata = publicPageMetadata({
  title: "Start a project",
  description:
    "One sentence starts a project. It stays private until you share it, measured from the sources you connect.",
  path: "/projects",
});

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** The session cookie's hint, until the browser's own auth has read. */
async function hintedSignedIn(): Promise<boolean> {
  const jar = await cookies();
  if (jar.get("buffalo-auth")?.value === "1") {
    return true;
  }
  return (jar.get("__session")?.value.length ?? 0) > 20;
}

/**
 * Projects. Signed in, the home: one table of every project you're on, each
 * column a chart read from its connected sources. Signed out, one question
 * and the way to keep the answer.
 */
export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 500) ?? "";
  return (
    <div className={canvasFonts}>
      <Projects
        hinted={await hintedSignedIn()}
        start={first(params["start"])}
        keep={first(params["keep"])}
        add={first(params["add"])}
      />
    </div>
  );
}

import type { Metadata } from "next";
import { cookies } from "next/headers";

import { Projects } from "./ProjectsDoor";

import { wantsOf } from "@/builders/wants";
import { headingOf, readFacts } from "@/funding/routeLink";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { publicPageMetadata } from "@/lib/publicPages";
import { SITE_SHARE_IMAGE } from "@/lib/shareImage";
import { resolveListing } from "@/listings/resolve";
import { aroundBuffalo } from "@/profile/projects/around";
import { SourcesHome } from "@/profile/sources/SourcesHome";
import { picksOf } from "@/projectRecord/added";
import { signInOutcomeSchema } from "@/projectRecord/connectors/signInOutcome";
import { bringList } from "@/projectRecord/repoName";
import { readPublicCounts } from "@/queries/readPublicCounts";
import { todayIso } from "@/time/buffaloDate";

const DESCRIPTION =
  "One sentence starts a project, or your agent names your repositories and their last twelve weeks are checked on GitHub. Private until you share it.";

export const metadata: Metadata = publicPageMetadata({
  title: "Start a project",
  description: DESCRIPTION,
  path: PROJECTS_PATH,
  // Without its own preview a shared link shows the home page's title and URL.
  share: {
    title: "Start a project | Buffalo Projects",
    description: DESCRIPTION,
    image: SITE_SHARE_IMAGE,
    locale: "en_US",
  },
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
 * column a chart read from its connected sources. Signed out, the door: one
 * line to give your agent, or a repository or an idea typed here. With
 * `bring=owner/name,…` (the link an agent hands back), the reading of those
 * repositories, kept only when the person chooses; with `idea=<words>`, a
 * sentence at where it's going; `heading` and `facts`
 * carry where they said it's going and what they answered, so the route
 * survives sign-in and an agent's link opens the same one. `with=/jobs/a`
 * carries the pages picked on the way in, read again here so the door names
 * only what its source still lists. `view=sources` is the Sources tab: what
 * each project reads; `connect=stripe&project=<id>` on it is the link an
 * agent hands its person to finish connecting a source, and `done` how a
 * sign-in at Square went.
 */
export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) =>
    (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 500) ?? "";
  if (first(params["view"]) === "sources") {
    const connector = first(params["connect"]);
    const projectId = first(params["project"]);
    const done = signInOutcomeSchema.safeParse(first(params["done"])).data;
    return (
      <SourcesHome
        ask={
          connector && /^[A-Za-z0-9_-]{1,128}$/u.test(projectId)
            ? { connector, projectId }
            : null
        }
        signedIn={done ?? null}
      />
    );
  }
  const picked = picksOf(
    // Past `first`'s 500 characters: twelve addresses run longer.
    [params["with"]].flat()[0]?.slice(0, 4000) ?? "",
  );
  const listed = await resolveListing(picked, new Date());
  return (
    <div>
      <Projects
        picks={picked.flatMap((path) => listed.get(path) ?? [])}
        hinted={await hintedSignedIn()}
        bring={bringList(first(params["bring"]))}
        idea={first(params["idea"])}
        heading={headingOf(first(params["heading"]))}
        facts={readFacts(first(params["facts"]))}
        around={{
          ...aroundBuffalo(),
          jobs: (await readPublicCounts()).jobs.count,
        }}
        wants={wantsOf(first(params["want"]))}
        today={todayIso()}
        start={first(params["start"])}
        keep={first(params["keep"])}
        add={first(params["add"])}
      />
    </div>
  );
}

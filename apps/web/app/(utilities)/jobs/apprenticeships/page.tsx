import type { Metadata } from "next";

import { getJobRoles } from "../_lib/roles";

import { tradePay } from "@/citations/live";
import { Link } from "@/components/common/Link";
import {
  IndexGroup,
  IndexNote,
  IndexPage,
  IndexRow,
} from "@/components/patterns/IndexPage";
import { counted } from "@/lib/counted";
import { BUFFALO_PROJECTS_ORGANIZATION, breadcrumbList } from "@/lib/jsonLd";
import { publicPageMetadata, publicPageUrl } from "@/lib/publicPages";
import { todayIso } from "@/time/buffaloDate";
import {
  APPRENTICESHIPS_PATH,
  listApprenticeships,
  trainingCheckedAt,
  type ApplicationState,
  type Apprenticeship,
} from "@/training/catalog";
import { applicationsLine, opensAgainLine } from "@/training/display";

/** Windows open and close by the day, so the list is rebuilt each hour. */
export const revalidate = 3600;

const TITLE = "Apprenticeships in Buffalo";

export function generateMetadata(): Metadata {
  const open = listApprenticeships().filter(
    ({ applications }) => applications.state === "open",
  );
  return publicPageMetadata({
    title: {
      absolute: `Apprenticeships in Buffalo, NY: ${open.length} taking applications now`,
    },
    description:
      "Which union apprenticeships around Buffalo take applications now, which open next, how to apply, how many places there are and what each trade earns here.",
    path: APPRENTICESHIPS_PATH,
  });
}

const GROUPS: readonly {
  readonly state: ApplicationState;
  readonly title: string;
}[] = [
  { state: "open", title: "Taking applications now" },
  { state: "later", title: "Opening next" },
  { state: "closed", title: "Closed for now" },
];

interface TradePage {
  readonly path: string;
  readonly title: string;
  readonly openings: number;
}

/**
 * What one trade earns, and its open jobs. A program can cover trades that pay
 * differently, so each figure names the trade it is about.
 */
function TradeLine({
  slug,
  page,
}: {
  slug: string;
  /** The trade's own page, when it has job openings today. */
  page: TradePage | undefined;
}) {
  const pay = tradePay(slug);
  const title = pay?.title ?? page?.title;
  if (!title) {
    return null;
  }
  return (
    <span>
      {title}
      {pay ? `: $${pay.medianWage.toLocaleString("en-US")} median pay` : null}
      {page ? (
        <>
          {" · "}
          <Link href={page.path}>{counted(page.openings, "open job")}</Link>
        </>
      ) : null}
    </span>
  );
}

/** One apprenticeship: where it stands, how to apply, and what each trade earns. */
function ApprenticeshipRow({
  program,
  pages,
  today,
}: {
  program: Apprenticeship;
  pages: ReadonlyMap<string, TradePage>;
  today: string;
}) {
  const { window } = program.applications;
  const who = program.facts.find(({ field }) => field === "who");
  return (
    <IndexRow
      href={window.url}
      title={program.name}
      meta={[program.provider, ...program.towns, window.places]
        .filter(Boolean)
        .join(" · ")}
      detail={[window.how, who?.text, opensAgainLine(program, today)]
        .filter(Boolean)
        .join(" ")}
      side={<span>{applicationsLine(program, today)}</span>}
      extra={program.trades.map((slug) => (
        <TradeLine key={slug} slug={slug} page={pages.get(slug)} />
      ))}
    />
  );
}

export default async function ApprenticeshipsPage() {
  const today = todayIso();
  const listed = listApprenticeships(today);
  const { roles } = await getJobRoles();
  const pages = new Map<string, TradePage>(
    roles.map((role) => [role.slug, role]),
  );
  const groups = GROUPS.map((group) => ({
    ...group,
    programs: listed.filter(
      ({ applications }) => applications.state === group.state,
    ),
  })).filter(({ programs }) => programs.length > 0);
  const pageUrl = publicPageUrl(APPRENTICESHIPS_PATH);
  const checkedAt = trainingCheckedAt(listed);
  return (
    <IndexPage
      crumbs={[{ label: "Jobs", href: "/jobs" }]}
      title={TITLE}
      summary="Learn a trade and get paid while you do. Who is taking applications now, who opens next, and what the trade earns here."
      stamp={{ from: "New York State’s notices", checkedAt }}
      jump={groups.map(({ state, title, programs }) => ({
        id: state,
        label: title,
        count: programs.length,
      }))}
      structuredData={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            "@id": `${pageUrl}#page`,
            url: pageUrl,
            name: TITLE,
            publisher: BUFFALO_PROJECTS_ORGANIZATION,
            dateModified: checkedAt ?? undefined,
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: listed.length,
              itemListElement: listed.map((program, index) => ({
                "@type": "ListItem",
                position: index + 1,
                url: program.url,
                name: `${program.name} apprenticeship, ${program.provider}`,
              })),
            },
          },
          breadcrumbList([
            { name: "Buffalo and WNY jobs", url: publicPageUrl("/jobs") },
            { name: TITLE, url: pageUrl },
          ]),
        ],
      }}
      more={
        <>
          <IndexNote>
            New York State posts a notice each time a registered apprenticeship
            takes applications. We read the ones for Western New York and put
            them side by side; each row opens its notice, which has the full
            requirements. Median pay is the yearly wage the state reports for
            everyone in that trade in Western New York, not what an apprentice
            starts at.
          </IndexNote>
          <IndexNote>
            Would you rather take a class? The pages for{" "}
            <Link href="/jobs/role">each kind of work</Link> list local schools
            and paid training. Your agent can search all of it through the{" "}
            <Link href="/developers">Buffalo Projects MCP server</Link>.
          </IndexNote>
        </>
      }
    >
      {groups.map(({ state, title, programs }) => (
        <IndexGroup
          key={state}
          id={state}
          title={title}
          count={programs.length}
          visible={programs.length}
          rows={programs.map((program) => (
            <ApprenticeshipRow
              key={program.id}
              program={program}
              pages={pages}
              today={today}
            />
          ))}
        />
      ))}
    </IndexPage>
  );
}

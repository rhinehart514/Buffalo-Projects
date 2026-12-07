import type { Metadata } from "next";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { cache } from "react";

import styles from "./Builders.module.css";
import { peekAsk } from "./peekAsk";
import { peekBuilder } from "./peekBuilder";
import {
  BUILDERS_PATH,
  asksViewHref,
  builderViewHref,
  readBuilderView,
  type BuilderView,
} from "./views";
import { WayIn } from "./WayIn";

import { Link } from "@/components/common/Link";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { Empty } from "@/components/patterns/Empty";
import {
  Grid,
  type GridColumn,
  type GridRow,
} from "@/components/patterns/Grid";
import { IndexPage } from "@/components/patterns/IndexPage";
import { ASKS_PARAMS } from "@/components/public/asksIndex";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { Input } from "@/components/ui/Input";
import { Thumb } from "@/components/ui/Thumb";
import {
  type PublicBuilderDirectoryEntry,
  listPublicBuilderDirectory,
} from "@/composition/publicBuilderDirectory";
import { profilesBetaOpen } from "@/domain/profilesBeta";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { collectionPageJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { initials } from "@/profile/modelShared";
import type { PublicAsk } from "@/projectAsks/core";
import {
  readAsksParams,
  type AsksSearchParams,
} from "@/projectAsks/indexParams";
import { listPublicAsks } from "@/projectAsks/service";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";
import { logger } from "@/utils/logger";

const DESCRIPTION =
  "Buffalo builders who chose to publish their work: what they are making, the projects they show, and their open asks.";

type DirectoryRead =
  | {
      readonly status: "ready";
      readonly entries: PublicBuilderDirectoryEntry[];
    }
  | { readonly status: "unavailable" };

// One read per request serves both the metadata and the page body.
const readDirectory = cache(async (): Promise<DirectoryRead> => {
  try {
    return { status: "ready", entries: await listPublicBuilderDirectory() };
  } catch (error) {
    logger.error("Public builder directory read failed:", error);
    return { status: "unavailable" };
  }
});

type AskPage = Awaited<ReturnType<typeof listPublicAsks>>;

async function readAsks(
  cursor: string | null,
  query: string,
): Promise<AskPage | null> {
  try {
    return await listPublicAsks(cursor, query);
  } catch (error) {
    logger.error("Open asks read failed on the builders page:", error);
    return null;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const directory = await readDirectory();
  const listed = directory.status === "ready" && directory.entries.length > 0;
  const metadata: Metadata = publicPageMetadata({
    title: { absolute: "Builders in Buffalo | Buffalo Projects" },
    description: DESCRIPTION,
    path: BUILDERS_PATH,
    alternates: {
      types: { "application/feed+json": "/feeds/asks.json" },
    },
  });
  if (!listed) {
    // An empty or unreadable directory is not worth indexing yet.
    metadata.robots = { index: false, follow: true };
  }
  return metadata;
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

type BuilderColumn = "name" | "what" | "projects" | "active";

// Counts never order people, so only the name and the date sort.
const BUILDER_COLUMNS: readonly GridColumn<BuilderColumn>[] = [
  {
    key: "name",
    header: "Builder",
    width: "lg",
    sortable: true,
    phone: "title",
  },
  { key: "what", header: "What they make", width: "fill" },
  { key: "projects", header: "Projects", width: "lg", hideBelow: "md" },
  {
    key: "active",
    header: "Last active",
    width: "sm",
    sortable: true,
    sortFirst: "desc",
    phone: "side",
  },
];

/**
 * Their projects as small thumbs, each its site's mark or its letter, then
 * the first one's name; a count only when there are more than it shows.
 */
function ProjectsCell({ entry }: { entry: PublicBuilderDirectoryEntry }) {
  const [first] = entry.projects;
  if (!first) {
    return null;
  }
  const more = entry.visibleProjectCount - 1;
  return (
    <span className={styles["projects"]}>
      <span className={styles["thumbs"]} aria-hidden="true">
        {entry.projects.map((project) => {
          const site = entry.projectSites[project.id];
          return (
            <Thumb
              key={project.id}
              name={project.title}
              size="cover"
              mark={
                site
                  ? `/api/project-import/icon?host=${encodeURIComponent(site)}`
                  : null
              }
            />
          );
        })}
      </span>
      <span className={styles["projectName"]}>{first.title}</span>
      {more > 0 ? <span className={styles["more"]}>+{more}</span> : null}
    </span>
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** When they last worked on their record: today, a few days ago, else the day. */
function activeLabel(at: Date, now: Date = new Date()): string {
  const days = Math.round(
    (Date.parse(`${todayIso(now)}T12:00:00Z`) -
      Date.parse(`${todayIso(at)}T12:00:00Z`)) /
      DAY_MS,
  );
  if (days <= 0) {
    return "Today";
  }
  if (days === 1) {
    return "Yesterday";
  }
  if (days < 7) {
    return `${days} days ago`;
  }
  return formatBuffaloDate(at.toISOString(), {
    month: "short",
    year: days > 300 ? "numeric" : undefined,
  });
}

function builderRow(
  entry: PublicBuilderDirectoryEntry,
): GridRow<BuilderColumn> {
  const href = `/b/${encodeURIComponent(entry.handle)}`;
  const active = entry.lastActiveAt;
  return {
    id: entry.handle,
    label: entry.name,
    href,
    pictures: {
      name: (
        <Face
          size={24}
          person={{
            name: entry.name,
            initials: initials(entry.name),
            photo: entry.avatarUrl,
          }}
        />
      ),
    },
    cells: {
      name: (
        <>
          <Link href={href}>{entry.name}</Link>
          <span className={styles["handle"]}> @{entry.handle}</span>
        </>
      ),
      what: entry.oneLiner ?? "",
      projects: <ProjectsCell entry={entry} />,
      active: active ? activeLabel(active) : "",
    },
    sort: { name: entry.name, active: active?.toISOString() ?? null },
  };
}

type AskColumn = "ask" | "kind" | "until";

const ASK_COLUMNS: readonly GridColumn<AskColumn>[] = [
  { key: "ask", header: "Ask", width: "fill", phone: "title" },
  { key: "kind", header: "Kind", width: "sm" },
  { key: "until", header: "Open until", width: "sm", phone: "side" },
];

function askRow(ask: PublicAsk): GridRow<AskColumn> {
  const href = `/asks/${encodeURIComponent(ask.id)}`;
  return {
    id: ask.id,
    label: ask.title,
    href,
    cells: {
      ask: <Link href={href}>{ask.title}</Link>,
      kind: ask.kind === "need" ? "Needs help" : "Offering help",
      until: formatBuffaloDate(ask.expiresOn, {
        month: "short",
        year: undefined,
      }),
    },
  };
}

/** The way in is always /beta: the waitlist while the beta is closed. */
function wayIn(): { href: string; label: string } {
  return {
    href: "/beta",
    label: profilesBetaOpen() ? "Start your record" : "Join the waitlist",
  };
}

function BuilderList({ directory }: { directory: DirectoryRead }) {
  if (directory.status === "unavailable") {
    return (
      <Empty
        variant="error"
        title="Builders didn’t load. Reload in a minute."
        action={{ label: "Reload", href: BUILDERS_PATH }}
      />
    );
  }
  if (directory.entries.length === 0) {
    return publicProfilesOpen() ? (
      <Empty title="No one has published yet." action={wayIn()} />
    ) : (
      <Empty
        variant="gated"
        title="Builder pages aren’t public yet."
        action={wayIn()}
      />
    );
  }
  const { entries } = directory;
  return (
    <Grid
      label="Builders"
      columns={BUILDER_COLUMNS}
      rows={entries.map(builderRow)}
      peek={peekBuilder}
      summary={plural(entries.length, "builder", "builders")}
    />
  );
}

async function AskList({
  query,
  cursor,
}: {
  query: string;
  cursor: string | null;
}) {
  // Asks live on public Project pages, so none can show while those are closed.
  if (!publicProfilesOpen()) {
    return <Empty variant="gated" title="Asks aren’t public yet." />;
  }
  const page = await readAsks(cursor, query);
  return (
    <>
      <form className={styles["search"]} action={BUILDERS_PATH} role="search">
        <input type="hidden" name="show" value="asks" />
        <Input
          aria-label="Search open asks"
          name={ASKS_PARAMS.query}
          defaultValue={query}
          maxLength={120}
          placeholder="A tester, design feedback, a ride"
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>
      {!page ? (
        <Empty
          variant="error"
          title="Asks didn’t load. Reload in a minute."
          action={{ label: "Reload", href: asksViewHref({ query }) }}
        />
      ) : page.asks.length === 0 ? (
        query ? (
          <Empty
            title={`Nothing open matches “${query}”.`}
            action={{ label: "Show all asks", href: asksViewHref() }}
          />
        ) : (
          <Empty title="No open asks." />
        )
      ) : (
        <Grid
          label="Open asks"
          columns={ASK_COLUMNS}
          rows={page.asks.map(askRow)}
          peek={peekAsk}
          summary={
            <span className={styles["summary"]}>
              {plural(page.asks.length, "open ask", "open asks")}
              {page.nextCursor ? (
                <Link href={asksViewHref({ query, cursor: page.nextCursor })}>
                  More asks
                </Link>
              ) : null}
              <a href="/feeds/asks.json">JSON feed</a>
            </span>
          }
        />
      )}
    </>
  );
}

export default async function BuildersPage({
  searchParams,
}: {
  searchParams: Promise<AsksSearchParams & { show?: string | string[] }>;
}) {
  const params = await searchParams;
  const view: BuilderView = readBuilderView(params.show);
  const { query, cursor } = readAsksParams(params);
  const directory = await readDirectory();
  const entries = directory.status === "ready" ? directory.entries : [];
  const structuredData = collectionPageJsonLd({
    url: `${PUBLIC_SITE_URL}${BUILDERS_PATH}`,
    name: "Builders in Buffalo",
    description: DESCRIPTION,
    entries: entries.map((entry) => ({
      name: entry.name,
      url: `/b/${encodeURIComponent(entry.handle)}`,
    })),
  });
  const way = wayIn();

  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title="Builders"
      summary="People in Buffalo making things, each record published by its builder."
      actions={
        <>
          {/* What anyone can do here without an account, then the way in. */}
          <Link href="/check">Check a project</Link>
          {entries.length > 0 ? (
            <WayIn href={way.href} label={way.label} />
          ) : null}
        </>
      }
      structuredData={structuredData}
      // The two lists are links, like every other list's filters: one
      // control, and the address says which list is open.
      filters={[
        { href: builderViewHref("builders"), label: "Builders" },
        { href: builderViewHref("asks"), label: "Open asks" },
      ]}
      filtersLabel="Show"
      currentFilter={builderViewHref(view)}
    >
      {/* The public layout carries neither: the grid keeps its sort in the
          address, and the record it opens slides in with Motion. */}
      <NuqsAdapter>
        <MotionProvider>
          {view === "asks" ? (
            <AskList query={query} cursor={cursor} />
          ) : (
            <BuilderList directory={directory} />
          )}
        </MotionProvider>
      </NuqsAdapter>
    </IndexPage>
  );
}

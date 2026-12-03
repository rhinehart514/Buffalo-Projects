import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";

import styles from "./Builders.module.css";

import {
  IndexGroup,
  IndexPage,
  IndexRow,
} from "@/components/patterns/IndexPage";
import { ASKS_PATH } from "@/components/public/asksIndex";
import { ButtonLink } from "@/components/ui/Button";
import {
  type PublicBuilderDirectoryEntry,
  listPublicBuilderDirectory,
} from "@/composition/publicBuilderDirectory";
import { profilesBetaOpen } from "@/domain/profilesBeta";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { collectionPageJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import type { PublicAsk } from "@/projectAsks/core";
import { listPublicAsks } from "@/projectAsks/service";
import { DirectorySwitch } from "@/record/DirectorySwitch";
import { logger } from "@/utils/logger";

const SITE_URL = PUBLIC_SITE_URL;
const DESCRIPTION =
  "Buffalo builders who chose to publish their work: what they are making, the projects they show, and where to see the record.";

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

// Up to three open asks lead into the full list. A failed read shows none.
async function readOpenAsks(): Promise<PublicAsk[]> {
  try {
    return (await listPublicAsks(null)).asks.slice(0, 3);
  } catch (error) {
    logger.error("Open asks read failed on the builders page:", error);
    return [];
  }
}

function OpenAsks({ asks }: { asks: readonly PublicAsk[] }) {
  return (
    <IndexGroup
      id="open-asks"
      title="Open asks"
      rows={asks.map((ask) => (
        <IndexRow
          key={ask.id}
          href={`/asks/${ask.id}`}
          title={ask.title}
          meta={`${ask.kind === "need" ? "Needs help" : "Offering help"} · open until ${ask.expiresOn}`}
        />
      ))}
    >
      <Link className={styles["textLink"]} href={ASKS_PATH}>
        All asks
      </Link>
    </IndexGroup>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const directory = await readDirectory();
  const listed = directory.status === "ready" && directory.entries.length > 0;
  const metadata: Metadata = publicPageMetadata({
    title: { absolute: "Builders in Buffalo | Buffalo Projects" },
    description: DESCRIPTION,
    path: "/builders",
  });
  if (!listed) {
    // An empty or unreadable directory is not worth indexing yet.
    metadata.robots = { index: false, follow: true };
  }
  return metadata;
}

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function recordSummary(entry: PublicBuilderDirectoryEntry): string {
  const parts: string[] = [];
  if (entry.visibleProjectCount > 0) {
    parts.push(
      `${entry.visibleProjectCount} ${
        entry.visibleProjectCount === 1 ? "project" : "projects"
      }`,
    );
  }
  if (entry.publicWorkEntryCount > 0) {
    parts.push(
      `${entry.publicWorkEntryCount} ${
        entry.publicWorkEntryCount === 1 ? "update" : "updates"
      }`,
    );
  }
  if (entry.tags.length > 0) {
    parts.push(
      `${entry.tags.length} ${entry.tags.length === 1 ? "skill" : "skills"}`,
    );
  }
  return parts.join(" · ");
}

function BuilderRow({ entry }: { entry: PublicBuilderDirectoryEntry }) {
  const summary = recordSummary(entry);
  return (
    <IndexRow
      href={`/b/${encodeURIComponent(entry.handle)}`}
      title={entry.name}
      meta={[`@${entry.handle}`, ...entry.tags.slice(0, 6)].join(" · ")}
      detail={entry.oneLiner}
      side={summary || null}
      extra={
        entry.projects.length > 0
          ? entry.projects.map((project) => (
              <Link key={project.id} href={project.href}>
                {project.title}
              </Link>
            ))
          : null
      }
    />
  );
}

// What one builder gets alone, before anyone else is here. /beta says the same.
const WHAT_YOU_GET = [
  [
    "See where things stand",
    "What’s live, what broke and what shipped this week, read from GitHub, your live site or Stripe and checked every night. Your own agent can read it too.",
  ],
  [
    "Hand it over in one link",
    "A program, employer or customer sees each line with where it came from and when it was last checked. Nothing to retype.",
  ],
  [
    "Ask when you need something",
    "Put an ask on a project: a tester, feedback, a hand. Answers come to you privately.",
  ],
] as const;

/**
 * The way in is always /beta, told as it is: the waitlist while the beta is
 * closed. A code from one of our events gets a person in there on the spot.
 */
function startAction(betaOpen: boolean): { href: string; label: string } {
  return {
    href: "/beta",
    label: betaOpen ? "Start your record" : "Join the waitlist",
  };
}

function BuilderDoor({
  publicOpen,
  betaOpen,
}: {
  publicOpen: boolean;
  betaOpen: boolean;
}) {
  const action = startAction(betaOpen);
  return (
    <div className={styles["empty"]}>
      <h2>
        {publicOpen
          ? "No one has published yet."
          : "Builder pages aren’t public yet."}
      </h2>
      <p>
        Keep the record of what you’re making, where it stands and what you
        need: code, a shop, a show, a mural. It stays private until you publish
        it.
      </p>
      <ol className={styles["reasons"]}>
        {WHAT_YOU_GET.map(([name, detail]) => (
          <li key={name}>
            <h3>{name}</h3>
            <p>{detail}</p>
          </li>
        ))}
      </ol>
      <div className={styles["actions"]}>
        <ButtonLink render={<Link href={action.href} />}>
          {action.label}
        </ButtonLink>
        <p className={styles["aside"]}>
          {betaOpen
            ? "Free."
            : "Free. We let people in by hand, a few at a time."}
        </p>
      </div>
    </div>
  );
}

function DirectoryUnavailable() {
  return (
    <div className={styles["empty"]}>
      <h2>The directory is taking a moment.</h2>
      <p>We couldn’t load published builders right now. Reload in a minute.</p>
      <div className={styles["actions"]}>
        <ButtonLink render={<Link href="/builders" />} variant="secondary">
          Reload
        </ButtonLink>
      </div>
    </div>
  );
}

export default async function BuildersPage() {
  const [directory, openAsks] = await Promise.all([
    readDirectory(),
    readOpenAsks(),
  ]);
  const entries = directory.status === "ready" ? directory.entries : [];
  const betaOpen = profilesBetaOpen();
  const wayIn = startAction(betaOpen);
  const structuredData = collectionPageJsonLd({
    url: `${SITE_URL}/builders`,
    name: "Builders in Buffalo",
    description: DESCRIPTION,
    entries: entries.map((entry) => ({
      name: entry.name,
      url: `/b/${encodeURIComponent(entry.handle)}`,
    })),
  });

  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title="Builders in Buffalo"
      summary="People in Buffalo making things, shown on their own terms. Every record here was published by its builder."
      actions={
        entries.length > 0 ? (
          <Link href={wayIn.href}>Making something? {wayIn.label}</Link>
        ) : null
      }
      structuredData={structuredData}
      aside={openAsks.length > 0 ? <OpenAsks asks={openAsks} /> : null}
    >
      {/* The switch keeps its own width; it is absent while profiles are closed. */}
      {publicProfilesOpen() ? (
        <div>
          <DirectorySwitch current="builders" />
        </div>
      ) : null}
      {entries.length > 0 ? (
        <IndexGroup
          id="builders"
          title="Published builders"
          count={entries.length}
          rows={entries.map((entry) => (
            <BuilderRow key={entry.handle} entry={entry} />
          ))}
        />
      ) : directory.status === "unavailable" ? (
        <DirectoryUnavailable />
      ) : (
        <BuilderDoor publicOpen={publicProfilesOpen()} betaOpen={betaOpen} />
      )}
    </IndexPage>
  );
}

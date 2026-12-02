import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";

import styles from "./Builders.module.css";

import { ASKS_PATH } from "@/components/public/asksIndex";
import { ButtonLink } from "@/components/ui/Button";
import {
  type PublicBuilderDirectoryEntry,
  listPublicBuilderDirectory,
} from "@/composition/publicBuilderDirectory";
import { profilesBetaOpen } from "@/domain/profilesBeta";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { collectionPageJsonLd, serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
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
    <section className={styles["asks"]} aria-labelledby="open-asks">
      <h2 id="open-asks">Open asks</h2>
      <ul>
        {asks.map((ask) => (
          <li key={ask.id}>
            <Link href={`/asks/${ask.id}`}>{ask.title}</Link>
            <p>
              {ask.kind === "need" ? "Needs help" : "Offering help"} · open
              until {ask.expiresOn}
            </p>
          </li>
        ))}
      </ul>
      <Link className={styles["textLink"]} href={ASKS_PATH}>
        All asks
      </Link>
    </section>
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
  const href = `/b/${encodeURIComponent(entry.handle)}`;
  return (
    <li className={styles["builder"]}>
      <div>
        <h2>
          <Link href={href}>{entry.name}</Link>
        </h2>
        <p className={styles["handle"]}>@{entry.handle}</p>
        {entry.oneLiner ? (
          <p className={styles["oneLiner"]}>{entry.oneLiner}</p>
        ) : null}
        {entry.tags.length > 0 ? (
          <ul className={styles["tags"]} aria-label="Skills">
            {entry.tags.slice(0, 6).map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className={styles["record"]}>
        {recordSummary(entry) ? (
          <p className={styles["recordMeta"]}>{recordSummary(entry)}</p>
        ) : null}
        {entry.projects.length > 0 ? (
          <ul className={styles["projects"]} aria-label="Projects">
            {entry.projects.map((project) => (
              <li key={project.id}>
                <Link href={project.href}>{project.title}</Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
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
    <article className={cn(styles["page"], "bp-system")}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
      />
      <header className={cn(styles["frame"], styles["hero"])}>
        <DirectorySwitch current="builders" />
        <h1 className={styles["title"]}>Builders in Buffalo</h1>
        <p className={styles["lede"]}>
          People in Buffalo making things, shown on their own terms. Every
          record here was published by its builder.
        </p>
        {entries.length > 0 ? (
          <Link className={styles["textLink"]} href={wayIn.href}>
            Making something? {wayIn.label}
          </Link>
        ) : null}
      </header>
      <section className={styles["section"]} aria-label="Published builders">
        <div className={styles["frame"]}>
          {openAsks.length > 0 ? <OpenAsks asks={openAsks} /> : null}
          {entries.length > 0 ? (
            <>
              <p className={styles["resultCount"]}>
                {entries.length} {entries.length === 1 ? "builder" : "builders"}
              </p>
              <ul className={styles["list"]}>
                {entries.map((entry) => (
                  <BuilderRow key={entry.handle} entry={entry} />
                ))}
              </ul>
            </>
          ) : directory.status === "unavailable" ? (
            <DirectoryUnavailable />
          ) : (
            <BuilderDoor
              publicOpen={publicProfilesOpen()}
              betaOpen={betaOpen}
            />
          )}
        </div>
      </section>
    </article>
  );
}

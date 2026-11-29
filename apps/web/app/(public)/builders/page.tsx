import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";

import styles from "./Builders.module.css";

import { ButtonLink } from "@/components/ui/Button";
import {
  type PublicBuilderDirectoryEntry,
  listPublicBuilderDirectory,
} from "@/composition/publicBuilderDirectory";
import { builderProfileStartPath } from "@/lib/builderProfileGuard";
import { collectionPageJsonLd, serializeJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { cn } from "@/lib/utils";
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

function EmptyDirectory({ unavailable }: { unavailable: boolean }) {
  return (
    <div className={styles["empty"]}>
      <h2>
        {unavailable
          ? "The directory is taking a moment."
          : "No one has published yet."}
      </h2>
      <p>
        {unavailable
          ? "We couldn’t load published builders right now. Reload in a minute."
          : "Builders show up here once they publish their record. Start a project, log what you ship, and publish when you’re ready. Nothing goes public until you say so."}
      </p>
      <div className={styles["actions"]}>
        {unavailable ? (
          <ButtonLink render={<Link href="/builders" />} variant="secondary">
            Reload
          </ButtonLink>
        ) : (
          <ButtonLink render={<Link href={builderProfileStartPath("/app")} />}>
            Start a project
          </ButtonLink>
        )}
        <Link className={styles["textLink"]} href="/organizations">
          See organizations in Buffalo
        </Link>
      </div>
    </div>
  );
}

export default async function BuildersPage() {
  const directory = await readDirectory();
  const entries = directory.status === "ready" ? directory.entries : [];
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
      </header>
      <section className={styles["section"]} aria-label="Published builders">
        <div className={styles["frame"]}>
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
          ) : (
            <EmptyDirectory unavailable={directory.status === "unavailable"} />
          )}
        </div>
      </section>
    </article>
  );
}

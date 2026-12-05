import styles from "./Builders.module.css";

import { Link } from "@/components/common/Link";
import {
  Peek,
  PeekLinks,
  PeekNote,
  PeekSection,
} from "@/components/patterns/Peek";
import { Tag } from "@/components/ui/Tag";
import {
  resolvePublicBuilderRecord,
  type PublicBuilderRecordProjection,
} from "@/composition/publicBuilderReads";
import type {
  PublicBuilderClient,
  PublicProjectClient,
} from "@/composition/publicBuilderTypes";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";

/** Only the parts of a builder's public record the peek shows. */
export interface BuilderPeekRecord {
  readonly builder: Pick<
    PublicBuilderClient,
    "name" | "handle" | "oneLiner" | "tags"
  >;
  readonly projects: readonly Pick<
    PublicProjectClient,
    "id" | "slug" | "title" | "stageWords"
  >[];
}

/** What the builder's own page shows an anonymous reader; null once it is gone. */
export async function readBuilderPeek(
  handle: string,
): Promise<PublicBuilderRecordProjection | null> {
  if (!publicProfilesOpen()) {
    return null;
  }
  const result = await resolvePublicBuilderRecord({
    handle,
    siteUrl: PUBLIC_SITE_URL,
    mode: "full",
  });
  if (result.status === "unavailable") {
    throw new Error("A builder's public record did not load.");
  }
  return result.status === "found"
    ? (result.value as PublicBuilderRecordProjection)
    : null;
}

/**
 * A builder as they open beside the directory: their one line, the projects
 * their own page shows and the skills they list. Only what that page shows
 * an anonymous reader; the page keeps everything else.
 */
export function BuilderPeek({
  handle,
  record,
}: {
  handle: string;
  record: BuilderPeekRecord | null;
}) {
  const href = `/b/${encodeURIComponent(handle)}`;
  if (!record) {
    return (
      <PeekNote>
        This builder is no longer listed.{" "}
        <Link href={href}>Open their page</Link> for what is still public.
      </PeekNote>
    );
  }
  const { builder, projects } = record;
  return (
    <Peek
      title={builder.name}
      subtitle={builder.oneLiner ?? `@${builder.handle}`}
    >
      {projects.length > 0 ? (
        <PeekSection title="Projects">
          <PeekLinks
            links={projects.map((project) => ({
              href: `${href}/${encodeURIComponent(project.slug || project.id)}`,
              label: project.title,
              meta: project.stageWords ?? null,
            }))}
          />
        </PeekSection>
      ) : null}
      {builder.tags.length > 0 ? (
        <PeekSection title="Skills">
          <ul className={styles["tags"]} aria-label="Skills">
            {builder.tags.map((tag) => (
              <li key={tag}>
                <Tag tone="muted">{tag}</Tag>
              </li>
            ))}
          </ul>
        </PeekSection>
      ) : null}
    </Peek>
  );
}

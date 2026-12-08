import type { Metadata } from "next";
import { z } from "zod";

import styles from "./Builders.module.css";

import { Link } from "@/components/common/Link";
import { Empty } from "@/components/patterns/Empty";
import {
  IndexGroup,
  IndexNote,
  IndexPage,
  IndexRow,
} from "@/components/patterns/IndexPage";
import { BUILDERS_PATH } from "@/components/public/publicNavigation";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { initials } from "@/components/ui/initials";
import { Input } from "@/components/ui/Input";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { collectionPageJsonLd } from "@/lib/jsonLd";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { timeAgo } from "@/profile/public/components/checkedAgo";
import { byStage, STAGE_SECTION } from "@/profile/public/record/words";
import {
  listPublicBuilders,
  type BuilderCard,
  type ProjectCard,
} from "@/projectRecord/publicRead";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

const DESCRIPTION =
  "People in Buffalo making things. Every project line comes from its own source: a repository, a live site, a release.";

const PAGE_SIZE = 30;
/** The page cursor is an offset the read layer handed out. */
const cursorSchema = z.string().regex(/^\d{1,6}$/u);

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function generateMetadata(): Metadata {
  return publicPageMetadata({
    title: { absolute: "Builders in Buffalo | Buffalo Projects" },
    description: DESCRIPTION,
    path: BUILDERS_PATH,
  });
}

type Read =
  | {
      readonly status: "ready";
      readonly builders: readonly BuilderCard[];
      readonly next: string | null;
    }
  | { readonly status: "unavailable" };

async function read(cursor: string | undefined): Promise<Read> {
  try {
    const page = await listPublicBuilders(adminDb, {
      limit: PAGE_SIZE,
      cursor,
    });
    return { status: "ready", builders: page.builders, next: page.nextCursor };
  } catch (error) {
    logger.error("Public builders read failed:", error);
    return { status: "unavailable" };
  }
}

/** Paste anything you made; /check reads it, then it can be yours. */
function PasteBox() {
  return (
    <form
      className={styles["paste"]}
      action="/check"
      method="get"
      role="search"
      aria-label="Check something you made"
    >
      <Input
        name="address"
        aria-label="A repository or site you made"
        placeholder="github.com/you/project or yoursite.com"
        maxLength={500}
        required
      />
      <Button type="submit">Check it</Button>
    </form>
  );
}

interface Listed extends ProjectCard {
  readonly builder: BuilderCard;
}

function ProjectRow({ project }: { project: Listed }) {
  const { builder } = project;
  return (
    <IndexRow
      href={project.path}
      mark={
        <Face
          size={28}
          person={{
            name: builder.name,
            initials: initials(builder.name),
            photo: builder.avatarUrl,
          }}
        />
      }
      title={project.name}
      meta={builder.name}
      detail={project.description || null}
      side={
        project.lastSourcedAt
          ? `changed ${timeAgo(project.lastSourcedAt)}`
          : null
      }
    />
  );
}

export default async function BuildersPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string | string[] }>;
}) {
  const { cursor: raw } = await searchParams;
  const cursor = cursorSchema.safeParse(raw).data;
  const result = await read(cursor);
  const builders = result.status === "ready" ? result.builders : [];
  const sections = byStage(
    builders.flatMap((builder) =>
      builder.projects.map((project): Listed => ({ ...project, builder })),
    ),
  );
  const structuredData = collectionPageJsonLd({
    url: `${PUBLIC_SITE_URL}${BUILDERS_PATH}`,
    name: "Builders in Buffalo",
    description: DESCRIPTION,
    entries: builders.map((card) => ({ name: card.name, url: card.path })),
  });

  return (
    <IndexPage
      crumbs={[{ label: "Buffalo Projects", href: "/" }]}
      title="Builders"
      summary={
        publicProfilesOpen()
          ? "What people in Buffalo are making, by Stage. Stage moves only on what a project's own sources show."
          : "Connect what you're making. Paste a repo or site to see it checked, then keep it with GitHub: only you see it, and you share a project by sending its link."
      }
      structuredData={structuredData}
      jump={sections.map((section) => ({
        id: section.stage,
        label: STAGE_SECTION[section.stage].title,
      }))}
    >
      <PasteBox />
      {result.status === "unavailable" ? (
        <Empty
          variant="error"
          title="Builders didn’t load. Reload in a minute."
          action={{ label: "Reload", href: BUILDERS_PATH }}
        />
      ) : builders.length === 0 ? (
        publicProfilesOpen() ? (
          <IndexNote>
            Paste something you made to be the first on this page.
          </IndexNote>
        ) : null
      ) : (
        <>
          {sections.map((section) => (
            <IndexGroup
              key={section.stage}
              id={section.stage}
              title={STAGE_SECTION[section.stage].title}
              rows={section.items.map((project) => (
                <ProjectRow key={project.id} project={project} />
              ))}
            >
              <IndexNote>{STAGE_SECTION[section.stage].note}</IndexNote>
            </IndexGroup>
          ))}
          {result.next ? (
            <p className={styles["more"]}>
              <Link href={`${BUILDERS_PATH}?cursor=${result.next}`}>
                More builders
              </Link>
            </p>
          ) : null}
        </>
      )}
    </IndexPage>
  );
}

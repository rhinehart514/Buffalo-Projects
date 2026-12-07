import { getBuilder } from "@/builders/service";
import { Link } from "@/components/common/Link";
import {
  Peek,
  PeekAction,
  PeekLinks,
  PeekNote,
  PeekSection,
} from "@/components/patterns/Peek";
import { ButtonLink } from "@/components/ui/Button";
import { getPublicAskPlace } from "@/projectAsks/service";
import { currentPublicProject } from "@/projects/authority";
import { formatBuffaloDate } from "@/time/buffaloDate";

/** A public ask with its Project's name and page, or null once it isn't public. */
export async function readAskPeek(id: string): Promise<AskPeekFound | null> {
  const place = await getPublicAskPlace(id);
  if (!place) {
    return null;
  }
  const [project, owner] = await Promise.all([
    currentPublicProject(place.project),
    getBuilder(place.project.ownerId),
  ]);
  return project && owner?.handle
    ? {
        ask: place.ask,
        projectTitle: project.title,
        projectHref: `/b/${encodeURIComponent(owner.handle)}/${encodeURIComponent(
          place.project.projectId,
        )}`,
        handle: owner.handle,
      }
    : null;
}

/** Only the parts of a public ask and its Project the peek shows. */
export interface AskPeekFound {
  readonly ask: {
    readonly title: string;
    readonly text: string;
    readonly kind: "need" | "offer";
    readonly status: string;
    readonly expiresOn: string;
  };
  readonly projectTitle: string;
  readonly projectHref: string;
  readonly handle: string;
}

/**
 * An open ask as it opens beside the asks list: what it says, until when,
 * and the Project it comes from. Answering happens on the ask's own page.
 */
export function AskPeek({
  id,
  found,
}: {
  id: string;
  found: AskPeekFound | null;
}) {
  const href = `/asks/${encodeURIComponent(id)}`;
  if (!found) {
    return (
      <PeekNote>
        This ask is no longer public. <Link href={href}>Open its page</Link> to
        check.
      </PeekNote>
    );
  }
  const { ask } = found;
  const open = ask.status === "open";
  return (
    <Peek
      title={ask.title}
      subtitle={`${ask.kind === "need" ? "Needs help" : "Offering help"} · ${
        open
          ? `open until ${formatBuffaloDate(ask.expiresOn, { year: undefined })}`
          : "closed"
      }`}
      action={
        open ? (
          <PeekAction note="A response goes privately to the owner">
            {/* The panel already sits at the ask's address, so a bare
                #respond would only change the hash. The query makes it a
                real visit to the full page, which opens on the answer. */}
            <ButtonLink variant="primary" href={`${href}?respond#respond`}>
              Respond privately
            </ButtonLink>
          </PeekAction>
        ) : undefined
      }
    >
      <PeekSection title="The ask">
        <p>{ask.text}</p>
      </PeekSection>
      <PeekSection title="Project">
        <PeekLinks
          links={[
            {
              href: found.projectHref,
              label: found.projectTitle,
              meta: `@${found.handle}`,
            },
          ]}
        />
      </PeekSection>
    </Peek>
  );
}

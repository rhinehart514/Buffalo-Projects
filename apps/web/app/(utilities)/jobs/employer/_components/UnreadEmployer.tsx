import { Link } from "@/components/common/Link";
import { OutboundLink } from "@/components/common/OutboundLink";
import { IndexNote, IndexPage } from "@/components/patterns/IndexPage";
import type { unreadEmployerSource } from "@/search/jobs/jobSearchService";
import { formatBuffaloDate } from "@/time/buffaloDate";

type UnreadSource = NonNullable<ReturnType<typeof unreadEmployerSource>>;

/**
 * An employer whose careers site we couldn’t read. Showing nothing, or a
 * 404, reads as "no openings"; this says what we know and where to look.
 */
export function UnreadEmployer({ source }: { source: UnreadSource }) {
  const lastRead = source.lastSuccessfulAt
    ? formatBuffaloDate(source.lastSuccessfulAt)
    : null;
  return (
    <IndexPage
      crumbs={[{ label: "Jobs", href: "/jobs" }]}
      title={`${source.organization} careers`}
      summary={
        lastRead
          ? `We couldn’t read ${source.organization}’s openings after ${lastRead}, so none are listed here.`
          : `We couldn’t read ${source.organization}’s openings, so none are listed here.`
      }
    >
      <IndexNote>
        This doesn’t mean {source.organization} isn’t hiring. Its careers site
        stopped answering our reader, and we only list openings we’ve checked
        recently.{" "}
        {source.sourceUrl ? (
          <>
            See current openings on{" "}
            <OutboundLink url={source.sourceUrl} goPath={null}>
              {source.organization}’s careers site ↗
            </OutboundLink>
            , or <Link href="/jobs">browse other Buffalo jobs</Link>.
          </>
        ) : (
          <Link href="/jobs">Browse other Buffalo jobs</Link>
        )}
      </IndexNote>
    </IndexPage>
  );
}

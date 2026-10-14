import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { recordIdSchema } from "@/building/contracts";
import { PublicBuildFrame } from "@/building/ui/PublicBuildViews";
import { listPublicExhibits } from "@/exhibits/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Science fair",
  description:
    "Explore the work, try the results, and find a concrete way to help.",
};
export default async function ScienceFairPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { cursor } = await searchParams;
  if (cursor && !recordIdSchema.safeParse(cursor).success) {
    notFound();
  }
  const page = await listPublicExhibits(cursor ?? null, true);
  return (
    <PublicBuildFrame
      title="Show what changed."
      description="A science fair for real work at every stage. Explore the result, talk with its maker, and respond to what would help next."
    >
      <p className="build-status">
        This gallery includes projects whose owners opted into science-fair
        display. It is not a confirmed attendance roster. Public-day dates,
        venue arrangements and physical access are announced separately.
      </p>
      <div className="build-records">
        {page.exhibits.map((exhibit) => (
          <article className="build-record" key={exhibit.id}>
            <small>{exhibit.format}</small>
            <h2>
              <a href={`/exhibits/${exhibit.id}`}>{exhibit.title}</a>
            </h2>
            <p>{exhibit.now}</p>
            {exhibit.nextNeed ? (
              <p>
                <strong>Could use help with:</strong> {exhibit.nextNeed}
              </p>
            ) : null}
            {exhibit.askUrl ? (
              <a href={exhibit.askUrl}>Offer useful help</a>
            ) : null}
          </article>
        ))}
      </div>
      {!page.exhibits.length ? (
        <p className="build-empty">
          No approved exhibits are visible here yet. An unfinished project can
          still have a useful, honest exhibit.
        </p>
      ) : null}
      {page.nextCursor ? (
        <p>
          <a
            href={`/science-fair?cursor=${encodeURIComponent(page.nextCursor)}`}
          >
            More exhibits
          </a>
        </p>
      ) : null}
      <p>
        <a href="/app/build">Prepare your exhibit</a> ·{" "}
        <a href="/open-cohort">Rolling build participation</a>
      </p>
    </PublicBuildFrame>
  );
}

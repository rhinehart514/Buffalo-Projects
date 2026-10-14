import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { recordIdSchema } from "@/building/contracts";
import { PublicBuildFrame } from "@/building/ui/PublicBuildViews";
import { listPublicExhibits } from "@/exhibits/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Exhibits",
  robots: { index: false, follow: false },
};

export default async function ExhibitsPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { cursor } = await searchParams;
  if (cursor && !recordIdSchema.safeParse(cursor).success) {
    notFound();
  }
  const page = await listPublicExhibits(cursor ?? null);
  return (
    <PublicBuildFrame
      title="Work you can inspect."
      description="Software, physical prototypes, research and useful services. Each exhibit is published by its source owner."
    >
      <div className="build-records">
        {page.exhibits.map((exhibit) => (
          <article className="build-record" key={exhibit.id}>
            <small>{exhibit.format}</small>
            <h2>
              <a href={`/exhibits/${exhibit.id}`}>{exhibit.title}</a>
            </h2>
            <p>{exhibit.question}</p>
            <p>{exhibit.now}</p>
          </article>
        ))}
      </div>
      {!page.exhibits.length ? (
        <p className="build-empty">
          No owner-approved exhibits are visible on this page. Private and
          withdrawn work stays out of the gallery.
        </p>
      ) : null}
      {page.nextCursor ? (
        <p>
          <a href={`/exhibits?cursor=${encodeURIComponent(page.nextCursor)}`}>
            More exhibits
          </a>
        </p>
      ) : null}
    </PublicBuildFrame>
  );
}

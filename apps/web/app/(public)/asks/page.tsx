import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { recordIdSchema } from "@/building/contracts";
import { PublicBuildFrame } from "@/building/ui/PublicBuildViews";
import { Button } from "@/components/ui/Button";
import { FieldLabel, FieldRoot } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { listPublicAsks } from "@/projectAsks/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Asks and offers",
  description: "Find a concrete way to help work move forward in Buffalo.",
  alternates: { types: { "application/feed+json": "/feeds/asks.json" } },
};
export default async function AsksPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string; query?: string }>;
}) {
  const { cursor, query = "" } = await searchParams;
  if (
    (cursor && !recordIdSchema.safeParse(cursor).success) ||
    query.length > 120
  ) {
    notFound();
  }
  const page = await listPublicAsks(cursor ?? null, query);
  const more = new URLSearchParams({ query, cursor: page.nextCursor ?? "" });
  return (
    <PublicBuildFrame
      title="What would help?"
      description="Current requests and offers, deliberately published by Project owners. No account is needed to look."
    >
      <form className="build-actions build-no-print" action="/asks">
        <FieldRoot className="build-field">
          <FieldLabel>Search asks and offers</FieldLabel>
          <Input name="query" defaultValue={query} maxLength={120} />
        </FieldRoot>
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>
      <div className="build-records">
        {page.asks.map((ask) => (
          <article className="build-record" key={ask.id}>
            <small>
              {ask.kind === "need" ? "Needs help" : "Offering help"} · expires{" "}
              {ask.expiresOn}
            </small>
            <h2>
              <a href={`/asks/${ask.id}`}>{ask.title}</a>
            </h2>
            <p>{ask.text}</p>
            <a href={`/asks/${ask.id}#respond`}>Respond privately</a>
          </article>
        ))}
      </div>
      {!page.asks.length ? (
        <p className="build-empty">
          No current asks match on this page. Resolved, expired and withdrawn
          requests are not promoted as open.
        </p>
      ) : null}
      {page.nextCursor ? (
        <p>
          <a href={`/asks?${more.toString()}`}>Continue searching</a>
        </p>
      ) : null}
      <p>
        <a href="/app/build">Publish an ask from your Project</a> ·{" "}
        <a href="/feeds/asks.json">JSON feed for partners</a>
      </p>
    </PublicBuildFrame>
  );
}

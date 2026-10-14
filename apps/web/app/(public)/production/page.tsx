import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { recordIdSchema } from "@/building/contracts";
import { PublicBuildFrame } from "@/building/ui/PublicBuildViews";
import { listPublicOutputs } from "@/weeklyProduction/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Weekly production",
  description:
    "Inspect shipped and open outputs from Buffalo Projects and 469 Franklin.",
};
export default async function ProductionPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { cursor } = await searchParams;
  if (cursor && !recordIdSchema.safeParse(cursor).success) {
    notFound();
  }
  const page = await listPublicOutputs(cursor ?? null);
  return (
    <PublicBuildFrame
      title="Ship or open. Every week."
      description="A public record of usable outputs. Shipping and opening can both happen; neither is inferred from a commit count."
    >
      {!page.outputs.length ? (
        <p className="build-empty">
          No approved outputs are visible on this page. Draft work is not
          counted as shipped.
        </p>
      ) : (
        <table className="build-ledger">
          <thead>
            <tr>
              <th scope="col">Week</th>
              <th scope="col">Output</th>
              <th scope="col">Evidence</th>
            </tr>
          </thead>
          <tbody>
            {[...page.outputs]
              .sort((left, right) => right.week.localeCompare(left.week))
              .map((output) => (
                <tr key={output.id}>
                  <td>{output.week}</td>
                  <td>
                    <a href={`/production/${output.id}`}>{output.title}</a>
                    <p>{output.result}</p>
                  </td>
                  <td>
                    {output.shipped ? "Shipped" : ""}
                    {output.shipped && output.opened ? " + " : ""}
                    {output.opened ? "Opened" : ""}
                    <p>
                      <a href={output.artifactUrl}>Inspect result</a>
                    </p>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      )}
      {page.nextCursor ? (
        <p>
          <a href={`/production?cursor=${encodeURIComponent(page.nextCursor)}`}>
            More output records
          </a>
        </p>
      ) : null}
      <p>
        <small>
          Dates identify the operating week in America/New_York. Publication
          approval and original recording time remain visible on each output. An
          empty listing is not a completed week.
        </small>
      </p>
    </PublicBuildFrame>
  );
}

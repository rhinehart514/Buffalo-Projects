import "@/test/pinJobsSnapshotClock";

import { render, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { EntryLevelItView } from "./EntryLevelItView";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { findCredential } from "@/jobs/credentials";
import { getPublicJobs } from "@/jobs/read";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { getEntryLevelItJobs } from "@/queries/entryLevelItJobs";
import { BUNDLED_JOBS, bundledProjection } from "@/test/publishedReads";

const structuredDataSchema = z.object({
  "@graph": z.array(
    z.object({ "@type": z.string(), numberOfItems: z.number().optional() }),
  ),
});

const SNAPSHOT_JOBS = getPublicJobs(
  PUBLISHED_JOBS_SNAPSHOT.generatedAt,
  BUNDLED_JOBS,
);

function renderView(data: ReturnType<typeof getEntryLevelItJobs>) {
  const listed = new Set(data.openings.map((opening) => opening.detailPath));
  return render(
    <EntryLevelItView
      title="Entry-level IT jobs"
      description="First IT jobs."
      data={data}
      jobs={bundledProjection().data.jobs.filter((job) =>
        listed.has(job.detailPath),
      )}
      checkedAt={PUBLISHED_JOBS_SNAPSHOT.generatedAt}
    />,
    { wrapper: NuqsTestingAdapter },
  );
}

describe("EntryLevelItView", () => {
  it("lists trainee-ready openings and the employers hiring for them", () => {
    const data = getEntryLevelItJobs(SNAPSHOT_JOBS, FIRST_SEEN_LEDGER.jobs);
    const opening = data.openings[0];
    if (!opening) {
      throw new Error("expected a trainee-ready opening in the snapshot");
    }
    const { container } = renderView(data);

    expect(
      screen.getByRole("heading", {
        name: `${data.openings.length} opening${data.openings.length === 1 ? "" : "s"}`,
      }),
    ).toBeInTheDocument();
    const accessible = (text: string) => text.replace(/\s+/gu, " ").trim();
    expect(
      within(screen.getByRole("table", { name: "Openings" })).getAllByRole(
        "link",
        { name: accessible(opening.title) },
      )[0],
    ).toHaveAttribute("href", opening.detailPath);

    const filters = screen.getByRole("navigation", {
      name: "Filter by credential",
    });
    expect(
      within(filters).getByRole("link", { current: "page" }),
    ).toHaveAttribute("href", "/jobs/entry-level-it");

    const table = screen.getByRole("table", {
      name: "Employers with entry-level IT openings",
    });
    expect(within(table).getAllByRole("row")).toHaveLength(
      data.employers.length + 1,
    );
    expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
      "href",
      "/jobs/entry-level-it/employers.csv",
    );

    const structuredData = structuredDataSchema.parse(
      JSON.parse(
        container.querySelector('script[type="application/ld+json"]')
          ?.textContent ?? "{}",
      ),
    );
    expect(structuredData["@graph"].map((entry) => entry["@type"])).toEqual([
      "BreadcrumbList",
      "ItemList",
    ]);
    expect(structuredData["@graph"][1]?.numberOfItems).toBe(
      data.openings.length,
    );
  });

  it("says so when no opening fits a credential", () => {
    const credential = findCredential("cybersafe");
    renderView(getEntryLevelItJobs([], {}, credential));

    expect(
      screen.getByRole("heading", { name: "0 openings for CyberSafe" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No current opening in the index fits CyberSafe/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No employers to list right now."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
      "href",
      "/jobs/entry-level-it/employers.csv?credential=cybersafe",
    );
  });
});

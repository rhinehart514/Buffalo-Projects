import { render as renderPage, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { payQuote, quoteWords } from "./postingSays";
import JobDetailPage, {
  dynamicParams,
  generateMetadata,
  generateStaticParams,
  revalidate,
} from "./page";

import { JobHistorySchema } from "@/jobs/history/jobHistory";
import { jobKey } from "@/publicData/jobIds";
import { listedAtSourceStart } from "@/jobs/history/listingTenure";
import { readBundledSnapshot } from "@/data/bundledSnapshots";
import { MAX_JOB_EVIDENCE_AGE_MS } from "@/jobs/activeEvidence";
import { hasJobDescription } from "@/jobs/jobDescriptionText";
import { findKnownJob, getKnownJobSlugs } from "@/jobs/publicIndex";
import { employerName, jobSlug } from "@/jobs/publicPresentation";
import { employerStatedPay, jobSourceConfirmation } from "@/jobs/trust";
import { organizationMark } from "@/organizations/marks";
import { getTownFacetPage } from "@/queries/jobFacets";
import { NextRouterFrame } from "@/test/NextRouterFrame";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { BUNDLED_JOBS, bundledProjection } from "@/test/publishedReads";

/** Save opens /saved from its toast, so the page renders under a router. */
function render(page: ReactElement) {
  return renderPage(page, {
    wrapper: ({ children }) => (
      <NextRouterFrame pathname="/jobs">{children}</NextRouterFrame>
    ),
  });
}

/** Job pages state their whole title, not a template. */
const AbsoluteTitleSchema = z.object({ absolute: z.string() });

const SNAPSHOT_AT = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
const EXPIRED_AT = new Date(
  SNAPSHOT_AT.getTime() + MAX_JOB_EVIDENCE_AGE_MS + 60 * 60 * 1_000,
);

/** A known opening without a deadline stays routable after its evidence ages. */
function knownOpeningSlug(): string {
  const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
    (candidate) =>
      !candidate.deadline &&
      findKnownJob(jobSlug(candidate), EXPIRED_AT, BUNDLED_JOBS),
  );
  if (!job) {
    throw new Error("Expected a published opening without a deadline");
  }
  return jobSlug(job);
}

afterEach(() => vi.useRealTimers());

describe("Job detail evidence", () => {
  it("prebuilds nothing and renders every admitted slug on demand", async () => {
    const slug = knownOpeningSlug();
    vi.useFakeTimers();
    vi.setSystemTime(EXPIRED_AT);

    expect(generateStaticParams()).toEqual([]);
    expect(dynamicParams).toBe(true);
    // A day: jobs come from the deploy's snapshot; Organization edits clear
    // job pages through invalidateOrganizationProjection.
    expect(revalidate).toBe(86400);
    expect(getKnownJobSlugs(EXPIRED_AT, BUNDLED_JOBS)).toContain(slug);
    render(await JobDetailPage({ params: Promise.resolve({ jobId: slug }) }));
    expect(screen.getAllByRole("heading").length).toBeGreaterThan(0);
  });

  it("answers an unknown slug with a 404", async () => {
    await expect(
      JobDetailPage({ params: Promise.resolve({ jobId: "not-a-real-job-0" }) }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });

  it("titles an unknown slug with the Job noun", async () => {
    await expect(
      generateMetadata({
        params: Promise.resolve({ jobId: "not-a-real-job-0" }),
      }),
    ).resolves.toMatchObject({ title: "Job not found" });
  });

  it("keeps an aged known route explanatory without an apply action", async () => {
    const slug = knownOpeningSlug();
    const job = findKnownJob(slug, EXPIRED_AT, BUNDLED_JOBS);
    vi.useFakeTimers();
    vi.setSystemTime(EXPIRED_AT);

    render(await JobDetailPage({ params: Promise.resolve({ jobId: slug }) }));

    expect(
      screen.getByRole("heading", { name: job?.title ?? "Job listing" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/cannot currently confirm that this opening/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/This listing needs a new source check\./),
    ).toBeInTheDocument();
    expect(screen.queryByText(/apply at source/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View current jobs" }),
    ).toHaveAttribute("href", "/jobs");

    await expect(
      generateMetadata({ params: Promise.resolve({ jobId: slug }) }),
    ).resolves.toMatchObject({
      title: `${job?.title ?? "Job listing"}, source check pending`,
      robots: { index: false, follow: true },
    });
  });

  it("renders the full opening while its evidence is current", async () => {
    const slug = knownOpeningSlug();
    const job = findKnownJob(slug, SNAPSHOT_AT, BUNDLED_JOBS);
    vi.useFakeTimers();
    vi.setSystemTime(SNAPSHOT_AT);

    await expect(
      generateMetadata({ params: Promise.resolve({ jobId: slug }) }),
    ).resolves.toMatchObject({
      title: { absolute: expect.stringContaining(job?.title ?? "") },
      description: expect.stringMatching(/ is hiring: /),
    });
  });

  it("shows source proof, pay status, first-seen date and a report option", async () => {
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) =>
        candidate.sourceTier === "canonical-employer" &&
        !candidate.compensation &&
        !candidate.facts.pay &&
        findKnownJob(jobSlug(candidate), SNAPSHOT_AT, BUNDLED_JOBS),
    );
    if (!job) {
      throw new Error("Expected an employer-sourced opening without pay");
    }
    const slug = jobSlug(job);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);

    const { container } = render(
      await JobDetailPage({ params: Promise.resolve({ jobId: slug }) }),
    );

    const run = PUBLISHED_JOBS_SNAPSHOT.sourceRuns.find(
      (entry) => entry.sourceId === job.sourceId,
    );
    // The source line sits under "How we know", one click from the facts.
    expect(
      screen.getByRole("button", { name: "How we know" }),
    ).toBeInTheDocument();
    const provenance = container.querySelector(
      '[data-slot="collapsible-panel"]',
    );
    const confirmationLine = provenance?.querySelector("p")?.firstElementChild;
    if (run?.status === "healthy") {
      expect(confirmationLine).toHaveTextContent(
        /^Still on .+ site as of .+\.$/,
      );
    } else {
      expect(confirmationLine).toHaveTextContent(/^Last confirmed /);
    }
    const summary = container.querySelector("header p:last-of-type");
    // The employer's name is the one link to its page.
    const employer = summary?.querySelector("a");
    expect(employer?.getAttribute("href")).toMatch(
      /^\/(organizations|jobs\/employer)\//u,
    );
    expect(employer).toHaveTextContent(job.employer!);
    expect(
      screen.queryByRole("link", { name: /^About |careers/u }),
    ).not.toBeInTheDocument();
    const sourceLink = provenance?.querySelector("a");
    expect(sourceLink?.getAttribute("href")).toBe(`/go/job/${slug}?to=source`);
    expect(sourceLink).toHaveAttribute(
      "data-outbound-url",
      job.source.sourceUrl,
    );

    expect(screen.getByText("No pay in this listing")).toBeInTheDocument();
    expect(
      screen.getByText("First seen on Buffalo Projects"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("On Buffalo Projects since"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Posted by employer")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Something wrong?" }),
    ).toBeInTheDocument();

    // One rule with the lists: the employer's own site, or the job board.
    const { sourceIsEmployer } = jobSourceConfirmation(
      job,
      PUBLISHED_JOBS_SNAPSHOT,
    );
    const apply = screen.getByRole("link", {
      name: sourceIsEmployer ? "Apply at employer ↗" : "Apply on job board ↗",
    });
    expect(apply).toHaveAttribute("href", `/go/job/${slug}`);
    expect(apply).toHaveAttribute(
      "data-outbound-url",
      job.applicationUrl ?? job.url,
    );

    // JobPosting keeps pointing at this page, never at the counted redirect.
    for (const script of container.querySelectorAll(
      'script[type="application/ld+json"]',
    )) {
      expect(script.textContent).not.toContain("/go/");
    }
  });

  it("heads the page with the employer's own mark, never the listing source's picture", async () => {
    // A job board lists many employers; its picture is none of theirs.
    const boardJobs = PUBLISHED_JOBS_SNAPSHOT.jobs.filter(
      (candidate) =>
        candidate.source.organization !== candidate.employer &&
        findKnownJob(jobSlug(candidate), SNAPSHOT_AT, BUNDLED_JOBS),
    );
    const marked = boardJobs.find((job) => organizationMark(job.employer));
    const unmarked = boardJobs.find((job) => !organizationMark(job.employer));
    if (!marked || !unmarked) {
      throw new Error("Expected board listings with and without a held mark");
    }
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);

    const withMark = render(
      await JobDetailPage({
        params: Promise.resolve({ jobId: jobSlug(marked) }),
      }),
    );
    // On the town's photo when it has one, else in its tile by the title.
    const logo = withMark.container.querySelector(
      `img[src="${organizationMark(marked.employer)?.src}"]`,
    );
    expect(logo).not.toBeNull();
    expect([marked.employer, `${marked.employer} logo`]).toContain(
      logo?.getAttribute("alt"),
    );
    withMark.unmount();

    const withoutMark = render(
      await JobDetailPage({
        params: Promise.resolve({ jobId: jobSlug(unmarked) }),
      }),
    );
    expect(
      withoutMark.queryByAltText(`${unmarked.employer} logo`),
    ).not.toBeInTheDocument();
    expect(
      withoutMark.container.querySelector('img[src^="/jobs/sources/"]'),
    ).toBeNull();
  });

  it("quotes the posting's skills and names its O*NET occupation with credit", async () => {
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) =>
        candidate.facts.skills.some(
          (skill) => skill.requirement === "required",
        ) &&
        candidate.classified.occupation?.value &&
        findKnownJob(jobSlug(candidate), SNAPSHOT_AT, BUNDLED_JOBS),
    );
    if (!job) {
      throw new Error("Expected an opening with skills and an occupation");
    }
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);

    render(
      await JobDetailPage({ params: Promise.resolve({ jobId: jobSlug(job) }) }),
    );

    expect(
      screen.getByRole("heading", { name: "Skills in the posting" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Required" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Occupation (O*NET)")).toBeInTheDocument();
    expect(
      screen.getByText(job.classified.occupation!.value!.title),
    ).toBeInTheDocument();
    // What we read, rather than found stated, says so in plain words.
    expect(
      screen.getByText(/They’re our automated reading of it/),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(/classified|by model|A model/);
    expect(
      screen.getByText(/Includes information from the O\*NET/),
    ).toBeInTheDocument();
  });

  it("shows no skills, occupation, or credit when the posting has none", async () => {
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) =>
        candidate.facts.skills.length === 0 &&
        !candidate.classified.occupation?.value &&
        findKnownJob(jobSlug(candidate), SNAPSHOT_AT, BUNDLED_JOBS),
    );
    if (!job) {
      throw new Error("Expected an opening without skills or an occupation");
    }
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);

    render(
      await JobDetailPage({ params: Promise.resolve({ jobId: jobSlug(job) }) }),
    );

    expect(screen.queryByText("Skills in the posting")).not.toBeInTheDocument();
    expect(screen.queryByText("Occupation (O*NET)")).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Includes information from the O\*NET/),
    ).not.toBeInTheDocument();
  });

  it("quotes what the posting says about pay and shows its town's photo in colour", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);
    const projection = bundledProjection();
    const inBuffalo = new Set(
      projection.data.jobs
        .filter((job) => job.locationPath?.endsWith("/buffalo"))
        .map((job) => job.detailPath.split("/").at(-1)),
    );
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) =>
        candidate.facts.pay?.quote &&
        employerStatedPay(candidate) &&
        inBuffalo.has(jobSlug(candidate)),
    );
    if (!job) {
      throw new Error("Expected a Buffalo opening with quoted pay");
    }

    const { container } = render(
      await JobDetailPage({ params: Promise.resolve({ jobId: jobSlug(job) }) }),
    );

    const section = screen
      .getByRole("heading", { name: "About this role" })
      .closest("section");
    expect(section).toHaveTextContent(
      `“${quoteWords(payQuote(job.facts.pay!.quote)!)}”`,
    );
    expect(
      container.querySelector('img[src="/places/buffalo.jpg"]'),
    ).not.toBeNull();
  });

  it("says a listing may be older when it was up before its source was read", async () => {
    const history = readBundledSnapshot("jobHistory", JobHistorySchema);
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) =>
        listedAtSourceStart(history, jobKey(candidate)) !== null &&
        findKnownJob(jobSlug(candidate), SNAPSHOT_AT, BUNDLED_JOBS),
    );
    if (!job) {
      throw new Error(
        "Expected an opening listed when its source was first read",
      );
    }
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);

    render(
      await JobDetailPage({ params: Promise.resolve({ jobId: jobSlug(job) }) }),
    );

    expect(screen.getByText("May have been open longer:")).toBeInTheDocument();
  });

  it("reports quoted description pay instead of claiming none", async () => {
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) =>
        !candidate.compensation &&
        candidate.facts.pay &&
        findKnownJob(jobSlug(candidate), SNAPSHOT_AT, BUNDLED_JOBS),
    );
    if (!job) {
      throw new Error(
        "Expected an opening with pay quoted from its description",
      );
    }
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);

    render(
      await JobDetailPage({ params: Promise.resolve({ jobId: jobSlug(job) }) }),
    );

    expect(
      screen.queryByText("No pay in this listing"),
    ).not.toBeInTheDocument();
  });

  it("keeps a posting without its text out of search", async () => {
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) =>
        !hasJobDescription(candidate) &&
        findKnownJob(jobSlug(candidate), SNAPSHOT_AT, BUNDLED_JOBS),
    );
    if (!job) {
      throw new Error("Expected an opening without a description");
    }
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);

    await expect(
      generateMetadata({ params: Promise.resolve({ jobId: jobSlug(job) }) }),
    ).resolves.toMatchObject({ robots: { index: false, follow: true } });
  });

  it("gives postings that share a title and employer different titles", async () => {
    const live = PUBLISHED_JOBS_SNAPSHOT.jobs.filter(
      (candidate) =>
        hasJobDescription(candidate) &&
        findKnownJob(jobSlug(candidate), SNAPSHOT_AT, BUNDLED_JOBS),
    );
    const groups = new Map<string, typeof live>();
    for (const job of live) {
      const key = `${job.title}|${employerName(job)}`;
      groups.set(key, [...(groups.get(key) ?? []), job]);
    }
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);

    let distinct = 0;
    for (const group of [...groups.values()].filter(
      (jobs) => jobs.length > 1,
    )) {
      const titles = await Promise.all(
        group.map(async (job) => {
          const metadata = await generateMetadata({
            params: Promise.resolve({ jobId: jobSlug(job) }),
          });
          return AbsoluteTitleSchema.parse(metadata.title).absolute;
        }),
      );
      expect(titles.every((title) => title.startsWith(group[0]!.title!))).toBe(
        true,
      );
      if (new Set(titles).size === titles.length) {
        distinct += 1;
      }
    }
    // Most same-titled groups part on a stated unit, site, shift or town.
    expect(distinct).toBeGreaterThan(0);
  });
});

describe("job detail links to the head hubs", () => {
  it("links a stated part-time opening to its town and regional part-time pages", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SNAPSHOT_AT);
    const projection = bundledProjection();
    const opening = projection.data.jobs.find(
      (job) => job.employmentType === "part_time" && job.locationPath,
    )!;
    const town = opening.locationPath!.split("/").at(-1)!;
    expect(getTownFacetPage("part-time", town, projection)).not.toBeNull();
    render(
      await JobDetailPage({
        params: Promise.resolve({
          jobId: opening.detailPath.split("/").at(-1)!,
        }),
      }),
    );
    expect(
      screen.getByRole("link", { name: `Jobs in ${opening.city}` }),
    ).toHaveAttribute("href", opening.locationPath);
    expect(
      screen.getByRole("link", { name: `Part-time jobs in ${opening.city}` }),
    ).toHaveAttribute("href", `/jobs/part-time/${town}`);
    expect(
      screen.getByRole("link", { name: "Part-time jobs in Buffalo & WNY" }),
    ).toHaveAttribute("href", "/jobs/part-time");
  });
});

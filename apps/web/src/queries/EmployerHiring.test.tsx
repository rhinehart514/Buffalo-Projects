import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EmployerHiring } from "./EmployerHiring";

import type { BuffaloNowJob, BuffaloNowProjection } from "@/queries/buffaloNow";
import {
  employerHiringFacts,
  hiringAnswers,
  hiringFaqPage,
} from "@/queries/employerCareers";
import { getJobCollectionProjection } from "@/queries/jobCollections";

const CHECKED_AT = "2026-10-19T12:00:00.000Z";

function topsJob(
  id: string,
  title: string,
  city: string,
  pay: string | null,
  postedPay: BuffaloNowJob["postedPay"],
): BuffaloNowJob {
  return {
    id,
    title,
    description: null,
    employer: "Tops Friendly Markets",
    organizationId: "tops",
    location: `${city}, NY, US`,
    city,
    pay,
    postedPay,
    deadline: null,
    applicationUrl: `https://careers.northeastgrocery.com/Tops/job/${id}/`,
    sourceId: "tops",
    sourceUrl: "https://www.topsmarkets.com/hiring",
    sourceName: "Tops Friendly Markets",
    checkedAt: CHECKED_AT,
    detailPath: `/jobs/${id}`,
    image: null,
    employerPath: "/jobs/employer/tops-friendly-markets",
    locationPath: `/jobs/location/${city.toLowerCase()}`,
    sectorPath: "/jobs/sector/retail",
    sector: "retail",
    employmentType: "part_time",
  };
}

const JOBS: readonly BuffaloNowJob[] = [
  topsJob("a", "Store Associate #224 Maple Road", "Amherst", "$16.00 an hour", {
    min: 16,
    max: 16,
    period: "hour",
    currency: "USD",
  }),
  topsJob(
    "b",
    "Part Time Cake Decorators Clerk Store #224",
    "Amherst",
    "$16.00 an hour",
    { min: 16, max: 16, period: "hour", currency: "USD" },
  ),
  topsJob(
    "c",
    "Store Associate #42 University Plaza",
    "Amherst",
    "$16.50 an hour",
    { min: 16.5, max: 16.5, period: "hour", currency: "USD" },
  ),
  topsJob("d", "Staff Pharmacist", "Amherst", "$55.00–$72.00 an hour", {
    min: 55,
    max: 72,
    period: "hour",
    currency: "USD",
  }),
  topsJob("e", "Store Associate #76 Seneca St.", "Buffalo", null, null),
];

const BUFFALO_NOW: BuffaloNowProjection = {
  contractVersion: "1.0.0",
  id: "public.buffalo-now",
  kind: "buffalo-now",
  version: "1.0.0",
  generatedAt: CHECKED_AT,
  scope: { kind: "public" },
  evidence: [{ sourceId: "tops", observedAt: CHECKED_AT }],
  data: {
    asOf: CHECKED_AT.slice(0, 10),
    activeDomains: ["jobs", "events"],
    counts: { currentOpenings: JOBS.length, upcomingEvents: 0 },
    jobs: JOBS,
    events: [],
    jobsEvidence: { status: "current", checkedAt: CHECKED_AT },
  },
};

const TOPS = getJobCollectionProjection(
  "employer",
  "tops-friendly-markets",
  BUFFALO_NOW,
)!;

describe("EmployerHiring", () => {
  it("answers hiring questions and lists openings by store", () => {
    render(<EmployerHiring projection={TOPS} />);

    expect(
      screen.getByText("Is Tops Friendly Markets hiring?"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Buffalo Projects shows 5 current openings/u),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/hourly roles \$16–\$72 an hour/u),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Tops Friendly Markets careers page/u }),
    ).toHaveAttribute("href", "https://www.topsmarkets.com/hiring");

    const byStore = screen.getByText("Openings by store").closest("details")!;
    fireEvent.click(screen.getByText("Openings by store"));
    expect(
      within(byStore).getByText("Store #224 Maple Road"),
    ).toBeInTheDocument();
    expect(
      within(byStore).getByText(/1 more name no store/u),
    ).toBeInTheDocument();
    expect(
      within(byStore).getByRole("link", {
        name: "Part Time Cake Decorators Clerk Store #224",
      }),
    ).toHaveAttribute("href", "/jobs/b");
  });

  it("shows every answer its FAQ data repeats", () => {
    render(<EmployerHiring projection={TOPS} />);
    const faq = hiringFaqPage(
      hiringAnswers(employerHiringFacts(TOPS)),
      "https://buffaloprojects.com/organizations/tops",
    );
    for (const entry of faq.mainEntity) {
      expect(screen.getByText(entry.acceptedAnswer.text)).toBeInTheDocument();
    }
  });

  it("lists towns only when there are more than the answer names", () => {
    const { rerender } = render(<EmployerHiring projection={TOPS} />);
    expect(
      screen.queryByRole("region", { name: "Openings by town" }),
    ).toBeNull();

    const towns = [
      "Amherst",
      "Buffalo",
      "Cheektowaga",
      "Depew",
      "Elma",
      "Hamburg",
    ];
    const jobs = towns.map((town) =>
      topsJob(town.toLowerCase(), "Cashier", town, null, null),
    );
    rerender(
      <EmployerHiring
        projection={
          getJobCollectionProjection("employer", "tops-friendly-markets", {
            ...BUFFALO_NOW,
            data: { ...BUFFALO_NOW.data, jobs },
          })!
        }
      />,
    );
    expect(
      within(
        screen.getByRole("region", { name: "Openings by town" }),
      ).getByText("Hamburg"),
    ).toBeInTheDocument();
  });
});

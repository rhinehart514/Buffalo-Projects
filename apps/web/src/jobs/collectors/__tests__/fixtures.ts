export const workdaySearchPage = {
  total: 1,
  jobPostings: [
    {
      title: "Digital Product Analyst",
      externalPath: "/job/Buffalo-NY/Digital-Product-Analyst_R-39258",
      bulletFields: ["R-39258"],
      locationsText: "Buffalo, NY",
      postedOn: "Posted 2 days ago",
      timeType: "Full time",
    },
  ],
};

export const workdayDetail = {
  jobPostingInfo: {
    title: "Digital Product Analyst",
    jobReqId: "R-39258",
    externalUrl: [
      "https://careers.example.test/en-US/External_Career_Site/job/",
      "Buffalo-NY/Digital-Product-Analyst_R-39258#apply",
    ].join(""),
    location: "Buffalo, NY",
    timeType: "Full time",
    jobDescription: "Analyze product outcomes for a Buffalo team.",
    salary: "$70,000 - $82,000 annual",
    postedOn: "2026-08-08",
    closingDate: "2026-08-31",
  },
};

export const greenhousePage = {
  jobs: [
    {
      id: 4761903007,
      title: "Executive Producer",
      absolute_url: "https://job-boards.greenhouse.io/example/jobs/4761903007",
      location: { name: "Buffalo, NY" },
      content: "Produce local news programming.",
      first_published: "2026-08-01T12:00:00Z",
    },
    {
      id: 4761903008,
      title: "Newsroom Intern",
      absolute_url: "https://job-boards.greenhouse.io/example/jobs/4761903008",
      location: { name: "Remote - New York, NY" },
      content: "Support the newsroom team.",
      employment_type: "Internship",
    },
  ],
};

export const leverPage = [
  {
    id: "4961d0fe-1a29-44bd-83d3-acf84c39664d",
    text: "Senior Technical Recruiter (Contract)",
    hostedUrl:
      "https://jobs.lever.co/example/4961d0fe-1a29-44bd-83d3-acf84c39664d",
    applyUrl:
      "https://jobs.lever.co/example/4961d0fe-1a29-44bd-83d3-acf84c39664d/apply",
    categories: {
      location: "New York, NY or Remote",
      commitment: "Contract",
    },
    workplaceType: "remote",
    descriptionPlain: "Recruit technical talent.",
    createdAt: 1782000000000,
  },
  {
    id: "af3c256d-62e4-4b53-8329-c7a8d187301e",
    text: "Sr. GRC Engineer",
    hostedUrl:
      "https://jobs.lever.co/example/af3c256d-62e4-4b53-8329-c7a8d187301e",
    categories: {
      location: "New York, NY",
      commitment: "Full-time",
    },
    workplaceType: "onsite",
    descriptionPlain: "Build security controls.",
  },
];

export function considerJob(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  const jobId =
    typeof overrides["jobId"] === "string" ? overrides["jobId"] : "consider-1";
  return {
    applicationWindow: { status: "accepting" },
    applyUrl: `https://jobs.43north.org/jobs/example/${jobId}`,
    companyDomain: "example-portfolio.test",
    companyId: "Example Portfolio",
    companyName: "Example Portfolio",
    companySlug: "example-portfolio",
    locations: ["Buffalo, NY, USA"],
    salary: {
      period: { label: "Year", value: "year" },
      minValue: 70000,
      maxValue: 95000,
      currency: { label: "USD", value: "USD" },
    },
    timeStamp: "2026-08-10T00:00:00Z",
    title: "Example Portfolio Engineer",
    url: `https://jobs.43north.org/jobs/example/${jobId}`,
    jobId,
    remote: false,
    hybrid: false,
    ...overrides,
  };
}

export function considerPage(
  jobs: Record<string, unknown>[],
  total: number,
  sequence?: string,
): Record<string, unknown> {
  return {
    total,
    jobs,
    meta: sequence ? { size: jobs.length, sequence } : { size: jobs.length },
  };
}

export const jsonLdHtml = `<!doctype html>
<html><head>
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "JobPosting",
  "identifier": {"@type": "PropertyValue", "value": "R-7788"},
  "title": "Research Coordinator",
      "url":
        "https://careers.example.test/jobs/research-coordinator-R-7788#top",
  "datePosted": "2026-08-09",
  "validThrough": "2026-09-01",
  "hiringOrganization": {"@type": "Organization", "name": "Example Research Institute"},
  "jobLocationType": "TELECOMMUTE",
  "applicantLocationRequirements": {"@type": "Country", "name": "US"},
  "baseSalary": {
    "@type": "MonetaryAmount",
    "currency": "USD",
    "value": {
      "@type": "QuantitativeValue",
      "minValue": 60000,
      "maxValue": 72000,
      "unitText": "YEAR"
    }
  },
  "description": "Coordinate public research projects."
}
</script>
</head></html>`;

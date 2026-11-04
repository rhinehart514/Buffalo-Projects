import additions from "./catalog-additions.json";
import { opportunitySchema, type ActionOpportunity } from "./contracts";

const metadata = (id: string, label: string, name: string) => ({
  id,
  label,
  url: `https://data.buffalony.gov/api/views/${id}.json`,
  checks: [
    { kind: "json-field" as const, path: ["id"], expected: id },
    { kind: "json-field" as const, path: ["name"], expected: name },
    {
      kind: "json-field" as const,
      path: ["licenseId"],
      expected: "USGOV_WORKS",
    },
  ],
  facts: [
    `The City of Buffalo publishes ${name}.`,
    "The source labels the dataset Public Domain U.S. Government.",
  ],
  license: "Public Domain U.S. Government",
  limitations: [
    "Retrieval time is not the date an underlying activity occurred.",
  ],
});
const common = {
  schemaVersion: 1 as const,
  revision: 1,
  region: "Buffalo and Western New York",
  validUntil: "2026-12-04T21:00:00.000Z",
  deadline: null,
  eligibility: [],
  constraints: [],
  hypotheses: [],
  skills: [],
  discovery: {
    recordIds: [],
    observationIds: [],
    reasoning:
      "Followed regional discovery source metadata, checked authoritative publisher evidence, and prepared a bounded action. This publication is reviewed; the regional engine does not automatically publish its hypotheses.",
  },
};
const items: unknown[] = [
  {
    ...common,
    id: "wilson-design-access-2027",
    title: "Prepare an outdoor-access funding application",
    summary:
      "Turn a real walkability, bikeability or outdoor-access project into an editable application packet for an open WNY grant.",
    opportunityType: "Funding preparation",
    origin: "published-offer",
    who: "A qualifying WNY nonprofit or government agency with an outdoor-access project. An individual builder can help prepare a packet with an eligible organization; individuals cannot apply directly.",
    actionLabel: "Prepare my application packet",
    expectedOutput:
      "An editable project narrative, eligibility checklist, measurable-impact plan and line-item budget for applicant review.",
    deadline: "2026-11-30T21:00:00.000Z",
    validUntil: "2026-11-30T21:00:00.000Z",
    eligibility: [
      "Confirm the applicant is a qualifying WNY 501(c)(3) nonprofit or government agency.",
      "Confirm the project fits Design and Access; individuals are not direct applicants.",
      "Confirm required land-owner permission before proposing changes to land.",
    ],
    constraints: [
      "Requests are $10,000–$50,000; eligibility and award decisions belong to the funder.",
      "Playgrounds, sports facilities and community gardens are excluded from this category.",
      "The packet is preparation only. Submission, certifications, accounts and outreach require your separate action.",
      "The source states 4 PM; the displayed countdown interprets this as local Eastern time. Confirm directly with the funder.",
    ],
    hypotheses: [
      "Preparing a clearer evidence-led project may improve readiness, but no eligibility, partner interest or award is established.",
    ],
    skills: ["Writing", "Budgeting", "Community research", "Accessibility"],
    sources: [
      {
        id: "cfgb-design-access",
        label:
          "Community Foundation for Greater Buffalo — official requirements",
        url: "https://www.cfgb.org/nonprofits/grants/ralph-wilson-legacy/",
        checks: [
          { kind: "text-includes", expected: "Process is open" },
          { kind: "text-includes", expected: "November 30, 2026, at 4 PM" },
          { kind: "text-includes", expected: "501(c)(3)" },
        ],
        facts: [
          "The current application process is open.",
          "The published deadline is November 30, 2026, at 4 PM.",
          "The Design and Access category supports qualifying organizational applicants.",
        ],
        limitations: [
          "The official application and applicant certification control eligibility.",
          "This working packet does not submit an application.",
        ],
      },
    ],
    steps: [
      {
        id: "eligibility",
        title: "Confirm the actual applicant",
        instruction:
          "Record the eligible organization, its status, project fit and missing permissions. Leave unknown facts blank.",
        evidenceRequired:
          "Applicant-supplied eligibility answers and a current check of official requirements.",
      },
      {
        id: "draft",
        title: "Make the first working packet",
        instruction:
          "Use a real project description, a measurable beneficiary estimate and at least one sourced budget line. Edit the generated packet rather than treating it as a finished application.",
        evidenceRequired:
          "A saved draft with real applicant-supplied information.",
      },
      {
        id: "review",
        title: "Review before submitting",
        instruction:
          "Have the authorized applicant check every claim, attachment and certification in the official portal.",
        evidenceRequired: "Applicant review; no automatic submission.",
      },
    ],
    starter: {
      kind: "application-workbook",
      datasets: [],
      questions: [
        "Applicant legal name and qualifying status (confirm; do not infer)",
        "Project name (100 characters)",
        "Organization purpose (500 characters)",
        "One-sentence request (300 characters)",
        "Requested amount and date funds are needed",
        "Community need and quantified beneficiaries (2000 characters)",
        "Connection to Design and Access objectives (1000 characters)",
        "Activities and timeline (3000 characters)",
        "Team qualifications and coordination (2000 characters)",
        "Measurable impacts (1500 characters)",
        "Sustainability (1500 characters)",
        "Partial-funding priorities, other funding and organizational contribution",
        "Required attachments, permissions and authorized certification checklist",
      ],
      notes: [
        "Field limits are summarized from the current public application preview. Consult the official form before submission.",
        "Never invent an EIN, finances, beneficiaries, partners, permissions or outcomes.",
        "The public preview excludes projects needing funding before May 1, 2027. Confirm the current official application.",
      ],
    },
  },
  {
    ...common,
    id: "buffalo-trades-validation",
    title: "Build a trade-coverage tool, then test a business question",
    summary:
      "Start with a working explorer of licensed-trade counts. Use it to frame a demand question that you can test with real people.",
    opportunityType: "Business research and useful software",
    origin: "build-invitation",
    who: "A builder curious about local services, a prospective business owner or someone who can make public information easier to use.",
    actionLabel: "Build my trade explorer",
    expectedOutput:
      "A working offline explorer with source data, a demand-validation worksheet and an editable first business hypothesis.",
    eligibility: [
      "Anyone can prototype with the published public-domain aggregates. Running a trade business requires separate licensing, insurance and other checks.",
    ],
    constraints: [
      "License counts do not establish capacity, service quality, available workers or unmet demand.",
      "Only category/status aggregates are included; no applicant names or phones.",
      "This is a Buffalo Projects build invitation, not a request from the city or a contractor.",
    ],
    hypotheses: [
      "A difference between license categories may suggest a question worth testing. It does not establish an underserved trade or a willing buyer.",
    ],
    skills: ["Data", "Web development", "Customer research"],
    sources: [
      metadata(
        "xu7s-vsr5",
        "City contractor-license registry",
        "Licensed Contractors in the City of Buffalo (General, Home, Handyman, Light Commercial)",
      ),
    ],
    steps: [
      {
        id: "question",
        title: "Choose a falsifiable question",
        instruction:
          "Use the explorer to choose a trade and record what the source does and does not establish.",
        evidenceRequired:
          "One explicit question and the source observation behind it.",
      },
      {
        id: "build",
        title: "Make the tool useful to someone",
        instruction:
          "Edit the working explorer or its notes for a specific user task, then save your first version.",
        evidenceRequired:
          "A working artifact you have actually opened and used.",
      },
      {
        id: "validate",
        title: "Test demand before calling it a business",
        instruction:
          "With consent, learn about a real service delay, an alternative and willingness to pay. Prepare outreach only; do not send automatically.",
        evidenceRequired:
          "Actual user feedback, recorded with permission; no inferred demand.",
      },
    ],
    starter: {
      kind: "data-explorer",
      datasets: [
        {
          label: "Licensed-trade counts",
          sourceId: "xu7s-vsr5",
          url: "https://data.buffalony.gov/resource/xu7s-vsr5.json?$select=description,status,count(*)%20AS%20licenses&$group=description,status&$limit=50",
          columns: [
            { key: "description", label: "Trade category" },
            { key: "status", label: "License status" },
            { key: "licenses", label: "Published license count" },
          ],
          description:
            "Category/status aggregates from the city registry; not a measure of demand or available capacity.",
        },
      ],
      questions: [
        "Which service problem do I want to investigate?",
        "What does this source actually establish?",
        "What would disprove my business hypothesis?",
        "What work is repeatedly delayed, and what do people use instead?",
        "What licensing, insurance, cost and price assumptions need direct confirmation?",
        "What did an actual consenting person say after trying my first version?",
      ],
      notes: [
        "Do not rank individual contractors or infer that a category is underserved.",
        "This artifact is a starting point. Customer demand remains unverified.",
      ],
    },
  },
  {
    ...common,
    id: "buffalo-parking-accessibility",
    title: "Make parking evidence easier to understand",
    summary:
      "Build and test a clear district-level explorer from public enforcement records, while keeping history separate from current parking rules.",
    opportunityType: "Civic explanation and accessibility",
    origin: "build-invitation",
    who: "A builder interested in accessible explanations, neighborhood research or public-data tools.",
    actionLabel: "Build my evidence explorer",
    expectedOutput:
      "A working offline district explorer plus a worksheet for testing an explanation with a consenting reader.",
    eligibility: [
      "Anyone can prototype using the published public-domain aggregates.",
    ],
    constraints: [
      "The dataset covers enforcement history from 2018 onward. Summons counts are not current rules or proof of confusion.",
      "Only district-level aggregates are included; no vehicle or individual address data.",
      "This is a Buffalo Projects build invitation, not an official city commission.",
    ],
    hypotheses: [
      "An enforcement pattern may suggest an explanation or accessibility question. Causes, current need and willingness to pay require fresh evidence.",
    ],
    skills: ["Accessibility", "Data visualization", "Writing", "User research"],
    sources: [
      metadata(
        "eeyh-wdex",
        "City alternate-parking enforcement data",
        "Alternate Street Parking Violations - 2018 Onward",
      ),
    ],
    steps: [
      {
        id: "scope",
        title: "Choose one reader and one task",
        instruction:
          "Pick a district and state what you want a reader to understand. Record the limits of historical enforcement counts.",
        evidenceRequired: "A specific user task and a source-backed statement.",
      },
      {
        id: "build",
        title: "Create a working explanation",
        instruction:
          "Use the included explorer, edit its accompanying explanation and save a first version.",
        evidenceRequired:
          "A working artifact and a clear separation of evidence from interpretation.",
      },
      {
        id: "test",
        title: "Check comprehension with a person",
        instruction:
          "Ask a consenting reader to try the explanation. Verify any actual parking instruction directly against current authoritative rules.",
        evidenceRequired:
          "Observed feedback and a current authoritative rule source if you give instructions.",
      },
    ],
    starter: {
      kind: "data-explorer",
      datasets: [
        {
          label: "District-level alternate-parking summonses",
          sourceId: "eeyh-wdex",
          url: "https://data.buffalony.gov/resource/eeyh-wdex.json?$select=viodesc,council_district,count(*)%20AS%20summonses&$group=viodesc,council_district&$order=summonses%20DESC&$limit=30",
          columns: [
            { key: "viodesc", label: "Recorded violation description" },
            { key: "council_district", label: "District" },
            { key: "summonses", label: "Historical summons count" },
          ],
          description:
            "Historical enforcement aggregates from 2018 onward. This is not a current street-rule lookup.",
        },
      ],
      questions: [
        "Who is my intended reader and what task are they trying to complete?",
        "Which historical pattern can I describe without guessing its cause?",
        "What must I verify using current official parking rules?",
        "What did a consenting reader understand or misunderstand?",
      ],
      notes: [
        "Never infer parking legality from a historical summons.",
        "Do not claim current agency demand, predicted enforcement or a verified access barrier.",
      ],
    },
  },
];
const base = items.map((item) => opportunitySchema.parse(item));
const catalog = [
  ...base,
  ...additions
    .map((item) => opportunitySchema.parse(item))
    .filter((item) => !base.some((existing) => existing.id === item.id)),
];
export function listCatalog(): ActionOpportunity[] {
  return globalThis.structuredClone(catalog);
}
export function getOpportunity(id: string): ActionOpportunity | undefined {
  const found = catalog.find((item) => item.id === id);
  return found ? globalThis.structuredClone(found) : undefined;
}

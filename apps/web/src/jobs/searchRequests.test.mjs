import assert from "node:assert/strict";
import test from "node:test";
import {
  interpretJobRequest,
  jobArguments,
  readJobs,
  searchJobs,
} from "./searchRequests.mjs";
import { SourceCache } from "../events/searchCache.mjs";
const { Response } = globalThis;

test("job questions become typed filters; unknown constraints ask instead of widening", () => {
  assert.deepEqual(interpretJobRequest("<@U123> remote design jobs").criteria, {
    workMode: "remote",
    role: "design",
  });
  assert.deepEqual(
    interpretJobRequest("jobs paying over 60k in Buffalo").criteria,
    {
      minAnnualPay: 60000,
      payLabel: "$60k+",
      location: "Buffalo",
    },
  );
  assert.deepEqual(
    interpretJobRequest("give me 5 remote jobs paying over $25/hour").criteria,
    {
      minAnnualPay: 52000,
      payLabel: "$25/hour+",
      limit: 5,
      workMode: "remote",
    },
  );
  assert.deepEqual(interpretJobRequest("3 software engineer jobs").criteria, {
    limit: 3,
    role: "software engineer",
  });
  assert.equal(
    interpretJobRequest("tech internships").criteria.opportunityKind,
    "internship",
  );
  assert.equal(
    interpretJobRequest("nursing jobs without a degree").criteria
      .noDegreeRequired,
    true,
  );
  assert.match(interpretJobRequest("part-time jobs").help, /part-time/);
  assert.match(
    interpretJobRequest("jobs paying over 60").help,
    /an hour or 60k/,
  );
  assert.match(
    interpretJobRequest("jobs for underwater basket weavers").help,
    /underwater/,
  );
  assert.match(interpretJobRequest("20 remote jobs").help, /between 1 and 10/);
});

test("follow-ups refine the same person's previous job criteria only when phrased as one", () => {
  const previous = { workMode: "remote", role: "design" };
  assert.deepEqual(interpretJobRequest("only hybrid ones", previous).criteria, {
    workMode: "hybrid",
    role: "design",
  });
  assert.deepEqual(interpretJobRequest("hybrid jobs", previous).criteria, {
    workMode: "hybrid",
  });
});

test("the reader sends only typed filters and shows pay only when the employer posted it", async () => {
  let sent;
  const job = (id, extra) => ({
    id,
    title: `Designer ${id}`,
    employer: "Acme",
    location: { display: "Buffalo, NY", workMode: "remote" },
    workMode: "remote",
    applicationUrl: `https://acme.example/jobs/${id}`,
    facts: { pay: null },
    compensation: null,
    ...extra,
  });
  const fetcher = async (_url, options) => {
    sent = JSON.parse(options.body).params;
    return new Response(
      JSON.stringify({
        result: {
          structuredContent: {
            jobs: [
              job("posted", {
                facts: {
                  pay: {
                    value: {
                      min: 70000,
                      max: 90000,
                      period: "year",
                      currency: "USD",
                    },
                  },
                },
              }),
              job("estimated", {
                compensation: {
                  min: 80000,
                  max: 90000,
                  period: "year",
                  currency: "USD",
                  provenance: "estimated",
                },
              }),
              job("disclosed", {
                compensation: {
                  min: 30,
                  max: null,
                  period: "hour",
                  currency: "USD",
                  provenance: "disclosed",
                },
              }),
              job("unsafe", { applicationUrl: "http://acme.example/x" }),
            ],
            pagination: { totalMatching: 4 },
            coverage: { checkedAt: "2026-11-10T12:00:00Z" },
          },
        },
      }),
    );
  };
  const { rows, meta } = await readJobs(
    { workMode: "remote", role: "design" },
    { fetcher },
  );
  assert.equal(sent.name, "search_jobs");
  assert.deepEqual(sent.arguments, {
    sort: "newest",
    limit: 20,
    workMode: "remote",
    query: "design",
  });
  assert.deepEqual(
    rows.map((row) => row.id),
    ["posted", "estimated", "disclosed"],
  );
  assert.equal(rows[1].pay, null, "estimated pay is never shown");
  assert.equal(rows[2].pay.period, "hour");
  assert.equal(meta.total, 4);
  const paid = await readJobs({ minAnnualPay: 60000 }, { fetcher });
  assert.equal(sent.arguments.payDisclosed, true);
  assert.deepEqual(
    paid.rows.map((row) => row.id),
    ["posted", "disclosed"],
  );
  const result = await searchJobs(
    { workMode: "remote" },
    { cache: new SourceCache(), fetcher },
  );
  assert.equal(result.total, 4);
  assert.equal(result.checkedAt, "2026-11-10T12:00:00Z");
});

test("job arguments never carry free text beyond the role vocabulary", () => {
  const { criteria } = interpretJobRequest(
    "remote ux jobs in Amherst paying over 50k",
  );
  assert.deepEqual(jobArguments(criteria), {
    sort: "newest",
    limit: 20,
    workMode: "remote",
    minAnnualPay: 50000,
    location: "Amherst",
    payDisclosed: true,
    query: "ux",
  });
});

test("a negated filter is never read as the filter; nearest searches are offered", async () => {
  const { interpretJobRequest } = await import("./searchRequests.mjs");
  const asked = interpretJobRequest(
    "is there any jobs that are 90k and remote that are not entry level in tech field?",
  );
  assert.equal(asked.criteria, undefined);
  assert.match(asked.help, /“not entry level”/);
  assert.match(asked.help, /remote mid-level tech jobs paying over \$90k/);
  const previous = {
    workMode: "remote",
    seniority: "entry",
    techOnly: true,
    minAnnualPay: 90000,
    payLabel: "$90k+",
  };
  assert.match(
    interpretJobRequest("anything that is not entry level?", previous, {
      followUp: true,
    }).help,
    /remote senior tech jobs paying over \$90k/,
  );
  assert.match(interpretJobRequest("jobs not remote").help, /hybrid jobs/);
  for (const allowed of [
    "jobs with no degree",
    "nonprofit jobs",
    "remote jobs no less than 85k",
  ])
    assert.ok(interpretJobRequest(allowed).criteria, allowed);
});

test("a search with no openings offers the nearest one that has some", async () => {
  const { widerJobSearch } = await import("./searchRequests.mjs");
  const fetcher = async (_url, init) => {
    const args = JSON.parse(init.body).params.arguments;
    const total = args.seniority ? 0 : 5;
    return new Response(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        result: {
          structuredContent: {
            jobs: [],
            pagination: { totalMatching: total },
            coverage: {},
          },
        },
      }),
      { headers: { "content-type": "application/json" } },
    );
  };
  const wider = await widerJobSearch(
    {
      workMode: "remote",
      seniority: "entry",
      minAnnualPay: 90000,
      payLabel: "$90k+",
    },
    { fetcher },
  );
  assert.deepEqual(wider, {
    without: "the level",
    total: 5,
    phrase: "remote jobs paying over $90k",
  });
});

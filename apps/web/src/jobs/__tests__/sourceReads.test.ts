import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { readSource } from "../accuracy/sourceRead";

async function read(html: string) {
  return readSource(
    {
      url: "https://careers.example.com/us/en/job/JR1",
      applicationUrl: null,
    },
    { fetcher: () => Promise.resolve(new Response(html)), retries: 0 },
  );
}

const posting = (salary: string) =>
  `<script type="application/ld+json">{"@type":"JobPosting","title":"Engineer","baseSalary":${salary},"description":"${"Work. ".repeat(60)}"}</script>`;

describe("reading a posting page", () => {
  it("ignores Phenom's hidden filled notice on an open posting", async () => {
    const seen = await read(
      `<script>{"jobDetail":{"status":200,"hits":1}}</script><h2>We're sorry… the job you are trying to apply for has been filled.</h2>${posting("null")}`,
    );
    expect(seen.kind).toBe("posting");
  });

  it("still reads a closed notice in the page itself", async () => {
    const seen = await read("<p>This job is no longer available.</p>");
    expect(seen.kind).toBe("closed");
  });

  it("reads pay written with thousands separators", async () => {
    const seen = await read(
      posting(
        '{"@type":"MonetaryAmount","currency":"USD","value":{"unitText":"YEAR","minValue":"220,000","maxValue":"300,000"}}',
      ),
    );
    expect(seen.kind === "posting" && seen.posting.payAmounts).toEqual([
      220000, 300000,
    ]);
  });
});

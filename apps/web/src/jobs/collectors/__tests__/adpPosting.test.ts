import "@/lib/http/testRobots";

import { expect, it } from "vitest";

import { readSource } from "../../accuracy/sourceRead";

const URL_ =
  "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=abc&ccId=19000101_000001&jobId=500&lang=en_US";

// A healthy board can briefly answer an empty list. The list alone must not
// be the second opinion that removes every job it left out (secondLook.ts).
it("never calls an ADP posting closed at the source because the list lacks it", async () => {
  const body = JSON.stringify({
    jobRequisitions: [],
    meta: { startSequence: 0, completeIndicator: true, totalNumber: 0 },
  });
  const seen = await readSource(
    { url: URL_, applicationUrl: URL_ },
    {
      retries: 0,
      fetcher: (url) => {
        const response = new Response(body, {
          headers: { "content-type": "application/json" },
        });
        return Promise.resolve({
          ok: true,
          status: 200,
          url,
          headers: response.headers,
          body: response.body,
          text: () => response.text(),
        });
      },
    },
  );
  expect(seen).toMatchObject({ kind: "closed", evidence: "off-the-list" });
});

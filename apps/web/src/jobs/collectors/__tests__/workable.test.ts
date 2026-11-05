import "@/jobs/collectors/testRobots";

import { describe, expect, it, vi } from "vitest";

import { collectWorkableJobsResult, WORKABLE_FEED_URL } from "../workable";
import { WorkableXmlStream } from "../workableXmlStream";

const row = (extra = "", id = "ABC") =>
  `<job><title><![CDATA[Café </job> <b>Engineer</b>]]></title><referencenumber>${id}</referencenumber><url><![CDATA[https://apply.workable.com/j/${id}?keep=1]]></url><company>Employer &amp; Co</company><city>Buffalo</city><state>NY</state><country>US</country>${extra}</job>`;
const robots = {
  check: vi.fn(async () => ({ allowed: true as const, rule: null })),
};
function options(xml: string, chunkSize = 7) {
  const bytes = new TextEncoder().encode(xml);
  const text = vi.fn(() => {
    throw new Error("Must never buffer");
  });
  const fetcher = vi.fn(async () => ({
    ok: true,
    status: 200,
    url: WORKABLE_FEED_URL,
    text,
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < bytes.length; i += chunkSize) {
          controller.enqueue(bytes.slice(i, i + chunkSize));
        }
        controller.close();
      },
    }),
  }));
  return { fetcher, robots };
}
describe("Workable bounded streaming", () => {
  it("admits source-stated WNY ZIPs beyond the 14xxx prefix", async () => {
    const result = await collectWorkableJobsResult(
      {},
      options(
        `<source>${row("<postalcode>14895</postalcode>").replace("Buffalo", "Wellsville")}</source>`,
      ),
    );
    expect(result.jobs).toHaveLength(1);
    expect(result.metrics.heldRows).toBe(0);
  });
  it("handles split CDATA, markup and UTF8, preserving URLs and row employer", async () => {
    const result = await collectWorkableJobsResult(
      {},
      options(`<source>${row()}</source>`, 1),
    );
    expect(result.status).toBe("complete");
    expect(result.jobs[0]).toMatchObject({
      externalId: "ABC",
      employer: "Employer & Co",
      title: "Café </job> <b>Engineer</b>",
      applicationUrl: "https://apply.workable.com/j/ABC?keep=1",
    });
  });
  it("deduplicates reference IDs and keeps relevant location relationships", async () => {
    const result = await collectWorkableJobsResult(
      {},
      options(
        `<source>${row()}${row().replace("Buffalo", "Amherst")}</source>`,
      ),
    );
    expect(result.jobs).toHaveLength(1);
    expect(result.metrics.locations.ABC).toHaveLength(2);
    expect(result.metrics.duplicateRows).toBe(1);
  });
  it.each([
    "<source>",
    `<source>${row()}`,
    `<source>${row()}</broken>`,
    `<source>${row()}</source>junk`,
    "",
    "<source><job><title>x</job></source>",
  ])("fails closed for incomplete/malformed XML %s", async (xml) => {
    const result = await collectWorkableJobsResult({}, options(xml));
    expect(result.status).not.toBe("complete");
    expect(result.truncated).toBe(true);
  });
  it("accepts valid zero", async () => {
    expect(
      (await collectWorkableJobsResult({}, options("<source/>"))).status,
    ).toBe("complete");
  });
  it("holds ambiguous/conflicting locations and excludes remote/nonNY/unsafe URLs", async () => {
    const rows = [
      row("<remote>true</remote>"),
      row().replace("NY", "CA"),
      row().replace("Buffalo", "Aurora"),
      row().replace("Buffalo", "ColdSpring"),
      row("<postalcode>68801</postalcode>"),
      row().replace(
        "https://apply.workable.com/j/ABC?keep=1",
        "http://127.0.0.1/private",
      ),
    ];
    const result = await collectWorkableJobsResult(
      {},
      options(`<source>${rows.join("")}</source>`),
    );
    expect(result.jobs).toHaveLength(0);
    expect(result.metrics.heldRows).toBeGreaterThanOrEqual(2);
  });
  it("preserves partial jobs on byte and job caps", async () => {
    const xml = `<source>${row()}${row("", "DEF")}</source>`;
    const capped = await collectWorkableJobsResult(
      { maxJobs: 1 },
      options(xml),
    );
    expect(capped.status).toBe("partial");
    expect(capped.truncated).toBe(true);
    expect(
      (
        await collectWorkableJobsResult(
          {},
          { ...options(xml), maxResponseBytes: 10 },
        )
      ).failures[0]?.code,
    ).toBe("response_too_large");
  });
  it("honors robots, host refusal and fetch failures", async () => {
    const opts = options("<source/>");
    const denied = await collectWorkableJobsResult(
      {},
      {
        ...opts,
        robots: {
          check: async () => ({
            allowed: false,
            reason: "unavailable",
            robotsUrl: "https://www.workable.com/robots.txt",
            detail: "failed",
          }),
        },
      },
    );
    expect(denied.failures[0]?.code).toBe("robots_unavailable");
    expect(opts.fetcher).not.toHaveBeenCalled();
    expect(
      (
        await collectWorkableJobsResult(
          {},
          { ...opts, allowedHosts: ["evil.test"] },
        )
      ).failures[0]?.code,
    ).toBe("unapproved_host");
    expect(
      (
        await collectWorkableJobsResult(
          {},
          {
            ...opts,
            fetcher: async () => {
              throw new Error("offline");
            },
          },
        )
      ).status,
    ).toBe("failed");
  });
  it("times out an injected reader that ignores abort", async () => {
    const result = await collectWorkableJobsResult(
      {},
      {
        robots,
        timeoutMs: 10,
        fetcher: async () => ({
          ok: true,
          status: 200,
          text: async () => "",
          body: new ReadableStream(),
        }),
      },
    );
    expect(result.failures[0]?.code).toBe("timeout");
  });
  it("refuses unexpected redirects, HTTP errors and non-stream bodies", async () => {
    for (const response of [
      { ok: true, status: 200, url: "https://evil.test/feed" },
      { ok: false, status: 302, url: WORKABLE_FEED_URL },
      { ok: false, status: 429, url: WORKABLE_FEED_URL },
    ]) {
      const result = await collectWorkableJobsResult(
        {},
        {
          robots,
          fetcher: async () => ({
            ...response,
            text: async () => "",
            body: new ReadableStream({
              start(controller) {
                controller.close();
              },
            }),
          }),
        },
      );
      expect(result.status).toBe("failed");
      expect(result.metrics.validXmlEnd).toBe(false);
    }
    expect(
      (
        await collectWorkableJobsResult(
          {},
          {
            robots,
            fetcher: async () => ({
              ok: true,
              status: 200,
              text: async () => "<source/>",
            }),
          },
        )
      ).status,
    ).toBe("failed");
  });
  it("rejects duplicate fields, invalid UTF8 and stream errors", async () => {
    expect(
      (
        await collectWorkableJobsResult(
          {},
          options(`<source>${row("<city>Amherst</city>")}</source>`),
        )
      ).status,
    ).toBe("failed");
    for (const broken of [false, true]) {
      const result = await collectWorkableJobsResult(
        {},
        {
          robots,
          fetcher: async () => ({
            ok: true,
            status: 200,
            text: async () => "",
            body: new ReadableStream<Uint8Array>({
              start(controller) {
                if (broken) {
                  controller.error(new Error("connection reset"));
                } else {
                  controller.enqueue(new Uint8Array([255]));
                  controller.close();
                }
              },
            }),
          }),
        },
      );
      expect(result.status).toBe("failed");
    }
  });
  it("bounds unclosed CDATA and refuses DTD", () => {
    expect(() =>
      new WorkableXmlStream(() => {}, 20).write(
        "<source><job><description><![CDATA[" + "x".repeat(100),
      ),
    ).toThrow();
    expect(() =>
      new WorkableXmlStream(() => {}).write("<!DOCTYPE source><source/>"),
    ).toThrow();
  });
});

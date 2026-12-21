import { describe, expect, it, vi } from "vitest";

import { GET as getEventTwin } from "./events/[eventId]/route";
import { GET as getJobTwin } from "./jobs/[jobId]/route";

import { markdownTwinRoute } from "@/composition/markdownTwin";
import { readEventContext } from "@/events/readContext";
import { jobPath, jobSlug } from "@/jobs/publicPresentation";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

const params = <T>(value: T) => ({ params: Promise.resolve(value) });

describe("Markdown twins", () => {
  it("rewrites only a job or event page's .md address", () => {
    expect(markdownTwinRoute("/jobs/acme-engineer-x1.md")).toBe(
      "/md/jobs/acme-engineer-x1",
    );
    expect(markdownTwinRoute("/events/show-2026-12-31.md")).toBe(
      "/md/events/show-2026-12-31",
    );
    expect(markdownTwinRoute("/jobs/acme-engineer-x1")).toBeNull();
    expect(markdownTwinRoute("/jobs/employer/acme.md")).toBeNull();
    expect(markdownTwinRoute("/bring.md")).toBeNull();
  });

  it("serves a job as noindex Markdown with its facts, source and canonical page", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt));
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs[0]!;
    const slug = jobSlug(job);
    const response = await getJobTwin(
      new Request("https://x"),
      params({ jobId: slug }),
    );
    vi.useRealTimers();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/markdown");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(response.headers.get("Link")).toBe(
      `<https://buffaloprojects.com${jobPath(job)}>; rel="canonical"`,
    );
    const body = await response.text();
    expect(body).toMatch(/^# /u);
    expect(body).toContain("- Pay: ");
    expect(body).toContain("report_job_issue");
    expect(body).toContain(`https://buffaloprojects.com${jobPath(job)}`);
  });

  it("serves an event and 404s an unknown address", async () => {
    const { events } = await readEventContext();
    const event = events[0];
    if (event) {
      const response = await getEventTwin(
        new Request("https://x"),
        params({ eventId: event.id }),
      );
      expect(response.status).toBe(200);
      const body = await response.text();
      expect(body).toContain(`# ${event.name}`);
      expect(body).toContain("- Host: ");
    }
    const missing = await getEventTwin(
      new Request("https://x"),
      params({ eventId: "no-such-event" }),
    );
    expect(missing.status).toBe(404);
    expect(missing.headers.get("X-Robots-Tag")).toBe("noindex");
  });
});

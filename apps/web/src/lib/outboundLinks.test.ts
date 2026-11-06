import { describe, expect, it } from "vitest";

import {
  outboundPath,
  outboundPathForDetail,
  parseOutboundRequest,
} from "./outboundLinks";

import snapshot from "@/data/jobs-snapshot.json";
import { getPublicEvents } from "@/events/publicIndex";
import { jobSlug } from "@/jobs/publicPresentation";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

function roundTrip(path: string) {
  const url = new URL(path, "https://buffaloprojects.com");
  const [, , kind = "", rawId = ""] = url.pathname.split("/");
  return parseOutboundRequest(kind, rawId, url.searchParams.get("to"));
}

describe("outboundPath", () => {
  it("round-trips every published job slug and event id", () => {
    expect(snapshot.jobs.length).toBeGreaterThan(0);
    for (const job of PUBLISHED_JOBS_SNAPSHOT.jobs) {
      const slug = jobSlug(job);
      expect(roundTrip(outboundPath("job", slug))).toEqual({
        kind: "job",
        id: slug,
        to: "apply",
      });
    }
    for (const event of getPublicEvents()) {
      expect(roundTrip(outboundPath("event", event.id, "source"))).toEqual({
        kind: "event",
        id: event.id,
        to: "source",
      });
    }
  });

  it("encodes reserved characters so ids cannot escape the segment", () => {
    const path = outboundPath("job", "a:b/c?d#e");
    expect(path).toBe("/go/job/a%3Ab%2Fc%3Fd%23e");
    expect(parseOutboundRequest("job", "a%3Ab%3Fd", null)).toEqual({
      kind: "job",
      id: "a:b?d",
      to: "apply",
    });
  });

  it("maps detail paths to redirect paths", () => {
    expect(outboundPathForDetail("/jobs/acme-engineer-abc123")).toBe(
      "/go/job/acme-engineer-abc123",
    );
    expect(outboundPathForDetail("/events/open-night", "source")).toBe(
      "/go/event/open-night?to=source",
    );
    expect(outboundPathForDetail("/organizations/acme")).toBeNull();
  });
});

describe("parseOutboundRequest", () => {
  it("rejects unknown kinds, targets and malformed ids", () => {
    expect(parseOutboundRequest("project", "x", null)).toBeNull();
    expect(parseOutboundRequest("job", "x", "elsewhere")).toBeNull();
    expect(parseOutboundRequest("job", "", null)).toBeNull();
    expect(parseOutboundRequest("job", "%E0%A4%A", null)).toBeNull();
    expect(parseOutboundRequest("job", "a%2Fb", null)).toBeNull();
    expect(parseOutboundRequest("job", "x".repeat(301), null)).toBeNull();
  });
});

// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as asks from "@/projectRecord/askLinkStore";
import { RecordRuleBroken } from "@/projectRecord/core";
import * as proofStore from "@/projectRecord/proofStore";
import { jsonRequest, stubBuildRouteAccess } from "@/test/buildRouteAccess";

/** Proof and asks, through their real handlers: who may read, and what reaches the stores. */

const access = stubBuildRouteAccess();
vi.stubEnv("PROJECT_RECORD_BUILDER_IDS", "builder-1");

const statement = {
  version: 1 as const,
  project: { id: "p1", name: "Kit", line: "" },
  stage: "live" as const,
  evidence: [],
  asOf: "2026-12-07T12:00:00.000Z",
  url: "https://buffaloprojects.com/api/projects/p1/proof",
};
const proof = { statement, hash: "a".repeat(64), howToVerify: "Recompute it." };

const spies = {
  proof: vi.spyOn(proofStore, "readPublicProof"),
  preview: vi.spyOn(proofStore, "readProofPreview").mockResolvedValue({
    shown: false,
    hiddenBecause: "This project is private.",
    proof,
    recordStage: "paid",
    withheld: [],
  }),
  draft: vi.spyOn(asks, "draftRecordAsk").mockResolvedValue({
    askId: "ra1",
    publication: "draft",
    title: "Find a pilot",
    publishAt: "/app/p1",
  }),
};

const base = "https://buffaloprojects.com/api/projects";
const params = (projectId: string) => ({
  params: Promise.resolve({ projectId }),
});

const publicProof = await import("./[projectId]/proof/route");
const preview = await import("./[projectId]/proof/preview/route");
const draft = await import("./[projectId]/asks/route");

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("proof and asks routes", () => {
  it("serves a public project's proof to anyone, and the same not-found for anything else", async () => {
    spies.proof.mockResolvedValueOnce(proof);
    const shown = await publicProof.GET(
      new Request(`${base}/p1/proof`),
      params("p1"),
    );
    expect(shown.status).toBe(200);
    expect(shown.headers.get("cache-control")).toBe("public, max-age=60");
    expect(await shown.json()).toEqual(proof);
    expect(access.subject).not.toHaveBeenCalled();
    spies.proof.mockResolvedValueOnce(null);
    expect(
      (await publicProof.GET(new Request(`${base}/p2/proof`), params("p2")))
        .status,
    ).toBe(404);
    const bad = await publicProof.GET(
      new Request(`${base}/bad%2Fid/proof`),
      params("bad/id"),
    );
    expect(bad.status).toBe(404);
    expect(spies.proof).toHaveBeenCalledTimes(2);
  });

  it("shows the preview only to someone signed in", async () => {
    const read = await preview.GET(
      new Request(`${base}/p1/proof/preview`),
      params("p1"),
    );
    expect(read.status).toBe(200);
    expect(await read.json()).toMatchObject({
      shown: false,
      recordStage: "paid",
    });
    access.subject.mockResolvedValueOnce(null);
    expect(
      (await preview.GET(new Request(`${base}/p1/proof/preview`), params("p1")))
        .status,
    ).toBe(401);
  });

  it("drafts an ask from one item and says why when it can't", async () => {
    const posted = await draft.POST(
      jsonRequest(
        `${base}/p1/asks`,
        JSON.stringify({ loopId: "l1", reach: "Families" }),
      ),
      params("p1"),
    );
    expect(posted.status).toBe(200);
    expect(spies.draft).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ principalId: "builder-1" }),
      "p1",
      { loopId: "l1", reach: "Families" },
      expect.any(Date),
    );
    expect(
      (
        await draft.POST(
          jsonRequest(
            `${base}/p1/asks`,
            JSON.stringify({ loopId: "l1", publish: true }),
          ),
          params("p1"),
        )
      ).status,
    ).toBe(400);
    spies.draft.mockRejectedValueOnce(
      new RecordRuleBroken(
        "invalid",
        "This project has no page under your account",
      ),
    );
    const refused = await draft.POST(
      jsonRequest(`${base}/p1/asks`, JSON.stringify({ loopId: "l1" })),
      params("p1"),
    );
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ code: "invalid" });
  });
});

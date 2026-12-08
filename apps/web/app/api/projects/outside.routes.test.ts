// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as proofStore from "@/projectRecord/proofStore";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

/** Proof, through its real handlers: who may read, and what reaches the store. */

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
};

const base = "https://buffaloprojects.com/api/projects";
const params = (projectId: string) => ({
  params: Promise.resolve({ projectId }),
});

const publicProof = await import("./[projectId]/proof/route");
const preview = await import("./[projectId]/proof/preview/route");

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("proof routes", () => {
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
});

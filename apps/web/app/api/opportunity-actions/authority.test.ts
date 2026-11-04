import { afterAll, describe, expect, it, vi } from "vitest";

// Configure the real limiter before loading the real route modules. The unit
// suite's inert Redis values are not a reachable service; use its actual
// in-memory fallback without attempting a remote DNS request.
vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
const [
  { GET: getBrief },
  { POST: recordProgress },
  { GET: downloadStarter },
  { GET: getMatches },
  { GET: listJourneys },
  { GET: readScoreboard },
  { POST: reviewOutcome },
  { POST: startAction },
] = await Promise.all([
  import("./[id]/brief/route"),
  import("./[id]/progress/route"),
  import("./[id]/starter/route"),
  import("./matches/route"),
  import("./route"),
  import("./scoreboard/route"),
  import("./scoreboard/review/route"),
  import("./start/route"),
]);
afterAll(() => vi.unstubAllEnvs());

function anonymousRequest(method: "GET" | "POST"): Request {
  return new Request("https://buffaloprojects.com/api/opportunity-actions", {
    method,
    headers: { "Content-Type": "application/json" },
    // An unauthenticated caller's claimed owner and forged verification must
    // never reach a private operation or turn an outcome into a verified one.
    body:
      method === "POST"
        ? JSON.stringify({
            ownerId: "another-builder",
            verification: "operator-verified",
          })
        : undefined,
  });
}
const privateContext = { params: Promise.resolve({ id: "private-journey" }) };
async function expectOwnerBoundary(response: Response): Promise<void> {
  expect(response.status).toBe(401);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  await expect(response.json()).resolves.toEqual({
    error: "Sign in or supply an active owner API key",
  });
}

describe("exported opportunity routes preserve private authority", () => {
  it("rejects anonymous list, matching and creation at their actual exported routes", async () => {
    await expectOwnerBoundary(await listJourneys(anonymousRequest("GET")));
    await expectOwnerBoundary(await getMatches(anonymousRequest("GET")));
    await expectOwnerBoundary(await startAction(anonymousRequest("POST")));
  });
  it("does not reveal an owner's brief or starter or accept work without owner authority", async () => {
    await expectOwnerBoundary(
      await getBrief(anonymousRequest("GET"), privateContext),
    );
    await expectOwnerBoundary(
      await downloadStarter(anonymousRequest("GET"), privateContext),
    );
    await expectOwnerBoundary(
      await recordProgress(anonymousRequest("POST"), privateContext),
    );
  });
  it("keeps measurement and outcome verification behind administrator authority", async () => {
    for (const response of [
      await readScoreboard(anonymousRequest("GET")),
      await reviewOutcome(anonymousRequest("POST")),
    ]) {
      expect(response.status).toBe(403);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      await expect(response.json()).resolves.toEqual({
        error: "Administrator access required",
      });
    }
  });
});

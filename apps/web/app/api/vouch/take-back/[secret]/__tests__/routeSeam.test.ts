import { describe, expect, it } from "vitest";

import { DELETE, GET } from "../route";

const request = (method: string) =>
  new Request("https://buffaloprojects.com/api/vouch/take-back/unknown", {
    method,
  });
const params = Promise.resolve({ secret: "unknown" });

describe("the take-back route, with its real handler", () => {
  it("never answers with a vouch for a secret nobody holds", async () => {
    const read = await GET(request("GET"), { params });
    expect(read.status).not.toBe(200);
    expect(read.headers.get("Cache-Control")).toBe("private, no-store");
    const withdraw = await DELETE(request("DELETE"), { params });
    expect(withdraw.status).not.toBe(200);
  });
});

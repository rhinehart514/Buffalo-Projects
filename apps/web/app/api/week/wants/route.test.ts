// @vitest-environment node
import { expect, it } from "vitest";

import { GET } from "./route";

it("asks a signed-out visitor to sign in", async () => {
  const response = await GET(new Request("https://bp.test/api/week/wants"));
  expect(response.status).toBe(401);
});

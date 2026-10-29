import { describe, expect, it, vi } from "vitest";

import { GET } from "./route";

describe("GET /api/project-import/icon", () => {
  it("refuses anything that isn't a public hostname, without fetching", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    for (const host of [
      "",
      "localhost",
      "169.254.169.254",
      "printer.local",
      "a b.com",
      "http://x.com",
    ]) {
      const response = await GET(
        new Request(
          `https://bp.test/api/project-import/icon?host=${encodeURIComponent(host)}`,
        ),
      );
      expect(response.status).toBe(400);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

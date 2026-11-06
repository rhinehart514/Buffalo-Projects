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

it("serves only bounded images and sets cache and content safety headers", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  try {
    fetchSpy.mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2, 3]), {
        headers: { "Content-Type": "image/png" },
      }),
    );
    const response = await GET(
      new Request("https://bp.test/api/project-import/icon?host=example.com"),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toContain("max-age=86400");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3]),
    );
    for (const upstream of [
      new Response("text", { headers: { "Content-Type": "text/html" } }),
      new Response(null, { status: 502 }),
      new Response(new Uint8Array(65537), {
        headers: { "Content-Type": "image/png" },
      }),
    ]) {
      fetchSpy.mockResolvedValueOnce(upstream);
      expect(
        (
          await GET(
            new Request(
              "https://bp.test/api/project-import/icon?host=example.com",
            ),
          )
        ).status,
      ).toBe(404);
    }
    fetchSpy.mockRejectedValueOnce(new Error("offline"));
    expect(
      (
        await GET(
          new Request(
            "https://bp.test/api/project-import/icon?host=example.com",
          ),
        )
      ).status,
    ).toBe(404);
  } finally {
    fetchSpy.mockRestore();
  }
});

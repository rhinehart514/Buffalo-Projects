import { describe, expect, it } from "vitest";

import { pictureResponse } from "./picture";

const png = (init: ResponseInit = {}) =>
  new Response(new Uint8Array([1, 2, 3]), {
    headers: { "Content-Type": "image/png" },
    ...init,
  });

describe("a project's picture", () => {
  it("is served from our origin when the address is public and an image", async () => {
    const asked: string[] = [];
    const response = await pictureResponse(
      "https://puckapi.dev/og.png",
      async (url) => {
        asked.push(String(url));
        return png();
      },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(asked).toEqual(["https://puckapi.dev/og.png"]);
  });

  it("never asks an internal address, directly or by redirect", async () => {
    const asked: string[] = [];
    const fetcher = async (url: RequestInfo | URL) => {
      asked.push(String(url));
      return new Response(null, {
        status: 302,
        headers: { Location: "https://169.254.169.254/latest" },
      });
    };
    for (const address of [
      "https://127.0.0.1/a.png",
      "https://localhost/a.png",
      "https://db.internal/a.png",
      "http://puckapi.dev/a.png",
      "https://puckapi.dev:8443/a.png",
      null,
    ]) {
      expect((await pictureResponse(address, fetcher)).status).toBe(404);
    }
    expect(asked).toEqual([]);
    expect(
      (await pictureResponse("https://puckapi.dev/og.png", fetcher)).status,
    ).toBe(404);
    expect(asked).toEqual(["https://puckapi.dev/og.png"]);
  });

  it("refuses what is not an image", async () => {
    const response = await pictureResponse(
      "https://puckapi.dev/og.png",
      async () =>
        new Response("<html>", { headers: { "Content-Type": "text/html" } }),
    );
    expect(response.status).toBe(404);
  });
});

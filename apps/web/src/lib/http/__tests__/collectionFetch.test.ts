import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  collectionFetch,
  fetchWithLargeHeaders,
  isHeaderOverflow,
} from "../collectionFetch";
import { createRobotsGuard } from "../robots";

/** About 21 KiB of policy headers, like www.att.jobs sends on every page. */
const BIG_POLICY = `default-src${" https://assets.example.test".repeat(380)}`;

let server: Server;
let origin: string;
const seen: { url: string; userAgent: string | undefined }[] = [];

beforeAll(async () => {
  server = createServer((request, response) => {
    seen.push({
      url: request.url ?? "",
      userAgent: request.headers["user-agent"],
    });
    const big = {
      "content-security-policy": BIG_POLICY,
      "feature-policy": BIG_POLICY,
    };
    if (request.url === "/robots.txt") {
      response.writeHead(200, { ...big, "content-type": "text/plain" });
      response.end("User-agent: *\nDisallow: /search-jobs/\n");
    } else if (request.url === "/moved") {
      response.writeHead(301, { ...big, location: "/location/ny" });
      response.end();
    } else if (request.url === "/small") {
      response.writeHead(200, { "content-type": "text/plain" });
      response.end("small");
    } else {
      response.writeHead(200, { ...big, "content-type": "text/html" });
      response.end(`<p>page ${request.url}</p>`);
    }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((done) => server.close(() => done()));
});

describe("collectionFetch", () => {
  it("is needed: plain fetch refuses headers past 16 KiB", async () => {
    await expect(fetch(`${origin}/location/ny`)).rejects.toSatisfy(
      (error: Error) => isHeaderOverflow(error),
    );
  });

  it("reads a page whose headers overflow fetch, with the same User-Agent", async () => {
    const response = await collectionFetch(`${origin}/location/ny`, {
      headers: { "User-Agent": "BuffaloProjectsJobsCollector/1.0" },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toBe(BIG_POLICY);
    expect(await response.text()).toBe("<p>page /location/ny</p>");
    expect(response.url).toBe(`${origin}/location/ny`);
    expect(seen.at(-1)).toEqual({
      url: "/location/ny",
      userAgent: "BuffaloProjectsJobsCollector/1.0",
    });
  });

  it("leaves ordinary responses to fetch", async () => {
    const response = await collectionFetch(`${origin}/small`);
    expect(await response.text()).toBe("small");
  });

  it("follows a redirect and reports the final URL, or hands it back when manual", async () => {
    const followed = await fetchWithLargeHeaders(`${origin}/moved`);
    expect(followed.url).toBe(`${origin}/location/ny`);
    expect(await followed.text()).toBe("<p>page /location/ny</p>");

    const manual = await fetchWithLargeHeaders(`${origin}/moved`, {
      redirect: "manual",
    });
    expect(manual.status).toBe(301);
    expect(manual.headers.get("location")).toBe("/location/ny");
  });

  it("never resends a request with a body", async () => {
    await expect(
      collectionFetch(`${origin}/location/ny`, { method: "POST", body: "{}" }),
    ).rejects.toSatisfy((error: Error) => isHeaderOverflow(error));
  });

  it("lets robots.txt with large headers be read and obeyed", async () => {
    const guard = createRobotsGuard();
    const userAgent = "BuffaloProjectsJobsCollector/1.0";
    await expect(
      guard.check(`${origin}/location/ny`, userAgent),
    ).resolves.toMatchObject({ allowed: true });
    await expect(
      guard.check(`${origin}/search-jobs/buffalo`, userAgent),
    ).resolves.toMatchObject({ allowed: false, reason: "disallowed" });
  });
});

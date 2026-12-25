import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

import * as signIn from "@/projectRecord/connectors/squareSignIn";

const PROJECT = "project-1";
const finish = vi.spyOn(signIn, "finishSquare");

function comeBack() {
  return GET(
    new NextRequest(
      "https://buffaloprojects.com/api/sources/square/callback?code=sq0cgp-secret&state=abc",
      { headers: { Cookie: `${signIn.SQUARE_COOKIE}=sealed` } },
    ),
  );
}

beforeEach(() => {
  finish.mockReset();
});

describe("the way back from Square", () => {
  it("lands on the project's sources with how it went, and nothing Square sent", async () => {
    finish.mockResolvedValue({ outcome: "connected", projectId: PROJECT });
    const response = await comeBack();
    const to = new URL(response.headers.get("location") ?? "");
    expect(to.pathname).toBe("/projects");
    expect(Object.fromEntries(to.searchParams)).toEqual({
      view: "sources",
      connect: "square",
      project: PROJECT,
      done: "connected",
    });
    expect(finish.mock.calls[0]?.[1]).toBe("sealed");
  });

  it("uses the sign-in's cookie once", async () => {
    finish.mockResolvedValue({ outcome: "failed", projectId: null });
    const response = await comeBack();
    expect(response.headers.get("set-cookie")).toMatch(
      new RegExp(`^${signIn.SQUARE_COOKIE}=;.*Max-Age=0`),
    );
    expect(response.headers.get("location")).toContain("done=failed");
  });
});

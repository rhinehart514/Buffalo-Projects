// @vitest-environment node
import { describe, expect, it } from "vitest";

import { createInterestHandlers } from "./handler";
import { DELETE, GET, PUT } from "./route";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const signedIn =
  (uid: string) =>
  (_request: Request, operation: (uid: string) => Promise<Response>) =>
    operation(uid);

function handlers() {
  const { db } = createFirestoreFixture();
  return createInterestHandlers({ run: signedIn("person:avery"), db });
}

const send = (method: string, json: string) =>
  new Request("https://bp.test/api/interest", {
    method,
    body: json,
    headers: { "content-type": "application/json" },
  });

const follow = JSON.stringify({
  target: {
    kind: "organization",
    id: "organization:moog",
    organizationId: "organization:moog",
  },
  level: "follow",
  label: "Moog",
  href: "/organizations/moog",
});

describe("/api/interest", () => {
  it("records a follow, reads it back by target and in the person's list, then takes it back", async () => {
    const interest = handlers();
    const put = await interest.express(send("PUT", follow));
    expect(put.status).toBe(200);
    expect(await put.json()).toMatchObject({
      key: "organization:organization:moog",
      state: { level: "follow", shared: false },
    });

    const byTarget = await interest.read(
      new Request(
        "https://bp.test/api/interest?targets=organization:organization:moog",
      ),
    );
    expect(await byTarget.json()).toMatchObject({
      states: { "organization:organization:moog": { level: "follow" } },
    });
    const all = await interest.read(
      new Request("https://bp.test/api/interest"),
    );
    expect((await all.json()).interests).toHaveLength(1);

    const gone = await interest.withdraw(
      send(
        "DELETE",
        JSON.stringify({
          target: { kind: "organization", id: "organization:moog" },
        }),
      ),
    );
    expect(await gone.json()).toEqual({
      key: "organization:organization:moog",
    });
  });

  it("refuses an empty list of targets", async () => {
    await expect(
      handlers().read(new Request("https://bp.test/api/interest?targets=")),
    ).rejects.toThrow("Ask for between 1 and");
  });

  it("asks a signed-out visitor to sign in", async () => {
    const response = await GET(new Request("https://bp.test/api/interest"));
    expect(response.status).toBe(401);
    expect((await PUT(send("PUT", follow))).status).toBe(401);
    expect((await DELETE(send("DELETE", "{}"))).status).toBe(401);
  });
});

// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as people from "@/projectRecord/people";
import { PHOTO_MAX_BYTES } from "@/projectRecord/photo";
import * as store from "@/projectRecord/photoStore";
import { stubBuildRouteAccess } from "@/test/buildRouteAccess";

/** /api/projects/:id/photos through its real handlers: who, how much, what comes back. */

const access = stubBuildRouteAccess();
const photo = {
  id: "0b0e2f0e-3f0f-4c57-9d0c-7f6a5f1f2a10",
  day: "2026-12-12",
  words: "First batch",
  addedBy: "builder-2",
  addedAt: "2026-12-13T00:00:00.000Z",
};
const spies = {
  read: vi.spyOn(store, "readPhotos").mockResolvedValue([photo]),
  add: vi.spyOn(store, "addPhoto").mockResolvedValue(photo),
  file: vi
    .spyOn(store, "readPhotoFile")
    .mockResolvedValue(Buffer.from("picture")),
  remove: vi.spyOn(store, "deletePhoto").mockResolvedValue(undefined),
  people: vi.spyOn(people, "readPeople").mockResolvedValue({
    "builder-2": { name: "Bo", initials: "B", photo: null },
  }),
};
const route = await import("./route");
const one = await import("./[photoId]/route");

const url = "https://buffaloprojects.com/api/projects/p1/photos";
const params = { params: Promise.resolve({ projectId: "p1" }) };
const oneParams = (photoId = photo.id) => ({
  params: Promise.resolve({ projectId: "p1", photoId }),
});
const builder = expect.objectContaining({ principalId: "builder-1" });

function form(bytes = 12, over: Record<string, string> = {}) {
  const body = new FormData();
  body.set("file", new File([new Uint8Array(bytes)], "anything.exe"));
  for (const [name, value] of Object.entries({
    day: "2026-12-12",
    words: "First batch",
    ...over,
  })) {
    body.set(name, value);
  }
  return body;
}
/** Sent whole, as a browser does: a form streamed here outlives a refusal. */
async function post(given: BodyInit, headers?: HeadersInit) {
  const sent = new Response(given, { headers });
  const type = sent.headers.get("Content-Type") ?? "";
  const body = await sent.arrayBuffer();
  return route.POST(
    new Request(url, {
      method: "POST",
      body,
      headers: { "Content-Type": type },
    }),
    params,
  );
}

beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("/api/projects/:id/photos", () => {
  it("lists the photos with who added each", async () => {
    const answer = await route.GET(new Request(url), params);
    expect(await answer.json()).toEqual({
      photos: [photo],
      people: { "builder-2": { name: "Bo", initials: "B", photo: null } },
    });
    expect(spies.people).toHaveBeenCalledWith(["builder-2"]);
  });

  it("adds one from a form, as the signed-in builder", async () => {
    const answer = await post(form());
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ photo });
    const [, grant, projectId, given] = spies.add.mock.calls[0] ?? [];
    expect([grant, projectId]).toEqual([builder, "p1"]);
    expect(given).toMatchObject({ day: "2026-12-12", words: "First batch" });
    expect(given?.file).toHaveLength(12);
  });

  it("says when the picture is missing, too big, or not sent as a form", async () => {
    const noFile = form();
    noFile.delete("file");
    for (const [answer, words] of [
      [await post(noFile), "Choose a photo"],
      [await post(form(0)), "Choose a photo"],
      [await post(form(PHOTO_MAX_BYTES + 1)), "Use a photo under 9 MB"],
      [await post(form(PHOTO_MAX_BYTES + 200_000)), "too large"],
      [
        await post("{}", { "Content-Type": "application/json" }),
        "Send the photo as a form",
      ],
      [
        await post("torn", {
          "Content-Type": "multipart/form-data; boundary=x",
        }),
        "Choose a photo",
      ],
    ] as const) {
      expect(answer.status).toBe(400);
      expect(await answer.text()).toContain(words);
    }
    expect(spies.add).not.toHaveBeenCalled();
  });

  it("sends the picture as a picture nobody else keeps", async () => {
    const answer = await one.GET(new Request(url), oneParams());
    expect(answer.headers.get("Content-Type")).toBe("image/webp");
    expect(answer.headers.get("Cache-Control")).toBe("private, no-store");
    expect(answer.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(await answer.text()).toBe("picture");
  });

  it("deletes one, and refuses an id that isn't a photo's", async () => {
    expect((await one.DELETE(new Request(url), oneParams())).status).toBe(200);
    expect(spies.remove.mock.calls[0]?.slice(1)).toEqual([
      builder,
      "p1",
      photo.id,
    ]);
    expect(
      (await one.GET(new Request(url), oneParams("../other"))).status,
    ).toBe(400);
  });

  it("is closed to anyone signed out", async () => {
    access.subject.mockResolvedValue(null);
    for (const answer of [
      await route.GET(new Request(url), params),
      await post(form()),
      await one.GET(new Request(url), oneParams()),
      await one.DELETE(new Request(url), oneParams()),
    ]) {
      expect(answer.status).toBe(401);
    }
    expect(spies.add).not.toHaveBeenCalled();
    expect(spies.remove).not.toHaveBeenCalled();
  });
});

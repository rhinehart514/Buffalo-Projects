import { describe, expect, it } from "vitest";

import { createBuildSeasonSignupHandler } from "./handler";
import type { BuildSeasonSignup } from "./handler";

const SITE = "https://buffaloprojects.com";

interface Body {
  email?: string;
  role?: string;
  consent?: boolean;
  website?: string;
  extra?: string;
  notify?: { piece?: string; when?: string };
}

const valid: Body = {
  email: "Builder@Example.com",
  role: "builder",
  consent: true,
  website: "",
};

function setup(options: { limited?: boolean; failSave?: boolean } = {}) {
  const saved: BuildSeasonSignup[] = [];
  const handle = createBuildSeasonSignupHandler({
    siteOrigin: SITE,
    allowRequestOrigin: false,
    limit: () =>
      Promise.resolve(
        options.limited
          ? Response.json({ error: "Slow down" }, { status: 429 })
          : null,
      ),
    save: (signup) => {
      if (options.failSave) {
        return Promise.reject(new Error("firestore down"));
      }
      saved.push(signup);
      return Promise.resolve();
    },
  });
  return { handle, saved };
}

function postRaw(text: string, origin: string | null = SITE) {
  const headers = new Headers();
  if (origin) {
    headers.set("origin", origin);
  }
  return new Request(`${SITE}/api/build-season`, {
    method: "POST",
    headers,
    body: text,
  });
}

function post(body: Body = valid, origin: string | null = SITE) {
  return postRaw(JSON.stringify(body), origin);
}

describe("Build Season list sign-up", () => {
  it("saves the role and a normalized email", async () => {
    const { handle, saved } = setup();
    const response = await handle(post());
    expect(response.status).toBe(201);
    expect(saved).toEqual([{ email: "builder@example.com", role: "builder" }]);
  });

  it("saves which piece and stage a notify sign-up asked for", async () => {
    const { handle, saved } = setup();
    const response = await handle(
      post({ ...valid, notify: { piece: "events", when: "testing" } }),
    );
    expect(response.status).toBe(201);
    expect(saved).toEqual([
      {
        email: "builder@example.com",
        role: "builder",
        notify: { piece: "events", when: "testing" },
      },
    ]);
  });

  it("rejects an unknown piece or stage without saving", async () => {
    const { handle, saved } = setup();
    for (const notify of [
      { piece: "slack", when: "live" },
      { piece: "events", when: "someday" },
    ]) {
      const response = await handle(post({ ...valid, notify }));
      expect(response.status).toBe(400);
    }
    expect(saved).toEqual([]);
  });

  it("accepts organizations", async () => {
    const { handle, saved } = setup();
    await handle(post({ ...valid, role: "organization" }));
    expect(saved[0]?.role).toBe("organization");
  });

  it("rejects other origins and missing origins", async () => {
    const { handle, saved } = setup();
    expect((await handle(post(valid, "https://evil.example"))).status).toBe(
      403,
    );
    expect((await handle(post(valid, null))).status).toBe(403);
    expect(saved).toEqual([]);
  });

  it("passes the rate limiter's answer through", async () => {
    const { handle, saved } = setup({ limited: true });
    expect((await handle(post())).status).toBe(429);
    expect(saved).toEqual([]);
  });

  it("rejects bad input without saving", async () => {
    const { handle, saved } = setup();
    expect((await handle(postRaw("not json"))).status).toBe(400);
    expect((await handle(post({ ...valid, email: "nope" }))).status).toBe(400);
    expect((await handle(post({ ...valid, consent: false }))).status).toBe(400);
    expect((await handle(post({ ...valid, role: "recruiter" }))).status).toBe(
      400,
    );
    expect((await handle(post({ ...valid, extra: "x" }))).status).toBe(400);
    expect((await handle(postRaw("x".repeat(4001)))).status).toBe(413);
    expect(saved).toEqual([]);
  });

  it("answers bots that fill the hidden field without saving", async () => {
    const { handle, saved } = setup();
    const response = await handle(post({ ...valid, website: "spam.example" }));
    expect(response.status).toBe(201);
    expect(saved).toEqual([]);
  });

  it("returns 503 when the sign-up can't be stored", async () => {
    const { handle } = setup({ failSave: true });
    expect((await handle(post())).status).toBe(503);
  });
});

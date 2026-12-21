// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { createStopHandler } from "./handler";

const URL_ = "https://buffaloprojects.com/api/ask/tok/stop";

function setup() {
  const setStopped = vi.fn(() => Promise.resolve());
  const stop = createStopHandler({
    about: (token) =>
      Promise.resolve(
        token === "tok"
          ? { organizationId: "organization:one", organizationName: "One <Co>" }
          : null,
      ),
    setStopped,
    rateLimit: () => Promise.resolve(null),
  });
  return { stop, setStopped };
}

describe("stopping the emails about an employer's jobs", () => {
  it("only asks when the link is opened, since scanners open links", async () => {
    const { stop, setStopped } = setup();
    const page = await stop(new Request(URL_), "tok");
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("One &lt;Co&gt;");
    expect(setStopped).not.toHaveBeenCalled();
  });

  it("stops on a POST with no origin, as a mail app makes it, and starts again", async () => {
    const { stop, setStopped } = setup();
    const post = (url: string) =>
      stop(new Request(url, { method: "POST" }), "tok");
    expect(await (await post(URL_)).text()).toContain("Start again");
    expect(setStopped).toHaveBeenLastCalledWith("organization:one", true);
    await post(`${URL_}?again=1`);
    expect(setStopped).toHaveBeenLastCalledWith("organization:one", false);
  });

  it("changes nothing for a link we never made", async () => {
    const { stop, setStopped } = setup();
    const page = await stop(new Request(URL_, { method: "POST" }), "other");
    expect(page.status).toBe(404);
    expect(setStopped).not.toHaveBeenCalled();
  });
});

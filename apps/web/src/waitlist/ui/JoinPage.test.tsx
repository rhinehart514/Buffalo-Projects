import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MyWaitlistView } from "../contracts";

import {
  JoinScreen,
  joinSourceFrom,
  type JoinAccount,
  type JoinApi,
} from "./JoinPage";

const SIGNED_IN: JoinAccount = { kind: "signed-in", email: "ada@example.com" };

function entry(overrides: Partial<MyWaitlistView> = {}): MyWaitlistView {
  return {
    status: "waiting",
    place: 12,
    joinedAt: "2026-11-17T12:00:00.000Z",
    makingLink: null,
    makingSentence: null,
    startingFresh: false,
    organization: null,
    hasProject: false,
    admittedAt: null,
    ...overrides,
  };
}

function fakeApi(overrides: Partial<JoinApi> = {}) {
  return {
    admitted: vi.fn<JoinApi["admitted"]>().mockResolvedValue(false),
    mine: vi.fn<JoinApi["mine"]>().mockResolvedValue(null),
    join: vi.fn<JoinApi["join"]>().mockResolvedValue(entry()),
    saveMaking: vi.fn<JoinApi["saveMaking"]>().mockResolvedValue(entry()),
    leave: vi.fn<JoinApi["leave"]>().mockResolvedValue(undefined),
    count: vi.fn<JoinApi["count"]>().mockResolvedValue(null),
    redeem: vi
      .fn<JoinApi["redeem"]>()
      .mockResolvedValue(entry({ status: "admitted", place: null })),
    ...overrides,
  } satisfies JoinApi;
}

function show(
  account: JoinAccount,
  api: JoinApi,
  source: "film" | "shared-link" | "direct" = "direct",
  code = "",
) {
  return render(
    <JoinScreen
      account={account}
      source={source}
      code={code}
      film={null}
      api={api}
    />,
  );
}

describe("joinSourceFrom", () => {
  it("names the film and a shared link", () => {
    expect(joinSourceFrom("?from=film")).toBe("film");
    expect(joinSourceFrom("?from=share")).toBe("shared-link");
    expect(joinSourceFrom(new URLSearchParams("x=1&from=share"))).toBe(
      "shared-link",
    );
  });

  it("counts anything else as coming straight to the site", () => {
    expect(joinSourceFrom("")).toBe("direct");
    expect(joinSourceFrom("?from=FILM")).toBe("direct");
    expect(joinSourceFrom("?from=ad")).toBe("direct");
    expect(joinSourceFrom("?ref=film")).toBe("direct");
  });
});

describe("JoinScreen", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("says what it is, with the three answers, to everyone", () => {
    show({ kind: "signed-out" }, fakeApi());
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "What you’re making, kept true in one place.",
      }),
    ).toBeVisible();
    expect(
      screen.getByText(/keeps the record of what you’re making/),
    ).toBeVisible();
    expect(screen.queryByText(/get hired|competitions/u)).toBeNull();
    expect(screen.getByText("It’s free and in beta.")).toBeVisible();
    expect(
      screen.getByText(
        "Haven’t made anything yet? Join anyway. An idea counts.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("link", { name: "Start here." })).toBeNull();
    for (const name of ["What you get", "When you get in", "What it costs"]) {
      expect(screen.getByRole("heading", { name })).toBeVisible();
    }
    expect(
      screen.getByText(
        "Right away with a code from one of our events. Otherwise we let people in by hand, a few at a time, and people who signed up earlier go first.",
      ),
    ).toBeVisible();
  });

  it("asks only for an email, with no line, code or count, once the beta is open", async () => {
    const api = fakeApi({ count: vi.fn().mockResolvedValue(1240) });
    render(
      <JoinScreen
        account={{ kind: "signed-out" }}
        source="direct"
        film={null}
        open
        api={api}
      />,
    );
    expect(
      screen.getAllByRole("button", { name: "Get started" })[0],
    ).toBeVisible();
    expect(screen.queryByText(/waitlist|waiting|while you wait/iu)).toBeNull();
    expect(screen.queryByRole("button", { name: "Have a code?" })).toBeNull();
    expect(
      screen.getByText(
        "Right away. Open the link we email you and your projects are ready.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Haven’t made anything yet? Start anyway. An idea counts.",
      ),
    ).toBeVisible();
    await waitFor(() => expect(api.count).not.toHaveBeenCalled());
    expect(screen.queryByTestId("waitlist-count")).toBeNull();
  });

  it("shows no player until the film is set", () => {
    const { container, rerender } = show({ kind: "signed-out" }, fakeApi());
    expect(container.querySelector("video")).toBeNull();
    rerender(
      <JoinScreen
        account={{ kind: "signed-out" }}
        source="direct"
        film={{ src: "/film/launch.mp4", captions: "/film/launch.vtt" }}
        api={fakeApi()}
      />,
    );
    expect(container.querySelector("video")).toHaveAttribute(
      "src",
      "/film/launch.mp4",
    );
    expect(container.querySelector("track")).toHaveAttribute(
      "src",
      "/film/launch.vtt",
    );
  });

  it("shows the count of people waiting only when the API gives a number", async () => {
    const { unmount } = show(
      { kind: "signed-out" },
      fakeApi({ count: vi.fn().mockResolvedValue(1240) }),
    );
    expect(await screen.findByTestId("waitlist-count")).toHaveTextContent(
      "1,240 people are waiting.",
    );
    unmount();

    const api = fakeApi({ count: vi.fn().mockResolvedValue(null) });
    show({ kind: "signed-out" }, api);
    await waitFor(() => expect(api.count).toHaveBeenCalled());
    expect(screen.queryByTestId("waitlist-count")).toBeNull();
  });

  it("hides the count when the count can't be read", async () => {
    const api = fakeApi({ count: vi.fn().mockRejectedValue(new Error("x")) });
    show({ kind: "signed-out" }, api);
    await waitFor(() => expect(api.count).toHaveBeenCalled());
    expect(screen.queryByTestId("waitlist-count")).toBeNull();
  });

  it("signed out: the email field joins with where they came from", async () => {
    const user = userEvent.setup();
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        Response.json({ status: "sent", email: "ada@example.com" }),
      );
    const api = fakeApi();
    show({ kind: "signed-out" }, api, "film");

    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Join the waitlist" }));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("/api/auth/door");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      email: "ada@example.com",
      intent: { kind: "waitlist", payload: { source: "film" } },
    });
    expect(await screen.findByText(/you’re on the list/)).toBeVisible();
    expect(api.mine).not.toHaveBeenCalled();
    fetch.mockRestore();
  });

  it("signed out from somewhere else: the link brings them back there", async () => {
    const user = userEvent.setup();
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        Response.json({ status: "sent", email: "ada@example.com" }),
      );
    render(
      <JoinScreen
        account={{ kind: "signed-out" }}
        source="direct"
        code="tuesday-1201"
        returnTo="/invite/abc"
        film={null}
        api={fakeApi()}
      />,
    );

    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Get in" }));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, init] = fetch.mock.calls[0]!;
    expect(JSON.parse(String(init?.body))).toMatchObject({
      returnTo: "/invite/abc",
      intent: { kind: "waitlist", payload: { code: "tuesday-1201" } },
    });
    fetch.mockRestore();
  });

  it("signed out with a code from the room: the link they get lets them in", async () => {
    const user = userEvent.setup();
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        Response.json({ status: "sent", email: "ada@example.com" }),
      );
    show({ kind: "signed-out" }, fakeApi(), "direct", "tuesday-1201");

    expect(screen.getByLabelText("Code")).toHaveValue("tuesday-1201");
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Get in" }));

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const [, init] = fetch.mock.calls[0]!;
    expect(JSON.parse(String(init?.body))).toMatchObject({
      intent: {
        kind: "waitlist",
        payload: { source: "direct", code: "tuesday-1201" },
      },
    });
    expect(await screen.findByText(/you’re in/)).toBeVisible();
    fetch.mockRestore();
  });

  it("signed out: the code stays folded until asked for", async () => {
    const user = userEvent.setup();
    show({ kind: "signed-out" }, fakeApi());
    expect(screen.queryByLabelText("Code")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Have a code?" }));
    await user.type(screen.getByLabelText("Code"), "demo");
    expect(screen.getByRole("button", { name: "Get in" })).toBeVisible();
  });

  it("waiting: a room code gets them in now", async () => {
    const user = userEvent.setup();
    const api = fakeApi({
      mine: vi.fn<JoinApi["mine"]>().mockResolvedValue(entry()),
    });
    show(SIGNED_IN, api, "film");

    await user.click(
      await screen.findByRole("button", { name: "Have a code?" }),
    );
    await user.type(screen.getByLabelText("Code"), " Tuesday-1201 ");
    await user.click(screen.getByRole("button", { name: "Get in" }));

    expect(api.redeem).toHaveBeenCalledWith("Tuesday-1201", "film");
    expect(await screen.findByText("You’re in.")).toBeVisible();
  });

  it("says when a code didn't work and keeps them where they were", async () => {
    const user = userEvent.setup();
    const api = fakeApi({
      redeem: vi
        .fn<JoinApi["redeem"]>()
        .mockRejectedValue(
          new Error(
            "That code didn’t work. Check it with whoever gave it to you.",
          ),
        ),
    });
    show(SIGNED_IN, api, "direct", "nope");

    await user.click(await screen.findByRole("button", { name: "Get in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That code didn’t work.",
    );
    expect(
      screen.getByRole("button", { name: "Join the waitlist" }),
    ).toBeVisible();
  });

  it("signed in, not on the line: one press joins, no email field", async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    show(SIGNED_IN, api, "shared-link");

    const join = await screen.findByRole("button", {
      name: "Join the waitlist",
    });
    expect(screen.queryByLabelText("Email address")).toBeNull();
    expect(
      screen.getByText("You’re signed in as ada@example.com."),
    ).toBeVisible();
    await user.click(join);

    expect(api.join).toHaveBeenCalledWith("shared-link");
    expect(await screen.findByText("You’re on the list.")).toBeVisible();
  });

  it("says what went wrong when joining fails", async () => {
    const user = userEvent.setup();
    const api = fakeApi({
      join: vi
        .fn()
        .mockRejectedValue(
          new Error("Open the sign-in link we emailed you, then try again."),
        ),
    });
    show(SIGNED_IN, api);
    await user.click(
      await screen.findByRole("button", { name: "Join the waitlist" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Open the sign-in link we emailed you, then try again.",
    );
  });

  it("offers joining again to someone who took themselves off", async () => {
    show(
      SIGNED_IN,
      fakeApi({
        mine: vi
          .fn()
          .mockResolvedValue(entry({ status: "removed", place: null })),
      }),
    );
    expect(
      await screen.findByText(/You took yourself off the list/),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Join the waitlist" }),
    ).toBeVisible();
  });

  it("waiting without an answer: their place, the question and a way out", async () => {
    show(SIGNED_IN, fakeApi({ mine: vi.fn().mockResolvedValue(entry()) }));

    expect(await screen.findByText("You’re on the list.")).toBeVisible();
    expect(screen.getByText("12")).toBeVisible();
    expect(screen.getByText(/Only you can see this/)).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "What are you making?" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Tell us what you’re making" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Nothing yet. I want to start." }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Browse jobs" })).toHaveAttribute(
      "href",
      "/jobs",
    );
    expect(screen.queryByLabelText("Email address")).toBeNull();
  });

  it("waiting with an answer: reads it back and lets them change it", async () => {
    show(
      SIGNED_IN,
      fakeApi({
        mine: vi.fn().mockResolvedValue(
          entry({
            makingLink: "https://example.com/shop/",
            makingSentence: "Hot sauce from my backyard.",
            organization: "Westside Market",
          }),
        ),
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "What you’re making" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "example.com/shop" }),
    ).toHaveAttribute("href", "https://example.com/shop/");
    expect(screen.getByText("Hot sauce from my backyard.")).toBeVisible();
    expect(screen.getByText("With Westside Market")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Change your answer" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Tell us what you’re making" }),
    ).toBeNull();
  });

  it("one press says they haven't started, keeping their organization", async () => {
    const user = userEvent.setup();
    const api = fakeApi({
      mine: vi.fn().mockResolvedValue(entry({ organization: "Code Buffalo" })),
      saveMaking: vi
        .fn()
        .mockResolvedValue(
          entry({ startingFresh: true, organization: "Code Buffalo" }),
        ),
    });
    show(SIGNED_IN, api);
    // An organization alone is an answer, so the plate reads it back.
    await user.click(
      await screen.findByRole("button", { name: "Change your answer" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", {
        name: "Nothing yet. I want to start.",
      }),
    );
    expect(api.saveMaking).toHaveBeenCalledWith({
      link: null,
      sentence: null,
      startingFresh: true,
      organization: "Code Buffalo",
    });
    expect(
      await screen.findByText(/Nothing yet. You want to start./),
    ).toBeVisible();
  });

  it("takes them off the list only after they confirm", async () => {
    const user = userEvent.setup();
    const mine = vi
      .fn()
      .mockResolvedValueOnce(entry())
      .mockResolvedValueOnce(entry({ status: "removed", place: null }));
    const api = fakeApi({ mine });
    show(SIGNED_IN, api);

    await user.click(
      await screen.findByRole("button", { name: "Take me off the list" }),
    );
    expect(api.leave).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Take me off" }));

    expect(api.leave).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(/You took yourself off the list/),
    ).toBeVisible();
  });

  it("keeps them on the list when they change their mind", async () => {
    const user = userEvent.setup();
    const api = fakeApi({ mine: vi.fn().mockResolvedValue(entry()) });
    show(SIGNED_IN, api);
    await user.click(
      await screen.findByRole("button", { name: "Take me off the list" }),
    );
    await user.click(screen.getByRole("button", { name: "Stay on the list" }));
    expect(api.leave).not.toHaveBeenCalled();
    expect(screen.getByText("You’re on the list.")).toBeVisible();
  });

  it("admitted with somewhere to go: carries on there", async () => {
    render(
      <JoinScreen
        account={SIGNED_IN}
        source="direct"
        returnTo="/invite/abc"
        film={null}
        api={fakeApi({ admitted: vi.fn().mockResolvedValue(true) })}
      />,
    );
    expect(
      await screen.findByRole("link", { name: "Carry on" }),
    ).toHaveAttribute("href", "/invite/abc");
  });

  it("admitted: says they're in and links to their projects", async () => {
    show(SIGNED_IN, fakeApi({ admitted: vi.fn().mockResolvedValue(true) }));
    expect(await screen.findByText("You’re in.")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Open your projects" }),
    ).toHaveAttribute("href", "/app");
    expect(
      screen.queryByRole("button", { name: "Join the waitlist" }),
    ).toBeNull();
    expect(screen.queryByText("You’re on the list.")).toBeNull();
  });

  it("admitted from the line counts as in, too", async () => {
    show(
      SIGNED_IN,
      fakeApi({
        mine: vi.fn().mockResolvedValue(
          entry({
            status: "admitted",
            place: null,
            admittedAt: "2026-11-18T00:00:00.000Z",
          }),
        ),
      }),
    );
    expect(await screen.findByText("You’re in.")).toBeVisible();
  });

  it("says it couldn't check, with a way to try again", async () => {
    const user = userEvent.setup();
    const admitted = vi
      .fn()
      .mockRejectedValueOnce(
        new Error("Something went wrong on our side. Try again."),
      )
      .mockResolvedValue(false);
    show(SIGNED_IN, fakeApi({ admitted }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong on our side.",
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("button", { name: "Join the waitlist" }),
    ).toBeVisible();
  });

  it("holds the step's room while it checks who is looking", () => {
    show({ kind: "checking" }, fakeApi());
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByLabelText("Email address")).toBeNull();
  });
});

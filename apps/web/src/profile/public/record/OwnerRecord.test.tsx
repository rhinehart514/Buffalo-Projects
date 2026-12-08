import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OwnerApi } from "./OwnerRecord";
import { OwnerSwitch } from "./OwnerSwitch";
import type { RecordFacts } from "./recordView";

import { NO_BACKGROUND } from "@/background/contracts";

const FACTS: RecordFacts = {
  handle: "jreyes",
  name: "Jordan Reyes",
  oneLiner: "Building PuckTracker",
  avatarUrl: null,
  privacy: "private",
  profilesOpen: false,
  wants: {
    kinds: ["collaborator"],
    terms: {},
    shown: false,
    saidAt: "2026-11-03T15:00:00.000Z",
  },
  roles: {
    list: [{ title: "Data intern", at: "Lakeside Robotics", when: "2024" }],
    lines: ["Data intern, Lakeside Robotics 2024"],
    shown: false,
    saidAt: "2026-11-03T15:00:00.000Z",
  },
  work: [
    {
      id: "jreyes/rink-model",
      kind: "made",
      title: "rink-model",
      line: null,
      href: null,
      isPublic: false,
      source: { by: "github" },
      at: null,
      detail: "9 commits in 30 days",
      team: ["Sam"],
    },
  ],
  credits: [],
  links: [],
  lastActiveAt: null,
  hiddenProjects: 0,
};

type TestUser = { getIdToken: () => Promise<string> };
let currentUser: TestUser | null = null;
const subscribeToAuth = async (onUser: (user: TestUser | null) => void) => {
  queueMicrotask(() => onUser(currentUser));
  return () => {};
};
const readToken = async () => (currentUser ? "token" : null);
const originalFetch = global.fetch;

function api(): OwnerApi & Record<keyof OwnerApi, ReturnType<typeof vi.fn>> {
  return {
    saveIdentity: vi.fn(async () => undefined),
    saveWants: vi.fn(async () => undefined),
    saveBackground: vi.fn(async () => NO_BACKGROUND),
    setSharing: vi.fn(async () => undefined),
    setPrivacy: vi.fn(async () => undefined),
    setVouchVisible: vi.fn(async () => undefined),
  };
}

/** /api/builder answers who is signed in; /api/builder/me/page whether it's theirs. */
function serve(page: { owner: boolean; facts?: RecordFacts }) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith("/api/builder/me/page")) {
      return Response.json(page);
    }
    return Response.json({ builder: { handle: "jreyes", privacy: "private" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderSwitch(writes: OwnerApi) {
  return render(
    <OwnerSwitch
      handle="jreyes"
      subscribeToAuth={subscribeToAuth}
      readToken={readToken}
      api={writes}
    >
      <p>Page not found</p>
    </OwnerSwitch>,
  );
}

const WITH_VOUCHES: RecordFacts = {
  ...FACTS,
  work: [
    ...FACTS.work,
    {
      id: "v-shown",
      kind: "vouch",
      title: "Sam Ortiz",
      line: "Built the intake form with us.",
      href: null,
      isPublic: true,
      source: { by: "vouch", name: "Sam Ortiz" },
      at: "2026-11-12T12:00:00.000Z",
    },
    {
      id: "v-hidden",
      kind: "vouch",
      title: "Lee Park",
      line: "Shipped the first version.",
      href: null,
      isPublic: false,
      source: { by: "vouch", name: "Lee Park" },
      at: "2026-11-10T12:00:00.000Z",
    },
    {
      id: "v-held",
      kind: "vouch",
      title: "Pat Doe",
      line: "Hidden by Buffalo Projects.",
      href: null,
      isPublic: false,
      source: { by: "vouch", name: "Pat Doe" },
      at: "2026-11-09T12:00:00.000Z",
      held: true,
    },
  ],
};

describe("OwnerSwitch", () => {
  beforeEach(() => {
    currentUser = { getIdToken: async () => "token" };
  });
  afterEach(() => {
    vi.stubGlobal("fetch", originalFetch);
  });

  it("keeps a signed-out reader on the visitor page", async () => {
    currentUser = null;
    const fetchMock = serve({ owner: false });
    renderSwitch(api());
    expect(screen.getByText("Page not found")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stays a visitor page when the server says it is not theirs", async () => {
    const fetchMock = serve({ owner: false });
    renderSwitch(api());
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/builder/me/page?handle=jreyes",
        expect.anything(),
      ),
    );
    expect(await screen.findByText("Page not found")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  });

  it("offers no Publish while pages are closed: nothing is public", async () => {
    serve({ owner: true, facts: FACTS });
    renderSwitch(api());
    const bar = await screen.findByRole("region", {
      name: /only you see this/u,
    });
    expect(within(bar).getByText("Only you can see this page")).toBeVisible();
    expect(
      screen.getByText(
        "Pages aren't public right now. Share a project by its link.",
      ),
    ).toBeInTheDocument();
    expect(within(bar).queryByRole("button", { name: "Publish" })).toBeNull();
  });

  it("opens the owner's page in place, with one Publish once pages are open", async () => {
    serve({ owner: true, facts: { ...FACTS, profilesOpen: true } });
    const writes = api();
    renderSwitch(writes);
    const bar = await screen.findByRole("region", {
      name: /only you see this/u,
    });
    expect(within(bar).getByText("Only you can see this page")).toBeVisible();
    await userEvent.click(within(bar).getByRole("button", { name: "Publish" }));
    expect(writes.setPrivacy).toHaveBeenCalledWith("public");
    expect(
      await screen.findByText("Published. Anyone can open your page now."),
    ).toBeInTheDocument();
    expect(within(bar).queryByRole("button", { name: "Publish" })).toBeNull();
  });

  it("puts a shelf project on the page without dragging, and undoes it", async () => {
    serve({ owner: true, facts: FACTS });
    const writes = api();
    renderSwitch(writes);
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Show rink-model on your page",
      }),
    );
    expect(writes.setSharing).toHaveBeenCalledWith(
      "jreyes/rink-model",
      "public",
      ["Sam"],
    );
    const work = screen.getByRole("region", { name: /^Work/u });
    expect(within(work).getByText("rink-model")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(writes.setSharing).toHaveBeenLastCalledWith(
      "jreyes/rink-model",
      "private",
      ["Sam"],
    );
    expect(await screen.findByText("Put back.")).toBeInTheDocument();
  });

  it("marks a vouch as not confirmed and lets the owner hide it in place", async () => {
    serve({ owner: true, facts: WITH_VOUCHES });
    const writes = api();
    renderSwitch(writes);
    const work = await screen.findByRole("region", { name: /^Witnessed/u });
    expect(
      within(work).getAllByText(/not confirmed/iu).length,
    ).toBeGreaterThanOrEqual(1);

    await userEvent.click(
      within(work).getByRole("button", {
        name: /Built the intake form with us\.: it's on your public page/u,
      }),
    );
    expect(writes.setVouchVisible).toHaveBeenCalledWith("v-shown", false);
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(writes.setVouchVisible).toHaveBeenLastCalledWith("v-shown", true);
  });

  it("shows the owner what they hid so they can put it back, and gives no control over what Buffalo Projects hid", async () => {
    serve({ owner: true, facts: WITH_VOUCHES });
    const writes = api();
    renderSwitch(writes);
    const work = await screen.findByRole("region", { name: /^Witnessed/u });
    await userEvent.click(
      within(work).getByRole("button", {
        name: /Shipped the first version\.: only you can see it/u,
      }),
    );
    expect(writes.setVouchVisible).toHaveBeenCalledWith("v-hidden", true);
    expect(
      within(work).queryByRole("button", {
        name: /Hidden by Buffalo Projects/u,
      }),
    ).toBeNull();
    expect(within(work).getByText(/Hidden by Buffalo Projects/u)).toBeVisible();
  });

  it("gives a visitor the vouch with no controls and nothing the owner hid", async () => {
    serve({ owner: true, facts: WITH_VOUCHES });
    renderSwitch(api());
    await userEvent.click(
      await screen.findByRole("button", { name: "View as visitor" }),
    );
    const work = screen.getByRole("region", { name: /^Witnessed/u });
    expect(within(work).getByText(/Built the intake form/u)).toBeVisible();
    expect(within(work).getAllByText(/not confirmed/iu)[0]).toBeVisible();
    expect(within(work).queryByText(/Shipped the first version/u)).toBeNull();
    expect(within(work).queryByRole("button")).toBeNull();
  });

  it("shows the page as a visitor reads it, with no controls", async () => {
    serve({ owner: true, facts: FACTS });
    renderSwitch(api());
    await userEvent.click(
      await screen.findByRole("button", { name: "View as visitor" }),
    );
    expect(screen.queryByRole("heading", { name: "Your shelf" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Edit/u })).toBeNull();
    expect(
      screen.queryByText("Only you", { selector: "button *, button" }),
    ).toBeNull();
    // What they're after is not shown yet, so a visitor doesn't read it.
    expect(screen.queryByText("Looking for a collaborator")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Back to editing" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("shows what they're after on the page from its visibility word", async () => {
    serve({ owner: true, facts: FACTS });
    const writes = api();
    renderSwitch(writes);
    await userEvent.click(
      await screen.findByRole("button", {
        name: /What you're after: only you can see it/u,
      }),
    );
    expect(writes.saveWants).toHaveBeenCalledWith({
      wants: ["collaborator"],
      terms: {},
      shown: true,
    });
    expect(
      screen.getByRole("button", {
        name: /What you're after: it's on your public page/u,
      }),
    ).toHaveTextContent("Public");
  });

  it("re-edits past roles on the page, pasting their kept lines back in", async () => {
    serve({ owner: true, facts: FACTS });
    const writes = api();
    writes.saveBackground.mockResolvedValue({
      ...NO_BACKGROUND,
      lines: ["Data analyst, Lakeside Robotics 2025"],
      roles: [{ title: "Data analyst", at: "Lakeside Robotics", when: "2025" }],
      saidAt: "2026-11-18T15:00:00.000Z",
    });
    renderSwitch(writes);
    await userEvent.click(
      await screen.findByRole("button", { name: /Edit your past roles/u }),
    );
    const field = screen.getByLabelText(/Your past work/u);
    expect(field).toHaveValue("Data intern, Lakeside Robotics 2024");
    await userEvent.clear(field);
    await userEvent.type(field, "Data analyst, Lakeside Robotics 2025");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(writes.saveBackground).toHaveBeenCalledWith({
      text: "Data analyst, Lakeside Robotics 2025",
    });
    expect(
      await screen.findByText("Data analyst, Lakeside Robotics · 2025"),
    ).toBeInTheDocument();
    // What they're after stays editable under its plate's one word.
    expect(
      screen.getByRole("button", { name: /Edit what you're after/u }),
    ).toBeInTheDocument();
  });
});

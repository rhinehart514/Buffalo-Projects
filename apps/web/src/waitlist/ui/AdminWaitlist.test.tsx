import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AdminWaitlistResponse, AdminWaitlistRow } from "../contracts";

import { AdminWaitlist, type AdminWaitlistClient } from "./AdminWaitlist";

const id = (letter: string) => letter.repeat(64);

function person(
  letter: string,
  place: number | null,
  more: Partial<AdminWaitlistRow> = {},
): AdminWaitlistRow {
  return {
    id: id(letter),
    email: `${letter}@example.com`,
    uid: `u-${letter}`,
    status: place === null ? "admitted" : "waiting",
    place,
    joinedAt: "2026-11-19T12:00:00.000Z",
    source: "film",
    prior: null,
    makingLink: null,
    makingSentence: null,
    startingFresh: false,
    organization: null,
    hasProject: false,
    projectAt: null,
    admittedAt: null,
    admittedBy: null,
    listed: false,
    ...more,
  };
}

// The API's order is the line's order; the view must keep it as given, even
// where the emails or dates would sort another way.
const line = [
  person("c", 1, {
    source: "existing-account",
    prior: { kind: "account", since: "2026-03-01T12:00:00.000Z" },
    listed: true,
  }),
  person("a", 2, {
    makingLink: "https://a.example.com/",
    makingSentence: "A ceramics shop on Elmwood, with a kiln I share.",
    organization: "Clay Co",
    hasProject: true,
    projectAt: "2026-11-20T12:00:00.000Z",
  }),
  person("b", 3, { startingFresh: true, source: "shared-link" }),
  person("d", 4),
];

const admitted = [
  person("e", null, {
    admittedAt: "2026-11-21T12:00:00.000Z",
    admittedBy: "owner@example.com",
  }),
];

function makeClient(
  first: AdminWaitlistResponse = {
    line,
    admitted,
    counts: { waiting: 4, admitted: 1, removed: 2 },
  },
) {
  let state = first;
  const client = {
    list: vi.fn(async () => state),
    act: vi.fn(async (action: "admit" | "undo", ids: readonly string[]) => {
      if (action === "admit") {
        const moved = state.line.filter((row) => ids.includes(row.id));
        state = {
          line: state.line
            .filter((row) => !ids.includes(row.id))
            .map((row, index) => ({ ...row, place: index + 1 })),
          admitted: [
            ...moved.map((row) => ({
              ...row,
              status: "admitted" as const,
              place: null,
              admittedAt: "2026-11-22T12:00:00.000Z",
            })),
            ...state.admitted,
          ],
          counts: {
            ...state.counts,
            waiting: state.counts.waiting - moved.length,
            admitted: state.counts.admitted + moved.length,
          },
        };
      } else {
        const back = state.admitted.filter((row) => ids.includes(row.id));
        state = {
          line: [
            ...state.line,
            ...back.map((row) => ({ ...row, status: "waiting" as const })),
          ].map((row, index) => ({ ...row, place: index + 1 })),
          admitted: state.admitted.filter((row) => !ids.includes(row.id)),
          counts: {
            ...state.counts,
            waiting: state.counts.waiting + back.length,
            admitted: state.counts.admitted - back.length,
          },
        };
      }
      return { changed: [...ids], skipped: [] };
    }),
    previewPrior: vi.fn(async () => ({
      mode: "preview" as const,
      accounts: 5,
      earlyAccess: 3,
      alreadyInLine: 2,
      listed: 1,
    })),
    seedPrior: vi.fn(async () => ({
      mode: "written" as const,
      written: 8,
      kept: 2,
    })),
  } satisfies AdminWaitlistClient;
  return client;
}

async function open(client = makeClient()) {
  render(<AdminWaitlist client={client} />);
  const rows = await screen.findByRole("list", { name: "Waiting, in order" });
  return { client, rows };
}

const emailsIn = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent?.match(/[a-z]@example\.com/u)?.[0]);

describe("AdminWaitlist", () => {
  it("shows the real counts and the line in the order the API gave it", async () => {
    const { rows } = await open();
    const counts = screen.getByLabelText("Counts");
    expect(within(counts).getByText("Waiting").nextSibling).toHaveTextContent(
      "4",
    );
    expect(counts).toHaveTextContent(/Let in\s*1/u);
    expect(counts).toHaveTextContent(/Left\s*2/u);
    expect(emailsIn(rows)).toEqual([
      "c@example.com",
      "a@example.com",
      "b@example.com",
      "d@example.com",
    ]);
  });

  it("shows what each person said, the prior mark and the env-list note", async () => {
    const { rows } = await open();
    const [first, second, third, fourth] =
      within(rows).getAllByRole("listitem");
    expect(first).toHaveTextContent("Here before, account since Mar 1");
    expect(first).toHaveTextContent("Already let in by the env list");
    expect(first).toHaveTextContent("Had an account");
    expect(second).not.toHaveTextContent("Here before");
    const link = within(second!).getByRole("link", { name: "a.example.com" });
    expect(link).toHaveAttribute("href", "https://a.example.com/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(second).toHaveTextContent(
      "A ceramics shop on Elmwood, with a kiln I share.",
    );
    expect(second).toHaveTextContent("With Clay Co");
    expect(second).toHaveTextContent("Put a project up Nov 20");
    expect(second).toHaveTextContent("Came from the film");
    expect(third).toHaveTextContent("Nothing yet");
    expect(third).toHaveTextContent("Came from a shared link");
    expect(fourth).toHaveTextContent("Didn’t say what they’re making");
    expect(fourth).not.toHaveTextContent("Put a project up");
  });

  it("counts the chosen people in the button and names them before letting them in", async () => {
    const { client, rows } = await open();
    const letIn = screen.getByRole("button", { name: "Let people in" });
    expect(letIn).toBeDisabled();
    fireEvent.click(
      within(rows).getByRole("checkbox", { name: "Choose a@example.com" }),
    );
    expect(
      screen.getByRole("button", { name: "Let 1 person in" }),
    ).toBeEnabled();
    fireEvent.click(
      within(rows).getByRole("checkbox", { name: "Choose d@example.com" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Let 2 people in" }));

    const confirm = await screen.findByRole("dialog", {
      name: "Let 2 people in?",
    });
    const named = within(confirm).getByRole("list", { name: "Letting in" });
    expect(named).toHaveTextContent("a@example.com");
    expect(named).toHaveTextContent("d@example.com");
    expect(named).not.toHaveTextContent("b@example.com");
    expect(client.act).not.toHaveBeenCalled();

    fireEvent.click(
      within(confirm).getByRole("button", { name: "Let 2 people in" }),
    );
    await waitFor(() =>
      expect(client.act).toHaveBeenCalledWith("admit", [id("a"), id("d")]),
    );
    expect(
      await screen.findByText(/Let in a@example\.com and d@example\.com\./u),
    ).toBeVisible();
    const after = screen.getByRole("list", { name: "Waiting, in order" });
    expect(emailsIn(after)).toEqual(["c@example.com", "b@example.com"]);
    expect(
      screen.getByRole("list", { name: "Let in, newest first" }),
    ).toHaveTextContent("a@example.com");
  });

  it("closes the confirm step without letting anyone in", async () => {
    const { client, rows } = await open();
    fireEvent.click(
      within(rows).getByRole("checkbox", { name: "Choose b@example.com" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Let 1 person in" }));
    const confirm = await screen.findByRole("dialog");
    fireEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(client.act).not.toHaveBeenCalled();
  });

  it("undoes the most recent batch", async () => {
    const { client, rows } = await open();
    fireEvent.click(
      within(rows).getByRole("checkbox", { name: "Choose c@example.com" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Let 1 person in" }));
    const confirm = await screen.findByRole("dialog");
    fireEvent.click(
      within(confirm).getByRole("button", { name: "Let 1 person in" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() =>
      expect(client.act).toHaveBeenLastCalledWith("undo", [id("c")]),
    );
    expect(
      await screen.findByText(/Took back c@example\.com\./u),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("takes one admission back from the let-in list after a second press", async () => {
    const { client } = await open();
    const list = screen.getByRole("list", { name: "Let in, newest first" });
    fireEvent.click(within(list).getByRole("button", { name: "Take back" }));
    expect(client.act).not.toHaveBeenCalled();
    fireEvent.click(
      within(list).getByRole("button", { name: "Take back e@example.com" }),
    );
    await waitFor(() =>
      expect(client.act).toHaveBeenCalledWith("undo", [id("e")]),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("list", { name: "Waiting, in order" }),
      ).toHaveTextContent("e@example.com"),
    );
  });

  it("filters by what people have, and by email", async () => {
    const { rows } = await open();
    fireEvent.click(screen.getByRole("button", { name: "Has a project" }));
    expect(emailsIn(rows)).toEqual(["a@example.com"]);
    fireEvent.click(screen.getByRole("button", { name: "Nothing yet" }));
    expect(emailsIn(rows)).toEqual(["b@example.com"]);
    fireEvent.click(
      screen.getByRole("button", { name: "With an organization" }),
    );
    expect(emailsIn(rows)).toEqual(["a@example.com"]);
    fireEvent.click(screen.getByRole("button", { name: "Everyone" }));
    fireEvent.change(screen.getByLabelText("Filter by email"), {
      target: { value: "D@EX" },
    });
    expect(emailsIn(rows)).toEqual(["d@example.com"]);
    fireEvent.change(screen.getByLabelText("Filter by email"), {
      target: { value: "nobody" },
    });
    expect(screen.getByText("Nobody in the line matches.")).toBeVisible();
  });

  it("chooses everyone shown at once", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Has a project" }));
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Choose all 1 shown" }),
    );
    expect(
      screen.getByRole("button", { name: "Let 1 person in" }),
    ).toBeEnabled();
  });

  it("says so when nobody is waiting", async () => {
    render(
      <AdminWaitlist
        client={makeClient({
          line: [],
          admitted: [],
          counts: { waiting: 0, admitted: 0, removed: 0 },
        })}
      />,
    );
    expect(await screen.findByText("Nobody is waiting.")).toBeVisible();
    expect(screen.getByText("Nobody has been let in yet.")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Let people in" }),
    ).toBeDisabled();
  });

  it("previews the people who were here before, and adds them only when confirmed", async () => {
    const { client } = await open();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Bring in people who were here before",
      }),
    );
    const sheet = await screen.findByRole("dialog", {
      name: "Bring in people who were here before?",
    });
    expect(client.previewPrior).toHaveBeenCalledTimes(1);
    expect(sheet).toHaveTextContent(
      "5with an account made before the waitlist opened",
    );
    expect(sheet).toHaveTextContent(
      "3who asked for early access and have no account",
    );
    expect(sheet).toHaveTextContent("2already on the line");
    expect(sheet).toHaveTextContent("1already let in by the env list");
    expect(client.seedPrior).not.toHaveBeenCalled();
    fireEvent.click(
      within(sheet).getByRole("button", { name: "Add 8 people to the line" }),
    );
    await waitFor(() => expect(client.seedPrior).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByText(
        /Added 8 people to the front of the line\. 2 people were already on it/u,
      ),
    ).toBeVisible();
    expect(client.list).toHaveBeenCalledTimes(2);
  });

  it("offers nothing to add when everyone is already there", async () => {
    const client = makeClient();
    client.previewPrior.mockResolvedValueOnce({
      mode: "preview",
      accounts: 0,
      earlyAccess: 0,
      alreadyInLine: 9,
      listed: 0,
    });
    await open(client);
    fireEvent.click(
      screen.getByRole("button", {
        name: "Bring in people who were here before",
      }),
    );
    const sheet = await screen.findByRole("dialog");
    expect(
      within(sheet).getByRole("button", { name: "Nobody to add" }),
    ).toBeDisabled();
  });

  it("says when the line cannot be read, and tries again", async () => {
    const client = makeClient();
    client.list.mockRejectedValueOnce(new Error("Unauthorized"));
    render(<AdminWaitlist client={client} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Unauthorized");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("list", { name: "Waiting, in order" }),
    ).toBeVisible();
  });
});

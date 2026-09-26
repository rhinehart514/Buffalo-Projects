import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { JoinCohort } from "./JoinCohort";
import { CohortOutcome, ShareCohortWork } from "./CohortWorkPanel";

import { useAuthStore } from "@/stores/authStore";
import { mockUser } from "@/test/setup/firebase-mocks";

const state = { fetch: vi.fn() };
beforeEach(() => {
  useAuthStore.setState({ user: mockUser });
  state.fetch.mockReset().mockResolvedValue({ data: null });
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) =>
    Response.json(await state.fetch(path, init)),
  );
});
afterEach(() => vi.unstubAllGlobals());

const change = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });

describe("participant-controlled cohort work", () => {
  it("requires sign-in and takes current members directly to their group", async () => {
    useAuthStore.setState({ user: null });
    const view = render(<JoinCohort cohortId="group" slug="builders" />);
    expect(
      screen.getByRole("link", { name: "Sign in to request a place" }),
    ).toHaveAttribute("href", "/signin?redirect=%2Fcohorts%2Fbuilders");
    expect(state.fetch).not.toHaveBeenCalled();
    view.unmount();
    useAuthStore.setState({ user: mockUser });
    state.fetch.mockImplementation(async (path: string) => ({
      data:
        path === "/api/manage/cohorts" ? [{ cohort: { id: "group" } }] : null,
    }));
    render(<JoinCohort cohortId="group" slug="builders" />);
    expect(
      await screen.findByRole("link", { name: "Open your cohort" }),
    ).toHaveAttribute("href", "/manage/cohorts/group");
    expect(
      screen.queryByRole("button", { name: "Request a place" }),
    ).not.toBeInTheDocument();
  });

  it("restores, updates and withdraws only the visitor's own request", async () => {
    const user = userEvent.setup();
    state.fetch.mockImplementation(async (path: string) => ({
      data: path.endsWith("mine=1")
        ? { name: "Alex", question: "My prototype" }
        : [],
    }));
    render(<JoinCohort cohortId="group" slug="builders" />);
    await waitFor(() =>
      expect(state.fetch).toHaveBeenCalledWith(
        expect.stringContaining("mine=1"),
        expect.anything(),
      ),
    );
    expect(await screen.findByDisplayValue("My prototype")).toBeInTheDocument();
    change("What would you bring to this group?", "A specific question");
    await user.click(screen.getByRole("button", { name: "Update my request" }));
    expect(
      await screen.findByText(
        /Participation begins when you accept an invitation/,
      ),
    ).toBeVisible();
    const call = state.fetch.mock.calls.find(
      ([, init]) => init?.method === "POST",
    );
    expect(JSON.parse(call?.[1].body)).toEqual({
      name: "Alex",
      question: "A specific question",
    });
    await user.click(
      screen.getByRole("button", { name: "Withdraw my request" }),
    );
    expect(await screen.findByText("Request withdrawn.")).toBeVisible();
    expect(state.fetch).toHaveBeenCalledWith(
      "/api/manage/cohorts/group/requests",
      expect.objectContaining({ method: "DELETE" }),
    );
    expect(
      screen.getByRole("button", { name: "Request a place" }),
    ).toBeEnabled();
  });

  it("preserves a failed join request for retry without claiming membership", async () => {
    const user = userEvent.setup();
    state.fetch.mockRejectedValue(new Error("Verify your email first."));
    render(<JoinCohort cohortId="group" slug="builders" />);
    change("Your name", "Alex");
    change("What would you bring to this group?", "My project");
    await user.click(screen.getByRole("button", { name: "Request a place" }));
    expect(await screen.findByText("Verify your email first.")).toBeVisible();
    expect(screen.getByLabelText("Your name")).toHaveValue("Alex");
    expect(
      screen.queryByRole("link", { name: "Open your cohort" }),
    ).not.toBeInTheDocument();
  });

  it("shares only reviewed material and retains the same retry identifier", async () => {
    const user = userEvent.setup();
    const saved = vi.fn();
    state.fetch
      .mockRejectedValueOnce(new Error("Try again."))
      .mockResolvedValue({});
    render(
      <ShareCohortWork
        cohortId="group"
        initialTitle="Original"
        initialBody="Selected text"
        onSaved={saved}
      />,
    );
    change("Your name in this group", "Alex");
    change("Title", "Reviewed title");
    change("Optional link", "https://example.com/demo");
    await user.click(
      screen.getByRole("button", { name: "Share with this cohort" }),
    );
    expect(await screen.findByText("Try again.")).toBeVisible();
    expect(screen.getByLabelText("What the group should know")).toHaveValue(
      "Selected text",
    );
    await user.click(
      screen.getByRole("button", { name: "Share with this cohort" }),
    );
    await waitFor(() => expect(saved).toHaveBeenCalledOnce());
    const first = JSON.parse(state.fetch.mock.calls[0]?.[1].body);
    const retry = JSON.parse(state.fetch.mock.calls[1]?.[1].body);
    expect(retry).toEqual(first);
    expect(first).toEqual({
      id: expect.any(String),
      title: "Reviewed title",
      body: "Selected text",
      authorName: "Alex",
      kind: "ask",
      url: "https://example.com/demo",
      meetingId: null,
    });
    expect(screen.getByLabelText("Title")).toHaveValue("");
  });

  it("saves a personal next step privately and preserves it after a failure", async () => {
    const user = userEvent.setup();
    let writes = 0;
    state.fetch.mockImplementation(async (path: string) => {
      if (path.endsWith("/projects")) {
        return { projects: [{ id: "mine", title: "My project" }] };
      }
      if (++writes === 1) {
        throw new Error("Save failed.");
      }
      return {};
    });
    render(<CohortOutcome cohortId="group" />);
    await user.click(
      screen.getByRole("button", { name: "Keep a private next step" }),
    );
    change("What changed?", "Interview customers");
    change("Your decision or next step", "Start with three interviews.");
    await user.click(screen.getByRole("button", { name: "Save privately" }));
    expect(await screen.findByText("Save failed.")).toBeVisible();
    expect(screen.getByLabelText("What changed?")).toHaveValue(
      "Interview customers",
    );
    await user.click(screen.getByRole("button", { name: "Save privately" }));
    expect(
      await screen.findByText(/Saved to your private work log/),
    ).toBeVisible();
    const calls = state.fetch.mock.calls.filter(([path]) =>
      path.endsWith("/work-entries"),
    );
    const body = JSON.parse(calls[0]?.[1].body);
    expect(body).toMatchObject({
      title: "Interview customers",
      annotation: "Start with three interviews.",
      visibility: "private",
    });
    expect(JSON.parse(calls[1]?.[1].body).operationId).toBe(body.operationId);
    expect(body).not.toHaveProperty("projectId");
  });
});

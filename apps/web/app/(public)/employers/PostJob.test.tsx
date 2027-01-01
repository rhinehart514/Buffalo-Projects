import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PostJob, Waiting } from "./PostJob";

import { useAuthStore } from "@/stores/authStore";

const fetchMock = vi.fn();
const router = {
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  prefetch: vi.fn(),
};

function renderForm() {
  render(
    <AppRouterContext.Provider value={router}>
      <PostJob waiting={false} />
    </AppRouterContext.Provider>,
  );
}

beforeEach(() => {
  useAuthStore.setState({ user: null, initialized: true, loading: false });
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

describe("PostJob", () => {
  it("shows a job waiting for a check as it will read, and how to change it", () => {
    render(
      <Waiting
        job={{
          title: "Line cook",
          employer: "Joe’s Diner",
          pay: "$19–$21 an hour",
          location: "Buffalo, NY",
          apply: "joe@joesdiner.test",
          description: "Grill and prep, mornings.",
        }}
      />,
    );
    const job = screen.getByRole("article", {
      name: "Your job as it will read",
    });
    expect(job).toHaveTextContent("Line cook");
    expect(job).toHaveTextContent("Joe’s Diner · Buffalo, NY");
    expect(job).toHaveTextContent("$19–21/hr");
    expect(screen.getByRole("link", { name: "write to us" })).toHaveAttribute(
      "href",
      "/about#contact",
    );
  });

  it("does not say it filled anything in after writing from scratch", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(
      screen.getByRole("button", { name: "Write it from scratch" }),
    );
    expect(
      screen.getByRole("heading", { name: "Check your job" }),
    ).toBeVisible();
    expect(screen.queryByText(/We filled in/u)).not.toBeInTheDocument();
  });

  it("goes on with the words as pasted when the read takes too long", async () => {
    const user = userEvent.setup();
    // The read never answers; the clock running out aborts it.
    const clock = new AbortController();
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(clock.signal);
    fetchMock.mockImplementation(
      (_url: string, init?: { signal?: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new Error("read timed out")),
          );
        }),
    );
    renderForm();
    await user.type(
      screen.getByRole("textbox", { name: "Your job posting" }),
      "Line cook, 6am to 2pm, $19 an hour",
    );
    await user.click(screen.getByRole("button", { name: "Read it" }));
    clock.abort(new DOMException("timed out", "TimeoutError"));
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Check your job" }),
      ).toBeVisible(),
    );
    expect(screen.getByRole("textbox", { name: "The job" })).toHaveValue(
      "Line cook, 6am to 2pm, $19 an hour",
    );
    expect(screen.getByText(/We kept your words as the job/u)).toBeVisible();
    timeout.mockRestore();
  });
});

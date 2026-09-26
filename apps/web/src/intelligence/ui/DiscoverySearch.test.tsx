// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DiscoverySearch, EvidenceMatch } from "./DiscoverySearch";
import { discover } from "../discover";
import {
  fixtureInput,
  fixtureReader,
  fixtureRecord,
  fixtureTime,
} from "../tests/fixtures";

afterEach(cleanup);
const search = vi.fn(async (input) =>
  discover(input, { reader: fixtureReader(), now: () => fixtureTime }),
);
describe("discovery interface", () => {
  it("offers accountless search with explicit privacy copy and labeled controls", () => {
    render(<DiscoverySearch search={search} />);
    expect(
      screen.getByRole("textbox", {
        name: "What are you trying to make happen?",
      }),
    ).toBeRequired();
    expect(
      screen.getByRole("combobox", { name: "Look for" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Search is not saved/)).toBeInTheDocument();
  });
  it("searches, shows source-backed matches and lets the user inspect evidence", async () => {
    const user = userEvent.setup();
    render(<DiscoverySearch search={search} />);
    await user.type(
      screen.getByRole("textbox", {
        name: "What are you trying to make happen?",
      }),
      "CAD hardware",
    );
    await user.click(screen.getByRole("button", { name: "Search Buffalo" }));
    expect(
      await screen.findByRole("link", {
        name: "CAD help for a sensor enclosure",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Evidence and limits").length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getByRole("link", { name: "Save a private intention" }),
    ).toHaveAttribute("href", "/app/intelligence");
    expect(screen.getByText("What was searched?")).toBeInTheDocument();
  });
  it("does not fabricate a result when there are no matches", async () => {
    const user = userEvent.setup();
    render(<DiscoverySearch search={search} />);
    await user.type(
      screen.getByRole("textbox", {
        name: "What are you trying to make happen?",
      }),
      "unmatched-fixture-term",
    );
    await user.click(screen.getByRole("button", { name: "Search Buffalo" }));
    expect(
      await screen.findByRole("heading", {
        name: "No supported matches in this search.",
      }),
    ).toBeInTheDocument();
  });
  it("retains the request after a failed search", async () => {
    const user = userEvent.setup();
    render(
      <DiscoverySearch
        search={async () => {
          throw new Error("Synthetic service outage");
        }}
      />,
    );
    const field = screen.getByRole("textbox", {
      name: "What are you trying to make happen?",
    });
    await user.type(field, "CAD hardware");
    await user.click(screen.getByRole("button", { name: "Search Buffalo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Synthetic service outage",
    );
    expect(field).toHaveValue("CAD hardware");
  });
  it("passes hard filters and never silently opts into external processing", async () => {
    const user = userEvent.setup();
    const run = vi.fn(search);
    render(<DiscoverySearch search={run} />);
    await user.type(
      screen.getByRole("textbox", {
        name: "What are you trying to make happen?",
      }),
      "CAD",
    );
    await user.click(screen.getByRole("combobox", { name: "Look for" }));
    await user.click(await screen.findByRole("option", { name: "Events" }));
    await user.type(
      screen.getByRole("textbox", {
        name: "Location in the source (optional)",
      }),
      "Buffalo",
    );
    await user.click(screen.getByRole("button", { name: "Search Buffalo" }));
    await waitFor(() => expect(run).toHaveBeenCalled());
    expect(run.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        allowExternalProcessing: false,
        criteria: {
          kinds: ["event"],
          location: "Buffalo",
          excludedOrganizations: [],
        },
      }),
    );
  });
  it("saves only the submitted request after an explicit action", async () => {
    const user = userEvent.setup();
    const save = vi.fn(async () => undefined);
    render(<DiscoverySearch search={search} onSave={save} />);
    await user.type(
      screen.getByRole("textbox", {
        name: "What are you trying to make happen?",
      }),
      "CAD",
    );
    await user.click(screen.getByRole("button", { name: "Search Buffalo" }));
    expect(save).not.toHaveBeenCalled();
    await user.click(
      await screen.findByRole("button", { name: "Keep watching this" }),
    );
    expect(
      await screen.findByRole("button", { name: "Saved privately" }),
    ).toBeDisabled();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        request: "CAD",
        allowExternalProcessing: false,
      }),
    );
  });
  it("ignores superseded search results", async () => {
    type Output = Awaited<ReturnType<typeof discover>>;
    const resolvers: ((result: Output) => void)[] = [];
    render(
      <DiscoverySearch
        search={async () => new Promise((resolve) => resolvers.push(resolve))}
      />,
    );
    const field = screen.getByRole("textbox", {
      name: "What are you trying to make happen?",
    });
    fireEvent.change(field, { target: { value: "CAD" } });
    fireEvent.submit(field.closest("form")!);
    fireEvent.change(field, { target: { value: "unmatched-fixture-term" } });
    fireEvent.submit(field.closest("form")!);
    const latest = await discover(
      { request: "unmatched-fixture-term" },
      { reader: fixtureReader(), now: () => fixtureTime },
    );
    const stale = await discover(fixtureInput, {
      reader: fixtureReader(),
      now: () => fixtureTime,
    });
    resolvers[1]!(latest);
    await screen.findByRole("heading", {
      name: "No supported matches in this search.",
    });
    resolvers[0]!(stale);
    await waitFor(() =>
      expect(
        screen.queryByRole("link", { name: "CAD help for a sensor enclosure" }),
      ).not.toBeInTheDocument(),
    );
  });
  it("renders untrusted source text as text rather than executing markup", async () => {
    const record = fixtureRecord({
      summary: '<script>alert("bad")</script> CAD hardware',
    });
    const result = await discover(fixtureInput, {
      reader: fixtureReader([record]),
      now: () => fixtureTime,
    });
    const rendered = render(<EvidenceMatch match={result.matches[0]!} />);
    expect(rendered.container.querySelector("script")).toBeNull();
    expect(screen.getByText(/<script>/)).toBeInTheDocument();
  });
});

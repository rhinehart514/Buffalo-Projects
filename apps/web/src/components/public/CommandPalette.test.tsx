import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CommandPalette, type PaletteSearch } from "./CommandPalette";
import { shellPlaces } from "./publicNavigation";

import type { QuickFindResult } from "@/map/quickFind";
import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";

const NONE: QuickFindResult = { jobs: [], events: [], organizations: [] };

const FOUND: QuickFindResult = {
  jobs: [
    {
      kind: "job",
      title: "Data Scientist",
      detail: "Kaleida Health · Amherst",
      href: "/jobs/ds-1",
      indices: [],
    },
  ],
  events: [
    {
      kind: "event",
      title: "Data Science Night",
      detail: "Buffalo Data",
      href: "/events/data-night",
      indices: [],
    },
  ],
  organizations: [],
};

function renderPalette({
  search = vi.fn<PaletteSearch>(async () => FOUND),
  builders = false,
}: { search?: PaletteSearch; builders?: boolean } = {}) {
  const router = recordingRouter();
  const onClose = vi.fn();
  render(
    <NextRouterFrame pathname="/about" router={router}>
      <div data-instrument="">
        <CommandPalette
          places={shellPlaces({ builders })}
          onClose={onClose}
          search={search}
        />
      </div>
    </NextRouterFrame>,
  );
  const input = screen.getByRole("combobox", {
    name: "Search pages, jobs, events and organizations",
  });
  return { router, onClose, input, user: userEvent.setup() };
}

function activeOption(input: HTMLElement) {
  const id = input.getAttribute("aria-activedescendant");
  return id ? document.getElementById(id) : null;
}

describe("CommandPalette", () => {
  it("opens on the pages, focused in the field, the first one active", async () => {
    const { input } = renderPalette();
    await waitFor(() => expect(input).toHaveFocus());
    const pages = screen.getByRole("group", { name: "Pages" });
    expect(
      within(pages)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Jobs", "Events", "Organizations", "Reports"]);
    expect(activeOption(input)).toHaveTextContent("Jobs");
    expect(activeOption(input)).toHaveAttribute("aria-selected", "true");
  });

  it("lists Builders, and never an empty Asks, while builder pages are public", () => {
    renderPalette({ builders: true });
    expect(screen.getByRole("option", { name: "Builders" })).toBeVisible();
    expect(screen.queryByRole("option", { name: "Asks" })).toBeNull();
  });

  it("moves with the arrow keys, wraps, and opens the active row on Enter", async () => {
    const { input, user, router, onClose } = renderPalette();
    await user.click(input);
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(activeOption(input)).toHaveTextContent("Organizations");
    await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(activeOption(input)).toHaveTextContent("Reports");
    await user.keyboard("{Enter}");
    expect(router.visits).toEqual(["/reports"]);
    expect(onClose).toHaveBeenCalled();
  });

  it("finds records, grouped by noun, with the typed letters in bold", async () => {
    const search = vi.fn<PaletteSearch>(async () => FOUND);
    const { input, user } = renderPalette({ search });
    await user.type(input, "data");
    const jobs = await screen.findByRole("group", { name: "Jobs" });
    expect(search).toHaveBeenCalledWith("data", expect.any(AbortSignal));
    const row = within(jobs).getByRole("option");
    expect(row).toHaveAttribute("href", "/jobs/ds-1");
    expect(row.querySelector("b")).toHaveTextContent("Data");
    expect(screen.getByRole("group", { name: "Events" })).toBeVisible();
    expect(screen.queryByRole("group", { name: "Pages" })).toBeNull();
    // The first record is active and Enter opens it.
    expect(activeOption(input)).toHaveTextContent("Data Scientist");
  });

  it("says nothing matches when nothing does", async () => {
    const { input, user } = renderPalette({ search: async () => NONE });
    await user.type(input, "zzzq");
    expect(await screen.findByText("Nothing matches “zzzq”.")).toBeVisible();
    expect(input).not.toHaveAttribute("aria-activedescendant");
  });

  it("says when search failed and tries again on request", async () => {
    const search = vi
      .fn<PaletteSearch>()
      .mockRejectedValueOnce(new Error("503"))
      .mockResolvedValue(FOUND);
    const { input, user } = renderPalette({ search });
    await user.type(input, "data");
    expect(await screen.findByText(/Search didn’t load/u)).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Search didn’t load");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("group", { name: "Jobs" })).toBeVisible();
    expect(search).toHaveBeenCalledTimes(2);
  });

  it("clears the field on the first Escape and closes on the second", async () => {
    const { input, user, onClose } = renderPalette({
      search: async () => NONE,
    });
    await user.type(input, "jo");
    await user.keyboard("{Escape}");
    expect(input).toHaveValue("");
    expect(onClose).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});

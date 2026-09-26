import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicMapFieldProjection } from "./projections";

const guest = vi.hoisted(() => ({
  count: 1,
  unavailableCount: 0,
  status: "idle" as "idle" | "importing" | "error",
  importAll: vi.fn(),
  keepOnDevice: vi.fn(),
  forgetUnavailable: vi.fn(),
}));

vi.mock("./useSavedMapItems", () => ({
  useSavedMapItems: () => ({
    saved: new Set<string>(),
    toggle: vi.fn(),
    account: true,
    guestImport: guest,
  }),
}));

vi.mock("./MapNavigation", () => ({
  MapNavigation: ({ savedAction }: { savedAction?: ReactNode }) => (
    <nav aria-label="Explore Buffalo Projects">{savedAction}</nav>
  ),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock("next/dynamic", () => ({
  default: () =>
    function DynamicStub() {
      return null;
    },
}));

import { PublicMapShell } from "./PublicMapShell";

const field: PublicMapFieldProjection = {
  contractVersion: "1.0.0",
  id: "public.buffalo-field",
  kind: "buffalo-field",
  version: "1.0.0",
  generatedAt: "2026-08-18T20:22:00Z",
  scope: { kind: "public" },
  evidence: [],
  data: {
    asOf: "2026-08-18",
    counts: { jobs: 0, events: 0, places: 0 },
    items: [],
  },
};

describe("PublicMapShell guest save import", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/?q=local");
    guest.count = 1;
    guest.unavailableCount = 0;
    guest.status = "idle";
    guest.importAll.mockReset();
    guest.keepOnDevice.mockReset();
    guest.forgetUnavailable.mockReset();
    guest.importAll.mockResolvedValue({
      imported: 1,
      alreadySaved: 0,
      unavailable: 0,
      failed: 0,
    });
  });

  it("offers an explicit, keyboard reachable account import and announces its result", async () => {
    const user = userEvent.setup();
    render(<PublicMapShell field={field} nowIso="2026-08-18T20:22:00Z" />);

    const notice = screen.getByRole("region", { name: "Browser saved items" });
    expect(notice).toHaveTextContent("1 saved on this browser");
    expect(
      within(notice).getByRole("button", { name: "Add to my account" }),
    ).toBeEnabled();
    expect(
      within(notice).getByRole("button", { name: "Not now" }),
    ).toBeEnabled();
    expect(guest.importAll).not.toHaveBeenCalled();

    await user.click(
      within(notice).getByRole("button", { name: "Add to my account" }),
    );

    expect(guest.importAll).toHaveBeenCalledOnce();
    expect(within(notice).getByRole("status")).toHaveTextContent(
      "1 saved item added to your account.",
    );
  });

  it("keeps unavailable browser saves explicit and separate from retryable failures", async () => {
    const user = userEvent.setup();
    guest.unavailableCount = 1;
    guest.importAll.mockResolvedValue({
      imported: 0,
      alreadySaved: 0,
      unavailable: 1,
      failed: 0,
    });
    const rendered = render(
      <PublicMapShell field={field} nowIso="2026-08-18T20:22:00Z" />,
    );

    const notice = screen.getByRole("region", { name: "Browser saved items" });
    expect(notice).toHaveTextContent(
      "1 saved item cannot be added from the current map",
    );
    await user.click(
      within(notice).getByRole("button", { name: "Remove from browser" }),
    );
    expect(guest.forgetUnavailable).toHaveBeenCalledOnce();

    rendered.unmount();
    guest.status = "error";
    render(<PublicMapShell field={field} nowIso="2026-08-18T20:22:00Z" />);
    expect(
      screen.getAllByRole("button", { name: "Try again" }).length,
    ).toBeGreaterThan(0);
  });
});

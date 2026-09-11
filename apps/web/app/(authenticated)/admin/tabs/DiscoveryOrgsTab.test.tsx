import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/getIdToken", () => ({
  getIdToken: vi.fn().mockResolvedValue("admin-token"),
}));

import { DiscoveryOrgsTab } from "./DiscoveryOrgsTab";

const org = {
  id: "org-1",
  name: "Acme",
  type: "recruiter",
  domain: "acme.example",
  verified: true,
  mcpEnabled: true,
  queryCount: 7,
  queryLimit: 100,
  queryWindowDays: 30,
  queryWindowStartedAt: "2026-09-01T00:00:00.000Z",
  apiKeyPrefix: "bd_live_example…",
};

describe("DiscoveryOrgsTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ orgs: [org] }), { status: 200 }),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              org: { ...org, id: "org-2", name: "Launch NY" },
              apiKey: "bd_live_one_time_secret",
            }),
            { status: 201 },
          ),
        ),
    );
  });

  it("creates an organization and presents the one-time key", async () => {
    const user = userEvent.setup();
    render(<DiscoveryOrgsTab />);

    expect(await screen.findByText("Acme")).toBeVisible();
    await user.type(
      screen.getByRole("textbox", { name: /organization name/i }),
      "Launch NY",
    );
    await user.click(
      screen.getByRole("button", {
        name: "Create organization and issue key",
      }),
    );

    expect(await screen.findByText("bd_live_one_time_secret")).toBeVisible();
    expect(screen.getByText("Launch NY")).toBeVisible();
    expect(fetch).toHaveBeenLastCalledWith(
      "/api/admin/discovery-orgs",
      expect.objectContaining({ method: "POST" }),
    );
  });
});

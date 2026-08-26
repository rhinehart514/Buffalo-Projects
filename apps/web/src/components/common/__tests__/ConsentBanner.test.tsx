import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_ENABLE_ANALYTICS", "true");
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  localStorage.clear();
});

describe("ConsentBanner", () => {
  it("asks only when analytics consent is unset", async () => {
    const { default: ConsentBanner } = await import("../ConsentBanner");
    render(<ConsentBanner />);

    expect(
      await screen.findByRole("region", { name: "Analytics consent banner" }),
    ).toBeVisible();
  });

  it("honors a stored decline without obstructing the page again", async () => {
    localStorage.setItem("buffalo-analytics-consent", "denied");
    const { default: ConsentBanner } = await import("../ConsentBanner");
    render(<ConsentBanner />);

    await waitFor(() => {
      expect(
        screen.queryByRole("region", { name: "Analytics consent banner" }),
      ).not.toBeInTheDocument();
    });
  });
});

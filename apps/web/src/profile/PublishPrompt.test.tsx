import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PublishPrompt, shouldShowPublishPrompt } from "./PublishPrompt";

import { BUILDER_CHANGED_EVENT } from "@/lib/projectEvents";

const base = {
  privacy: "private" as const,
  projectCount: 1,
  publicWorkEntryCount: 0,
  dismissed: false,
};

describe("shouldShowPublishPrompt", () => {
  it("offers publishing once a private Builder has a project or public update", () => {
    expect(shouldShowPublishPrompt(base)).toBe(true);
    expect(
      shouldShowPublishPrompt({
        ...base,
        projectCount: 0,
        publicWorkEntryCount: 2,
      }),
    ).toBe(true);
  });

  it("stays quiet with nothing to show, once public or link-shared, after dismissal, or when privacy is unknown", () => {
    expect(
      shouldShowPublishPrompt({
        ...base,
        projectCount: 0,
        publicWorkEntryCount: 0,
      }),
    ).toBe(false);
    expect(
      shouldShowPublishPrompt({
        ...base,
        projectCount: 0,
        publicWorkEntryCount: null,
      }),
    ).toBe(false);
    expect(shouldShowPublishPrompt({ ...base, privacy: "public" })).toBe(false);
    expect(shouldShowPublishPrompt({ ...base, privacy: "link" })).toBe(false);
    expect(shouldShowPublishPrompt({ ...base, privacy: undefined })).toBe(
      false,
    );
    expect(shouldShowPublishPrompt({ ...base, dismissed: true })).toBe(false);
  });
});

describe("PublishPrompt", () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("publishes only when the Builder presses the button", async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
      Response.json({ builder: { privacy: "public" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const changed = vi.fn();
    window.addEventListener(BUILDER_CHANGED_EVENT, changed);

    render(
      <PublishPrompt
        handle="mara"
        privacy="private"
        projectCount={1}
        publicWorkEntryCount={0}
      />,
    );
    expect(
      await screen.findByRole("heading", { name: "Ready to show your work?" }),
    ).toBeVisible();
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole("button", { name: "Publish my profile" }),
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/builder");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(String(init?.body))).toEqual({ privacy: "public" });
    await waitFor(() => expect(changed).toHaveBeenCalled());
    window.removeEventListener(BUILDER_CHANGED_EVENT, changed);
  });

  it("stays dismissed for this handle", async () => {
    const { unmount } = render(
      <PublishPrompt
        handle="mara"
        privacy="private"
        projectCount={1}
        publicWorkEntryCount={0}
      />,
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Not now" }),
    );
    expect(
      screen.queryByRole("heading", { name: "Ready to show your work?" }),
    ).not.toBeInTheDocument();
    unmount();

    render(
      <PublishPrompt
        handle="mara"
        privacy="private"
        projectCount={1}
        publicWorkEntryCount={0}
      />,
    );
    expect(
      screen.queryByRole("heading", { name: "Ready to show your work?" }),
    ).not.toBeInTheDocument();
  });
});

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SubscribeToOwnerAuth } from "@/profile/owner";
import { ProofActionBar } from "@/profile/public/ProofActionBar";

const signedOut: SubscribeToOwnerAuth = async (onUser) => {
  onUser(null);
  return () => undefined;
};

/** Signed in as the builder whose handle the API answers with. */
function signedInAs(handle: string): SubscribeToOwnerAuth {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ builder: { handle } })),
  );
  return async (onUser) => {
    onUser({ getIdToken: async () => "token" });
    return () => undefined;
  };
}

const base = {
  name: "Jordan",
  handle: "jordan",
  profileUrl: "https://buffaloprojects.com/b/jordan",
} as const;

afterEach(() => vi.unstubAllGlobals());

describe("ProofActionBar", () => {
  it("gives a visitor one primary action, Share and QR, held to the foot when there is work", () => {
    const { container } = render(
      <ProofActionBar
        {...base}
        contactLink={null}
        hasWork
        subscribeToAuth={signedOut}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Copy profile link" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Show QR code" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit work" })).toBeNull();
    expect(container.querySelector(".sticky.bottom-4")).toBeInTheDocument();
  }, 30_000);

  it("renders nothing for a visitor to a record with no work and no contact", () => {
    const { container } = render(
      <ProofActionBar
        {...base}
        contactLink={null}
        hasWork={false}
        subscribeToAuth={signedOut}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("gives the owner Edit work and the page's visibility instead of Contact", async () => {
    render(
      <ProofActionBar
        {...base}
        privacy="public"
        contactLink={{
          href: "https://linkedin.com/in/jordan",
          label: "Contact on LinkedIn",
        }}
        hasWork
        subscribeToAuth={signedInAs("jordan")}
      />,
    );

    expect(
      await screen.findByRole("link", { name: "Edit work" }),
    ).toHaveAttribute("href", "/app");
    expect(screen.getByText("Public")).toBeVisible();
    expect(
      screen.queryByRole("link", { name: /Contact on LinkedIn/ }),
    ).toBeNull();
  });

  it("never shows owner controls to someone signed in as another builder", async () => {
    const subscribe = signedInAs("someone-else");
    render(
      <ProofActionBar
        {...base}
        contactLink={{
          href: "https://linkedin.com/in/jordan",
          label: "Contact on LinkedIn",
        }}
        hasWork
        subscribeToAuth={subscribe}
      />,
    );
    expect(
      await screen.findByRole("link", { name: /Contact on LinkedIn/ }),
    ).toBeVisible();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(screen.queryByRole("link", { name: "Edit work" })).toBeNull();
  });

  it("traps the QR dialog and restores focus when Escape closes it", async () => {
    const user = userEvent.setup();
    render(
      <ProofActionBar
        {...base}
        contactLink={null}
        hasWork
        subscribeToAuth={signedOut}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Show QR code" });
    await user.click(trigger);
    expect(
      screen.getByRole("dialog", { name: "Share Jordan's profile" }),
    ).toBeVisible();

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: "Share Jordan's profile" }),
    ).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

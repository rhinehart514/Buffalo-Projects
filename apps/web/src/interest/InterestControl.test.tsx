import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InterestControl } from "./InterestControl";

import type { watchSignedIn } from "@/services/http/clientAuth";

/** Nobody is signed in. */
const signedOut: typeof watchSignedIn = (callback) => {
  callback(null);
  return () => undefined;
};

const event = { kind: "event", id: "e1", organizationId: "org-1" } as const;
const organization = {
  kind: "organization",
  id: "org-1",
  organizationId: "org-1",
} as const;

describe("InterestControl signed out", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("asks for the chosen level through the email door", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        Response.json({ status: "sent", email: "jamie@example.com" }),
      );
    render(
      <InterestControl
        target={event}
        label="Maker night"
        href="/events/e1"
        watchAuth={signedOut}
        signedOutDoor={{ level: "notify", sentNote: "Open the link." }}
        choices={[
          { level: "interested", label: "I’d come", pressed: "Coming" },
          {
            level: "notify",
            label: "Tell me about the next one",
            pressed: "Telling you",
          },
        ]}
      />,
    );
    expect(screen.queryByRole("button", { name: "I’d come" })).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Tell me about the next one" }),
    );
    await user.type(
      screen.getByLabelText("Email address"),
      "jamie@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Send link" }));
    expect(await screen.findByText("Open the link.")).toBeInTheDocument();
    expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body))).toMatchObject(
      {
        email: "jamie@example.com",
        intent: {
          kind: "interest",
          payload: {
            target: event,
            level: "notify",
            label: "Maker night",
            href: "/events/e1",
          },
        },
      },
    );
  });

  it("shows nothing when the page offers a door of its own", () => {
    const { container } = render(
      <InterestControl
        target={event}
        label="Role"
        href="/jobs/j1"
        watchAuth={signedOut}
        signedOutDoor={null}
        choices={[
          {
            level: "interested",
            label: "I’m interested",
            pressed: "Interested",
          },
        ]}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("still sends an Organization follow to sign in and back", async () => {
    render(
      <InterestControl
        target={organization}
        label="Moog"
        href="/organizations/moog"
        watchAuth={signedOut}
        choices={[{ level: "follow", label: "Follow", pressed: "Following" }]}
      />,
    );
    expect(await screen.findByRole("link", { name: "Follow" })).toHaveAttribute(
      "href",
      "/signin?redirect=%2Forganizations%2Fmoog",
    );
  });
});

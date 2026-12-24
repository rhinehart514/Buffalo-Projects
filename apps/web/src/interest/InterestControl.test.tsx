import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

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
  it("opens the email door on the chosen level", () => {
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
    expect(
      screen.getByRole("button", { name: "Tell me about the next one" }),
    ).toBeEnabled();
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

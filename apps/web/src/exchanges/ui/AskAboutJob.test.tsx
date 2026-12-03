import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AskAboutJob } from "./AskAboutJob";

import type { User } from "@/domain/authUser";
import { useAuthStore } from "@/stores/authStore";

const person = { uid: "ana", email: "ana@example.com" } as User;

afterEach(() => useAuthStore.setState({ user: null }));

describe("AskAboutJob", () => {
  it("is the email door for someone signed out, with no sign-in wall", () => {
    useAuthStore.setState({ user: null });
    render(
      <AskAboutJob
        jobId="nurse-1"
        title="Registered Nurse"
        employer="Kaleida Health"
        organizationSlug="kaleida-health"
      />,
    );
    expect(
      screen.getByRole("button", { name: "Ask if it’s still open" }),
    ).toBeVisible();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
  });

  it("says the open field emails a link, not that it sends one somewhere", () => {
    useAuthStore.setState({ user: null });
    render(
      <AskAboutJob jobId="nurse-1" title="Registered Nurse" employer="Acme" />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Ask if it’s still open" }),
    );
    expect(
      screen.getByRole("button", { name: "Email me a link" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send link" })).toBeNull();
  });

  it("is still the door when the employer has no page here", () => {
    useAuthStore.setState({ user: null });
    render(
      <AskAboutJob jobId="nurse-1" title="Registered Nurse" employer="Acme" />,
    );
    expect(
      screen.getByRole("button", { name: "Ask if it’s still open" }),
    ).toBeVisible();
  });

  it("keeps the signed-in ask and application buttons, and shows no door", async () => {
    useAuthStore.setState({ user: person });
    render(
      <AskAboutJob
        jobId="nurse-1"
        title="Registered Nurse"
        employer="Kaleida Health"
        organizationSlug="kaleida-health"
      />,
    );
    expect(
      await screen.findByRole("button", {
        name: "Ask Kaleida Health if it’s still open",
      }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "I applied" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Ask if it’s still open" }),
    ).toBeNull();
  });
});

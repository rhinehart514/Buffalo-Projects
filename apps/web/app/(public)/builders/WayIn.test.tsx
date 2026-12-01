import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DoorWayIn, HeroWayIn } from "./WayIn";

import { useAuthStore } from "@/stores/authStore";

const WAITLIST = { href: "/beta", label: "Join the waitlist" };
const ASIDE = "Free. We let people in by hand, a few at a time.";

function signIn() {
  useAuthStore.setState({
    user: {
      uid: "u1",
      email: "a@b.co",
      displayName: null,
      photoURL: null,
      emailVerified: true,
    },
    initialized: true,
  });
}

describe("/builders way in", () => {
  afterEach(() => {
    useAuthStore.setState({ user: null });
  });

  it("sends someone already let in to their own work, not the waitlist", async () => {
    const readAdmission = vi.fn(async () => true);
    signIn();
    render(
      <>
        <HeroWayIn door={WAITLIST} readAdmission={readAdmission} />
        <DoorWayIn
          door={WAITLIST}
          aside={ASIDE}
          readAdmission={readAdmission}
        />
      </>,
    );
    const links = await screen.findAllByRole("link", {
      name: "Open your projects",
    });
    expect(links).toHaveLength(2);
    links.forEach((link) => expect(link).toHaveAttribute("href", "/app"));
    expect(screen.queryByText(/waitlist/u)).toBeNull();
    expect(screen.queryByText(ASIDE)).toBeNull();
  });

  it("keeps the waitlist for someone signed in but not let in", async () => {
    const readAdmission = vi.fn(async () => false);
    signIn();
    render(
      <DoorWayIn door={WAITLIST} aside={ASIDE} readAdmission={readAdmission} />,
    );
    await vi.waitFor(() => expect(readAdmission).toHaveBeenCalled());
    expect(
      screen.getByRole("link", { name: "Join the waitlist" }),
    ).toHaveAttribute("href", "/beta");
    expect(screen.getByText(ASIDE)).toBeVisible();
  });

  it("gives a signed-out visitor the waitlist without asking the server", () => {
    const readAdmission = vi.fn(async () => true);
    useAuthStore.setState({ user: null, initialized: true });
    render(<HeroWayIn door={WAITLIST} readAdmission={readAdmission} />);
    expect(
      screen.getByRole("link", { name: "Making something? Join the waitlist" }),
    ).toHaveAttribute("href", "/beta");
    expect(readAdmission).not.toHaveBeenCalled();
  });
});

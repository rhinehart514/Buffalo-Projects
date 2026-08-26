import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DevelopersScreen } from "../screen";

type ObserverEntry = Pick<
  IntersectionObserverEntry,
  "target" | "isIntersecting" | "intersectionRatio"
>;

class FakeIntersectionObserver implements IntersectionObserver {
  static latest: FakeIntersectionObserver | null = null;
  readonly root = null;
  readonly rootMargin: string;
  readonly thresholds = [0, 0.25, 0.5, 1];
  readonly observe = vi.fn((target: Element) => {
    this.observed.push(target);
  });
  readonly unobserve = vi.fn();
  readonly disconnect = vi.fn();
  readonly takeRecords = vi.fn((): IntersectionObserverEntry[] => []);
  readonly observed: Element[] = [];
  private readonly callback: IntersectionObserverCallback;

  constructor(
    callback: IntersectionObserverCallback,
    options?: IntersectionObserverInit,
  ) {
    this.callback = callback;
    this.rootMargin = options?.rootMargin ?? "";
    FakeIntersectionObserver.latest = this;
  }

  emit(entries: ObserverEntry[]): void {
    // SAFETY: test entries intentionally provide only the fields consumed by useActiveSection.
    this.callback(entries as IntersectionObserverEntry[], this);
  }
}

describe("DevelopersScreen", () => {
  beforeEach(() => {
    FakeIntersectionObserver.latest = null;
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the public developer contract with keyboard-reachable examples and safe links", () => {
    render(<DevelopersScreen />);

    expect(
      screen.getByRole("heading", { name: "Tools for existing accounts." }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Public reads. Builder-authorized writes.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Structured JSON for shared builder records." }),
    ).toBeInTheDocument();

    const examples = document.querySelectorAll("pre[tabindex='0']");
    expect(examples).toHaveLength(3);
    for (const example of examples) {
      expect(example).toHaveAttribute("tabindex", "0");
    }
    expect(screen.getAllByText("buffalo login").length).toBeGreaterThan(1);
    expect(screen.getByText("buffalo://schema/project")).toBeInTheDocument();

    const sourceLinks = screen.getAllByRole("link", {
      name: /Source on GitHub|github\.com\/rhinehart514/,
    });
    expect(sourceLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of sourceLinks) {
      expect(link).toHaveAttribute(
        "href",
        "https://github.com/rhinehart514/buffalo-projects-tools",
      );
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }

    expect(
      screen.getByRole("link", { name: "Explore Buffalo Projects" }),
    ).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Open Cohort" })).toHaveAttribute(
      "href",
      "/open-cohort",
    );
  });

  it("keeps the first rail item active until an observed section becomes more visible", () => {
    render(<DevelopersScreen />);

    const install = screen.getByRole("link", { name: "Install" });
    const auth = screen.getByRole("link", { name: "Authentication" });
    expect(install).toHaveAttribute("aria-current", "location");
    expect(auth).not.toHaveAttribute("aria-current");
    expect(FakeIntersectionObserver.latest?.rootMargin).toBe(
      "-20% 0px -65% 0px",
    );
    expect(FakeIntersectionObserver.latest?.observed).toHaveLength(8);

    const observer = FakeIntersectionObserver.latest;
    if (!observer) {
      throw new Error("IntersectionObserver was not created");
    }
    const authSection = document.getElementById("auth");
    const cliSection = document.getElementById("cli");
    if (!authSection || !cliSection) {
      throw new Error("Expected developer reference sections are missing");
    }

    act(() => {
      observer.emit([
        { target: authSection, isIntersecting: true, intersectionRatio: 0.35 },
        { target: cliSection, isIntersecting: true, intersectionRatio: 0.75 },
      ]);
    });

    expect(screen.getByRole("link", { name: "CLI reference" })).toHaveAttribute(
      "aria-current",
      "location",
    );
    expect(install).not.toHaveAttribute("aria-current");
    expect(auth).not.toHaveAttribute("aria-current");
  });

  it("ignores non-intersecting sections and disconnects the scroll spy on unmount", () => {
    const { unmount } = render(<DevelopersScreen />);
    const observer = FakeIntersectionObserver.latest;
    if (!observer) {
      throw new Error("IntersectionObserver was not created");
    }
    const resources = document.getElementById("resources");
    if (!resources) {
      throw new Error("Resources section is missing");
    }

    act(() => {
      observer.emit([
        { target: resources, isIntersecting: false, intersectionRatio: 1 },
      ]);
    });
    expect(screen.getByRole("link", { name: "Install" })).toHaveAttribute(
      "aria-current",
      "location",
    );

    unmount();
    expect(observer.disconnect).toHaveBeenCalledOnce();
  });
});

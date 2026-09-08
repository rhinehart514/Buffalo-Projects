import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useWorkspaceScroll } from "./useWorkspaceScroll";

function Page({ path }: { path: string }) {
  useWorkspaceScroll(path);
  return (
    <main id="main-content" tabIndex={-1}>
      <a href="#details">Details</a>
      <div id="details">{path}</div>
    </main>
  );
}

let availableHeight = 2000;
const scrollTo = vi.fn(function (this: HTMLElement, options: ScrollToOptions) {
  this.scrollTop = Math.min(options.top ?? 0, availableHeight);
});

beforeEach(() => {
  availableHeight = 2000;
  scrollTo.mockClear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    configurable: true,
    value: scrollTo,
  });
  Object.defineProperty(HTMLElement.prototype, "scrollHeight", {
    configurable: true,
    get: () => availableHeight + 600,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => 600,
  });
  window.history.replaceState(
    { __NA: true, tree: "test-router-state" },
    "",
    "/manage",
  );
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

describe("workspace content navigation", () => {
  it("preserves router history and focuses the destination for section links", async () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });
    render(<Page path="/manage" />);
    await waitFor(() => expect(scrollTo).toHaveBeenCalled());
    act(() => {
      document.querySelector<HTMLAnchorElement>('a[href="#details"]')!.click();
    });
    expect(window.location.hash).toBe("#details");
    expect(window.history.state).toEqual({
      __NA: true,
      tree: "test-router-state",
    });
    expect(document.activeElement?.id).toBe("details");
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
  });

  it("starts new pages at the top and restores the previous page on Back", async () => {
    const view = render(<Page path="/manage" />);
    await waitFor(() => expect(scrollTo).toHaveBeenCalled());
    const pane = document.getElementById("main-content")!;
    act(() => {
      pane.scrollTop = 480;
      pane.dispatchEvent(new Event("scroll"));
    });
    view.rerender(<Page path="/manage/spaces" />);
    await waitFor(() => expect(pane.scrollTop).toBe(0));
    expect(document.activeElement).toBe(pane);
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    view.rerender(<Page path="/manage" />);
    await waitFor(() => expect(pane.scrollTop).toBe(480));
  });

  it("waits for asynchronous page content before restoring a deep scroll position", async () => {
    const view = render(<Page path="/manage" />);
    await waitFor(() => expect(scrollTo).toHaveBeenCalled());
    const pane = document.getElementById("main-content")!;
    act(() => {
      pane.scrollTop = 900;
      pane.dispatchEvent(new Event("scroll"));
    });
    view.rerender(<Page path="/manage/spaces" />);
    await waitFor(() => expect(pane.scrollTop).toBe(0));
    availableHeight = 0;
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    view.rerender(<Page path="/manage" />);
    await waitFor(() =>
      expect(scrollTo).toHaveBeenLastCalledWith({
        top: 900,
        behavior: "instant",
      }),
    );
    availableHeight = 2000;
    act(() => {
      pane.append(document.createElement("section"));
    });
    await waitFor(() => expect(pane.scrollTop).toBe(900));
  });

  it("lets user scrolling cancel pending restoration", async () => {
    const view = render(<Page path="/manage" />);
    await waitFor(() => expect(scrollTo).toHaveBeenCalled());
    const pane = document.getElementById("main-content")!;
    act(() => {
      pane.scrollTop = 900;
      pane.dispatchEvent(new Event("scroll"));
    });
    view.rerender(<Page path="/manage/spaces" />);
    await waitFor(() => expect(pane.scrollTop).toBe(0));
    availableHeight = 0;
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    view.rerender(<Page path="/manage" />);
    await waitFor(() =>
      expect(scrollTo).toHaveBeenLastCalledWith({
        top: 900,
        behavior: "instant",
      }),
    );
    act(() => {
      pane.dispatchEvent(new WheelEvent("wheel"));
    });
    scrollTo.mockClear();
    availableHeight = 2000;
    act(() => {
      pane.append(document.createElement("section"));
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

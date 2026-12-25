import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { SignedInWarmup, useRememberedAuth } from "./SignedInWarmup";

import { useAuthStore } from "@/stores/authStore";
import { NextRouterFrame } from "@/test/NextRouterFrame";

const initialize = vi.fn(() => Promise.resolve());

beforeEach(() => {
  initialize.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

/** Opens a page signed in, past the idle wait, counting what is read ahead. */
function openSignedIn(pathname: string) {
  vi.useFakeTimers();
  // SAFETY: the warm-up reads only who is signed in.
  useAuthStore.setState({
    user: { uid: "ada" },
    initialized: true,
    initialize,
  } as never);
  const everything = vi.fn(async (_uid: string) => undefined);
  const page = vi.fn(async (_uid: string, _page: URL) => undefined);
  const warm = { everything, page };
  const screen = render(
    <NextRouterFrame pathname={pathname}>
      <SignedInWarmup warm={warm} />
      <a href="/projects">Projects</a>
      <a href="/projects?view=sources">Sources</a>
      <a href="/agents">Agents</a>
      <a href="/events">Events</a>
    </NextRouterFrame>,
  );
  act(() => {
    vi.advanceTimersByTime(3_000);
  });
  return {
    ...screen,
    everything,
    pages: () =>
      page.mock.calls.map(([, { pathname: at, search }]) => at + search),
  };
}

it("starts auth at once for someone this browser remembers as signed in", () => {
  // SAFETY: the hook reads only who is remembered and whether auth settled.
  useAuthStore.setState({
    user: { uid: "ada" },
    initialized: false,
    initialize,
  } as never);

  renderHook(() => useRememberedAuth());

  expect(initialize).toHaveBeenCalledTimes(1);
});

it("starts nothing for a signed-out visitor", () => {
  useAuthStore.setState({ user: null, initialized: false, initialize });

  renderHook(() => useRememberedAuth());

  expect(initialize).not.toHaveBeenCalled();
});

it("reads nothing of theirs on a public page until a link that needs it is pointed at, touched or focused", () => {
  const { getByText, everything, pages } = openSignedIn("/jobs");
  fireEvent.pointerOver(getByText("Events"));
  expect(pages()).toEqual([]);

  fireEvent.pointerOver(getByText("Projects"));
  fireEvent.touchStart(getByText("Agents"));
  fireEvent.focusIn(getByText("Sources"));
  expect(pages()).toEqual(["/projects", "/agents", "/projects?view=sources"]);
  expect(everything).not.toHaveBeenCalled();
});

it.each(["/projects", "/saved", "/agents", "/b/ada/one"])(
  "reads everything ahead on %s, among their own pages",
  (pathname) => {
    expect(openSignedIn(pathname).everything).toHaveBeenCalledTimes(1);
  },
);

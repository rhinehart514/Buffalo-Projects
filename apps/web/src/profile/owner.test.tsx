import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useProfileOwnership, type SubscribeToOwnerAuth } from "./owner";

function Viewer({
  handle,
  subscribe,
}: {
  handle: string;
  subscribe: SubscribeToOwnerAuth;
}) {
  return <span>{`${useProfileOwnership(handle, subscribe)}:${handle}`}</span>;
}

afterEach(() => vi.unstubAllGlobals());

describe("profile owner authority", () => {
  it("shares one authenticated read and listener across owner controls", async () => {
    const detach = vi.fn();
    const subscribe = vi.fn<SubscribeToOwnerAuth>(async (onUser) => {
      onUser({ getIdToken: async () => "viewer-token" });
      return detach;
    });
    const fetcher = vi.fn(async () =>
      Response.json({ builder: { handle: "alice" } }),
    );
    vi.stubGlobal("fetch", fetcher);
    const view = render(
      <>
        <Viewer handle="alice" subscribe={subscribe} />
        <Viewer handle="bob" subscribe={subscribe} />
      </>,
    );
    expect(await screen.findByText("owner:alice")).toBeVisible();
    expect(screen.getByText("visitor:bob")).toBeVisible();
    expect(subscribe).toHaveBeenCalledOnce();
    expect(fetcher).toHaveBeenCalledExactlyOnceWith("/api/builder", {
      headers: { Authorization: "Bearer viewer-token" },
    });
    view.unmount();
    expect(detach).toHaveBeenCalledOnce();
  });

  it("does not restore owner authority when an earlier request completes after sign-out", async () => {
    let onUser: Parameters<SubscribeToOwnerAuth>[0] = () => undefined;
    let resolveResponse: (response: Response) => void = () => undefined;
    const pending = new Promise<Response>((resolve) => {
      resolveResponse = resolve;
    });
    const subscribe: SubscribeToOwnerAuth = async (callback) => {
      onUser = callback;
      return () => undefined;
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(() => pending),
    );
    render(<Viewer handle="alice" subscribe={subscribe} />);
    act(() => onUser({ getIdToken: async () => "old-token" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    act(() => onUser(null));
    await act(async () => {
      resolveResponse(Response.json({ builder: { handle: "alice" } }));
      await pending;
    });
    expect(screen.getByText("visitor:alice")).toBeVisible();
  });

  it("says it is still checking until auth answers, then visitor when nobody is signed in", async () => {
    let onUser: Parameters<SubscribeToOwnerAuth>[0] = () => undefined;
    const subscribe: SubscribeToOwnerAuth = async (callback) => {
      onUser = callback;
      return () => undefined;
    };
    render(<Viewer handle="alice" subscribe={subscribe} />);
    expect(screen.getByText("checking:alice")).toBeVisible();
    act(() => onUser(null));
    expect(screen.getByText("visitor:alice")).toBeVisible();
  });

  it("stays checking while a signed-in reader's builder is read", async () => {
    let onUser: Parameters<SubscribeToOwnerAuth>[0] = () => undefined;
    const subscribe: SubscribeToOwnerAuth = async (callback) => {
      onUser = callback;
      return () => undefined;
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ builder: { handle: "bob" } })),
    );
    render(<Viewer handle="alice" subscribe={subscribe} />);
    act(() => onUser({ getIdToken: async () => "token" }));
    expect(screen.getByText("checking:alice")).toBeVisible();
    expect(await screen.findByText("visitor:alice")).toBeVisible();
  });

  it("detaches a subscription that attaches after the last owner control unmounts", async () => {
    let resolveDetach: (value: () => void) => void = () => undefined;
    const subscription = new Promise<() => void>((resolve) => {
      resolveDetach = resolve;
    });
    const subscribe: SubscribeToOwnerAuth = () => subscription;
    const detach = vi.fn();
    const view = render(<Viewer handle="alice" subscribe={subscribe} />);
    view.unmount();
    await act(async () => {
      resolveDetach(detach);
      await subscription;
    });
    expect(detach).toHaveBeenCalledOnce();
  });
});

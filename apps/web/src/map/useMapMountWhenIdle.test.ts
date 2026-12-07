// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useMapMountWhenIdle } from "./useMapMountWhenIdle";

describe("useMapMountWhenIdle", () => {
  afterEach(() => {
    // Unmount while the stubs exist; cleanup cancels the idle callback.
    cleanup();
    vi.unstubAllGlobals();
  });

  it("mounts right away where requestIdleCallback is missing", () => {
    vi.stubGlobal("requestIdleCallback", undefined);
    const { result } = renderHook(() => useMapMountWhenIdle());
    expect(result.current).toBe(true);
  });

  it("waits for idle time after load", () => {
    let idle: (() => void) | undefined;
    vi.stubGlobal("requestIdleCallback", (callback: () => void) => {
      idle = callback;
      return 1;
    });
    vi.stubGlobal("cancelIdleCallback", vi.fn());
    const { result } = renderHook(() => useMapMountWhenIdle());
    expect(result.current).toBe(false);
    act(() => idle?.());
    expect(result.current).toBe(true);
  });

  it("mounts on the first interaction", () => {
    vi.stubGlobal("requestIdleCallback", () => 1);
    vi.stubGlobal("cancelIdleCallback", vi.fn());
    const { result } = renderHook(() => useMapMountWhenIdle());
    expect(result.current).toBe(false);
    act(() => {
      window.dispatchEvent(new Event("pointerdown"));
    });
    expect(result.current).toBe(true);
  });
});

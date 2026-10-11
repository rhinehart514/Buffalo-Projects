import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { copyText, useQrCodeDataUrl } from "../shareLink";

const originalClipboard = Object.getOwnPropertyDescriptor(
  navigator,
  "clipboard",
);
const originalExecCommand = Object.getOwnPropertyDescriptor(
  document,
  "execCommand",
);

function setClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
}

function setExecCommand(execCommand: (command: string) => boolean) {
  Object.defineProperty(document, "execCommand", {
    configurable: true,
    value: execCommand,
  });
}

afterEach(() => {
  for (const [target, key, descriptor] of [
    [navigator, "clipboard", originalClipboard],
    [document, "execCommand", originalExecCommand],
  ] as const) {
    if (descriptor) {
      Object.defineProperty(target, key, descriptor);
    } else {
      Reflect.deleteProperty(target, key);
    }
  }
});

describe("copyText", () => {
  it("uses the Clipboard API when it is available", async () => {
    const writeText = vi.fn(async () => undefined);
    setClipboard(writeText);
    expect(await copyText("https://buffaloprojects.com/b/ada")).toBe(true);
    expect(writeText).toHaveBeenCalledWith("https://buffaloprojects.com/b/ada");
  });

  it("falls back to a temporary input when the Clipboard API is blocked", async () => {
    setClipboard(async () => {
      throw new Error("blocked");
    });
    const copied: string[] = [];
    setExecCommand((command) => {
      const input = document.querySelector("input");
      copied.push(`${command}:${input?.value ?? ""}`);
      return true;
    });
    expect(await copyText("link")).toBe(true);
    expect(copied).toEqual(["copy:link"]);
    expect(document.querySelector("input")).toBeNull();
  });

  it("reports failure and cleans up when both paths fail", async () => {
    setClipboard(async () => {
      throw new Error("blocked");
    });
    setExecCommand(() => {
      throw new Error("unsupported");
    });
    expect(await copyText("link")).toBe(false);
    expect(document.querySelector("input")).toBeNull();
  });
});

describe("useQrCodeDataUrl", () => {
  it("generates nothing until enabled", () => {
    const { result } = renderHook(() =>
      useQrCodeDataUrl("https://buffaloprojects.com/b/ada", false),
    );
    expect(result.current).toBeNull();
  });

  it("returns a PNG data URL for the current link only", async () => {
    const { result, rerender } = renderHook(
      ({ url }) => useQrCodeDataUrl(url, true),
      { initialProps: { url: "https://buffaloprojects.com/b/ada" } },
    );
    await waitFor(() =>
      expect(result.current).toMatch(/^data:image\/png;base64,/u),
    );
    const first = result.current;
    rerender({ url: "https://buffaloprojects.com/b/grace" });
    expect(result.current).toBeNull();
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current).not.toBe(first);
  });
});

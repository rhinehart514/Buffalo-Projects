// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";

import { shortcutAllowed } from "./keys";

function press(key: string, init: KeyboardEventInit = {}, on?: Element) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, ...init });
  (on ?? document.body).dispatchEvent(event);
  return event;
}

function allowed(key: string, init: KeyboardEventInit = {}, on?: Element) {
  let result = false;
  const listen = (event: KeyboardEvent) => {
    result = shortcutAllowed(event);
  };
  window.addEventListener("keydown", listen, { once: true });
  press(key, init, on);
  return result;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("shortcutAllowed", () => {
  it("lets a bare key through on the page by default", () => {
    expect(allowed("n")).toBe(true);
  });

  it("refuses a chord and a key typed in a field", () => {
    expect(allowed("n", { metaKey: true })).toBe(false);
    const field = document.createElement("input");
    document.body.append(field);
    expect(allowed("n", {}, field)).toBe(false);
  });

  it("refuses Enter on a focused button", () => {
    const button = document.createElement("button");
    document.body.append(button);
    expect(allowed("Enter", {}, button)).toBe(false);
  });
});

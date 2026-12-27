import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as auth from "../auth-providers";

import WholeLayout from "./layout";
import WholePage, { metadata } from "./new/[[...path]]/page";

import * as door from "@/whole/Door";

beforeEach(() => {
  vi.spyOn(auth, "AuthProviders").mockImplementation(({ children }) => (
    <>{children}</>
  ));
  vi.spyOn(door, "Door").mockImplementation(({ toAll }) => (
    <p>{`to all: ${toAll}`}</p>
  ));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("/new", () => {
  it("is a 404 until the gate opens, and is never listed", () => {
    vi.stubEnv("WHOLE_APP_OPEN", "");
    expect(() => WholePage()).toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it.each([
    ["builder-1", "to all: false"],
    ["1", "to all: true"],
  ])("open to %s", (gate, words) => {
    vi.stubEnv("WHOLE_APP_OPEN", gate);
    const { container } = render(<WholeLayout>{WholePage()}</WholeLayout>);
    expect(container.querySelector("#whole")).toHaveTextContent(words);
  });
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { SellDesk } from "./SellDesk";

import { devicePlan, forgetDevicePlan } from "@/plan/devicePlan";

const push = vi.fn();
const router: AppRouterInstance = {
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
  push,
  refresh: vi.fn(),
  replace: vi.fn(),
};

beforeEach(() => {
  push.mockReset();
  forgetDevicePlan();
  vi.stubGlobal("fetch", () =>
    Promise.resolve(
      Response.json({
        today: "2026-12-26",
        plan: {
          product: "home-food",
          by: null,
          ways: [],
          places: [],
          next: null,
        },
      }),
    ),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it("keeps the plan it opened on when they never touched the picker", async () => {
  render(
    <AppRouterContext.Provider value={router}>
      <SellDesk keeps />
    </AppRouterContext.Provider>,
  );
  fireEvent.change(await screen.findByLabelText("What you call it"), {
    target: { value: "Elm Street Sourdough" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in and keep it" }));
  await waitFor(() => expect(push).toHaveBeenCalled());
  expect(devicePlan()).toMatchObject({
    product: "home-food",
    name: "Elm Street Sourdough",
  });
});

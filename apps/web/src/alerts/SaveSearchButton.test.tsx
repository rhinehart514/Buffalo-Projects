import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { AlertsRequestError } from "./client";
import type { AlertsView } from "./contracts";
import { SaveSearchButtonContent } from "./SaveSearchButton";
import {
  PENDING_SAVE_KEY,
  type SaveSearchDependencies,
} from "./saveSearchState";
import { SaveSearchCardContent } from "./SaveSearchCard";

const view: AlertsView = {
  searches: [],
  preferences: { frequency: "daily", savedEventAlerts: false },
};

function dependencies(
  overrides: Partial<SaveSearchDependencies> = {},
): SaveSearchDependencies {
  return {
    viewer: { email: "a@example.com", emailVerified: true },
    signedOut: false,
    returnPath: () => "/jobs?q=maker",
    navigate: vi.fn(),
    request: vi.fn(async () => view),
    announce: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  window.sessionStorage.clear();
});

it("saves the search box's words for the jobs and events layers in view", async () => {
  const deps = dependencies();
  render(
    <SaveSearchButtonContent
      query=" maker events "
      layers={["event", "place"]}
      {...deps}
    />,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Get email alerts for this search" }),
  );
  expect(deps.request).toHaveBeenCalledWith({
    action: "save-search",
    query: "maker events",
    layers: ["event"],
  });
  expect(await screen.findByRole("status")).toHaveTextContent("Search saved");
  expect(screen.getByRole("button")).toBeDisabled();
  expect(deps.announce).toHaveBeenCalledWith({
    status: "saved",
    verified: true,
  });
});

it("sends signed-out visitors to sign in and finishes the save when they return", async () => {
  const signedOut = dependencies({ viewer: null });
  const first = render(
    <SaveSearchButtonContent
      query="welding jobs"
      layers={["job"]}
      {...signedOut}
    />,
  );
  await userEvent.click(screen.getByRole("button"));
  expect(signedOut.navigate).toHaveBeenCalledWith(
    "/signin?redirect=%2Fjobs%3Fq%3Dmaker",
  );
  expect(signedOut.request).not.toHaveBeenCalled();
  expect(window.sessionStorage.getItem(PENDING_SAVE_KEY)).toBe("welding jobs");
  first.unmount();

  // Back from sign-in: the bell and the results card both mount.
  const signedIn = dependencies();
  render(
    <>
      <SaveSearchButtonContent
        query="Welding  jobs"
        layers={["job"]}
        {...signedIn}
      />
      <SaveSearchCardContent
        query="welding jobs"
        layers={["job"]}
        {...signedIn}
      />
    </>,
  );
  await waitFor(() => expect(signedIn.request).toHaveBeenCalledTimes(1));
  expect(signedIn.request).toHaveBeenCalledWith({
    action: "save-search",
    query: "Welding  jobs",
    layers: ["job"],
  });
  expect(window.sessionStorage.getItem(PENDING_SAVE_KEY)).toBeNull();
  // Both controls show the one saved search.
  expect(
    await screen.findByRole("link", { name: "Manage alerts in Settings" }),
  ).toHaveAttribute("href", "/app/settings#alerts");
  expect(
    screen.getByRole("button", {
      name: "Search saved. Manage alerts in Settings.",
    }),
  ).toBeDisabled();
});

it("leaves another search's pending save alone", async () => {
  window.sessionStorage.setItem(PENDING_SAVE_KEY, "other search");
  const deps = dependencies();
  render(
    <SaveSearchButtonContent query="bakery jobs" layers={["job"]} {...deps} />,
  );
  await Promise.resolve();
  expect(deps.request).not.toHaveBeenCalled();
  expect(window.sessionStorage.getItem(PENDING_SAVE_KEY)).toBe("other search");
});

it("explains the saved-search limit, links to Settings, and allows a retry", async () => {
  const deps = dependencies({
    request: vi.fn(async () => {
      throw new AlertsRequestError(
        "You have 10 saved searches. Remove one to add another.",
        409,
      );
    }),
  });
  render(
    <SaveSearchCardContent query="nurse jobs" layers={["job"]} {...deps} />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "You have 10 saved searches. Remove one in Settings to add another.",
  );
  expect(
    screen.getByRole("link", { name: "Manage alerts in Settings" }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  // The card explains itself inline; only the bell raises a toast.
  expect(deps.announce).not.toHaveBeenCalled();
});

it("shows other failures without the Settings link", async () => {
  const deps = dependencies({
    request: vi.fn(async () => {
      throw new AlertsRequestError(
        "Could not save your alerts. Try again.",
        500,
      );
    }),
  });
  render(
    <SaveSearchCardContent query="chef jobs" layers={["job"]} {...deps} />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Could not save your alerts. Try again.",
  );
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("tells unverified people emails need a verified address and resends verification", async () => {
  const sendVerification = vi.fn(async () => undefined);
  const deps = dependencies({
    viewer: { email: "new@example.com", emailVerified: false },
  });
  render(
    <SaveSearchCardContent
      query="art events"
      layers={["event"]}
      sendVerification={sendVerification}
      {...deps}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(
    await screen.findByText(
      "Alert emails only go to a verified address. Verify new@example.com to receive them.",
    ),
  ).toBeVisible();
  await userEvent.click(
    screen.getByRole("button", { name: "Send verification email" }),
  );
  expect(sendVerification).toHaveBeenCalledTimes(1);
});

it("lets a signed-out visitor ask for email alerts with just an address", async () => {
  const requestEmail = vi.fn(async () => undefined);
  const deps = dependencies({ viewer: null, signedOut: true });
  render(
    <SaveSearchCardContent
      query=" nurse jobs "
      layers={["job", "place"]}
      requestEmail={requestEmail}
      {...deps}
    />,
  );
  await userEvent.type(
    screen.getByRole("textbox", { name: "Email address" }),
    "reader@example.com",
  );
  await userEvent.click(screen.getByRole("radio", { name: "Daily" }));
  await userEvent.click(screen.getByRole("button", { name: "Email me" }));
  expect(requestEmail).toHaveBeenCalledWith({
    email: "reader@example.com",
    query: "nurse jobs",
    layers: ["job"],
    frequency: "daily",
    website: "",
  });
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Check reader@example.com for a confirmation link. Alerts start only after you click it.",
  );
  expect(deps.request).not.toHaveBeenCalled();
  expect(deps.navigate).not.toHaveBeenCalled();
});

it("sends signed-out visitors to sign in when email-only alerts are off", async () => {
  const requestEmail = vi.fn(async () => {
    throw new AlertsRequestError(
      "Email-only alerts are not switched on yet. Sign in to save this search.",
      503,
    );
  });
  const deps = dependencies({ viewer: null, signedOut: true });
  render(
    <SaveSearchCardContent
      query="nurse jobs"
      layers={["job"]}
      requestEmail={requestEmail}
      {...deps}
    />,
  );
  await userEvent.type(
    screen.getByRole("textbox", { name: "Email address" }),
    "reader@example.com",
  );
  await userEvent.click(screen.getByRole("button", { name: "Email me" }));
  await userEvent.click(
    await screen.findByRole("button", { name: "Sign in to save this search" }),
  );
  expect(deps.navigate).toHaveBeenCalledWith(
    "/signin?redirect=%2Fjobs%3Fq%3Dmaker",
  );
});

it("opens the email form from the bell for signed-out visitors", async () => {
  const deps = dependencies({ viewer: null, signedOut: true });
  render(
    <SaveSearchButtonContent query="nurse jobs" layers={["job"]} {...deps} />,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Get email alerts for this search" }),
  );
  expect(
    await screen.findByRole("textbox", { name: "Email address" }),
  ).toBeVisible();
  expect(deps.navigate).not.toHaveBeenCalled();
});

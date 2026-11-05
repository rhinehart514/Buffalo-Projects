import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pathname: "/manage",
  user: { uid: "person-a", emailVerified: true },
}));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("@/lib/http/getIdToken", () => ({ getIdToken: async () => "test-token" }));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: <T,>(selector: (state: { user: typeof mocks.user }) => T) =>
    selector({ user: mocks.user }),
}));

import {
  ManagedResourcesProvider,
  useManagedResources,
} from "./ManagedResources";

function Consumer({ name }: { name: string }) {
  const { resources, status, refresh } = useManagedResources();
  return (
    <section aria-label={name}>
      <p>{status}</p>
      {resources.map((resource) => (
        <span key={resource.id}>{resource.name}</span>
      ))}
      <button onClick={refresh}>Retry {name}</button>
    </section>
  );
}
function Fixture() {
  return (
    <ManagedResourcesProvider>
      <Consumer name="sidebar" />
      <Consumer name="index" />
    </ManagedResourcesProvider>
  );
}
const payload = {
  resources: [
    {
      id: "org:a",
      name: "Organization A",
      type: "organization",
      href: "/manage/organizations/org%3Aa",
    },
  ],
};

describe("account-scoped shared resource access", () => {
  beforeEach(() => {
    mocks.pathname = "/manage";
    mocks.user = { uid: "person-a", emailVerified: true };
  });
  it("uses a single grant-filtered request for navigation and lists, with no Builder requirement", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(payload));
    vi.stubGlobal("fetch", fetchMock);
    render(<Fixture />);
    expect(await screen.findAllByText("Organization A")).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/manage/resources",
      expect.objectContaining({
        headers: { Authorization: "Bearer test-token" },
        cache: "no-store",
      }),
    );
  });
  it("hides the previous account's resources immediately while the next account loads", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json(payload))
      .mockImplementation(() => new Promise(() => undefined));
    vi.stubGlobal("fetch", fetchMock);
    const view = render(<Fixture />);
    await screen.findAllByText("Organization A");
    mocks.user = { uid: "person-b", emailVerified: true };
    view.rerender(<Fixture />);
    expect(screen.queryByText("Organization A")).not.toBeInTheDocument();
    expect(screen.getAllByText("loading")).toHaveLength(2);
  });
  it("ignores a late response from the previous route", async () => {
    let resolveOld: (response: Response) => void = () => undefined;
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveOld = resolve;
          }),
      )
      .mockResolvedValueOnce(Response.json({ resources: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const view = render(<Fixture />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    mocks.pathname = "/manage/spaces";
    view.rerender(<Fixture />);
    await screen.findAllByText("ready");
    await act(async () => resolveOld(Response.json(payload)));
    expect(screen.queryByText("Organization A")).not.toBeInTheDocument();
  });
  it("clears stale grants on failure and supports retry", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json(payload))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(Response.json({ resources: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const view = render(<Fixture />);
    await screen.findAllByText("Organization A");
    mocks.pathname = "/manage/organizations";
    view.rerender(<Fixture />);
    await screen.findAllByText("error");
    expect(screen.queryByText("Organization A")).not.toBeInTheDocument();
    await act(async () =>
      screen.getByRole("button", { name: "Retry sidebar" }).click(),
    );
    expect(await screen.findAllByText("ready")).toHaveLength(2);
  });
});

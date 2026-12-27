import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { projectPage } from "./public/record/__tests__/fixtures";

import type { Exchange } from "@/exchanges/contracts";
import type { ProjectPage } from "@/projectRecord/publicRead";
import {
  mockAuth,
  mockOnAuthStateChanged,
  mockUser,
} from "@/test/setup/firebase-mocks";

/*
 * Ana has the page open; Bo signs in, in this tab or another. From that
 * moment nothing of Ana's shows and nothing of hers goes out as Bo, on any
 * screen, whatever it kept or was waiting for. The load that follows is a
 * real browser's, so these check the page is left blank and silent for it.
 */

type OwnProject = { ok: true; value: ProjectPage | null };
/** What each server action was asked with, and Ana's project when it comes. */
const asked: string[] = [];
let ownProject: () => Promise<OwnProject> = async () => ({
  ok: true,
  value: null,
});

/** Server actions call Firestore and Firebase Auth, which jsdom can't reach. */
async function answerServerActions() {
  const actions = await import("./public/record/ownerActions");
  const sources = await import("./sources/actions");
  const nothing = async (token: string) => {
    asked.push(token);
    return { ok: true as const, value: null };
  };
  vi.spyOn(actions, "readYourProjects").mockImplementation(nothing);
  vi.spyOn(actions, "readOwnPage").mockImplementation(nothing);
  vi.spyOn(sources, "readYourSources").mockImplementation(async (token) => {
    asked.push(token);
    return { ok: false, error: "Not here" };
  });
  vi.spyOn(actions, "readOwnProject").mockImplementation(async (token) => {
    asked.push(token);
    return ownProject();
  });
}

type Person = typeof mockUser;
const person = (uid: string): Person => ({
  ...mockUser,
  uid,
  email: `${uid}@example.test`,
  getIdToken: vi.fn(async () => `${uid}-token`),
});

let listeners: ((user: Person | null) => void)[] = [];
/** Firebase's own account of who is signed in, told to everyone listening. */
async function firebaseSays(user: Person | null) {
  mockAuth.currentUser = user;
  await act(async () => {
    listeners.forEach((hear) => hear(user));
  });
}

let sent: { what: string; as: string | null }[] = [];
let answers: Record<string, () => Response | Promise<Response>> = {};
const sentAs = (uid: string) =>
  [...sent.map(({ as }) => as), ...asked].filter((as) =>
    as?.includes(`${uid}-token`),
  );

function expectBlankAndSilent() {
  expect(document.documentElement).not.toBeVisible();
  expect(sentAs("bo")).toEqual([]);
}

beforeEach(async () => {
  // A new page: its modules remember nobody.
  vi.resetModules();
  listeners = [];
  sent = [];
  asked.length = 0;
  answers = {};
  window.localStorage.clear();
  window.sessionStorage.clear();
  mockOnAuthStateChanged.mockImplementation((_auth, hear) => {
    listeners.push(hear);
    void Promise.resolve().then(() => hear(mockAuth.currentUser));
    return vi.fn();
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const what = `${init?.method ?? "GET"} ${String(input)}`;
      sent.push({ what, as: new Headers(init?.headers).get("authorization") });
      return (await answers[what]?.()) ?? Response.json({});
    }),
  );
  await answerServerActions();
  mockAuth.currentUser = person("ana");
  const { useAuthStore } = await import("@/stores/authStore");
  await useAuthStore.getState().initialize();
});
afterEach(() => {
  mockAuth.currentUser = mockUser;
  document.documentElement.style.removeProperty("display");
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("shows no key the last person just made", async () => {
  const user = userEvent.setup();
  const { AgentsBody } = await import("./agents/AgentsScreen");
  const api = {
    read: async () => ({
      agents: [],
      recent: [],
      projects: [],
      weeksEndAt: new Date().toISOString(),
    }),
    mint: async () => "bpk_ana.secret",
    change: async () => undefined,
    revoke: async () => undefined,
    help: async () => ({}),
    readCalls: async () => ({
      calls: [],
      hours: null,
      hoursCapped: false,
      hourAt: new Date().toISOString(),
      at: new Date().toISOString(),
    }),
  };
  render(
    <AgentsBody api={api} uid="ana" ready onSignedOut={() => undefined} />,
  );
  await screen.findByRole("region", { name: "Connect an agent" });
  await user.click(screen.getByRole("button", { name: "Make a key" }));
  await user.type(screen.getByRole("textbox", { name: "Name" }), "Laptop");
  await user.click(screen.getByRole("button", { name: "Make key" }));
  expect(await screen.findByText("bpk_ana.secret")).toBeVisible();

  await firebaseSays(person("bo"));
  expect(screen.queryByText("bpk_ana.secret")).not.toBeVisible();
  expectBlankAndSilent();
});

it("opens no project that was still loading for the last person", async () => {
  let arrive: (page: OwnProject) => void = () => undefined;
  ownProject = () => new Promise((resolve) => (arrive = resolve));
  answers["GET /api/builder"] = () =>
    Response.json({ builder: { handle: "ada" } });
  const { OwnerSwitch } = await import("./public/record/OwnerSwitch");
  const { NextRouterFrame } = await import("@/test/NextRouterFrame");
  render(
    <NextRouterFrame pathname="/b/ada/truckmap">
      <OwnerSwitch pending={<p>Opening</p>}>
        <p>Not found</p>
      </OwnerSwitch>
    </NextRouterFrame>,
  );
  await vi.waitFor(() => expect(asked).toEqual(["ana-token"]));

  await firebaseSays(person("bo"));
  await act(async () => arrive({ ok: true, value: projectPage(true) }));
  const late = screen.queryByRole("heading", { level: 1, hidden: true });
  if (late) {
    expect(late).not.toBeVisible();
  }
  expectBlankAndSilent();
});

it("shows nothing the last person has going with an employer", async () => {
  const applied: Exchange = {
    id: "e1",
    kind: "application",
    subject: "Registered Nurse",
    with: { kind: "organization", name: "Kaleida Health" },
    about: { jobId: "nurse-1" },
    moves: [
      {
        by: "you",
        did: "sent",
        via: "owner",
        at: "2026-12-01T12:00:00.000Z",
      },
    ],
    seenAt: null,
    createdAt: "2026-12-01T12:00:00.000Z",
    updatedAt: "2026-12-01T12:00:00.000Z",
  };
  answers["GET /api/builder/exchanges"] = () =>
    Response.json({ exchanges: [applied] });
  const { AskAboutJob } = await import("@/exchanges/ui/AskAboutJob");
  render(
    <AskAboutJob
      jobId="nurse-1"
      title="Registered Nurse"
      employer="Kaleida Health"
    />,
  );
  expect(await screen.findByText("You applied Dec 1.")).toBeVisible();

  await firebaseSays(person("bo"));
  expect(screen.queryByText("You applied Dec 1.")).not.toBeVisible();
  expectBlankAndSilent();
});

it("reads nothing more for the last person, and nothing of theirs as the next", async () => {
  const { warmOwnerReads } = await import("./warmOwnerReads");
  await firebaseSays(person("bo"));
  await act(async () => warmOwnerReads("ana"));
  expectBlankAndSilent();
});

it("sends a delete that was waiting as the person who chose it, never the next", async () => {
  const { deleteWithUndo } = await import("./projects/leaving");
  const { SayToaster } = await import("@/components/patterns/Say/SayToaster");
  render(<SayToaster />);
  await act(async () => deleteWithUndo({ id: "kiln", name: "Kiln" }));
  expect(await screen.findByText("Kiln deleted")).toBeVisible();

  await firebaseSays(person("bo"));
  expect(screen.queryByText("Kiln deleted")).not.toBeVisible();
  // The load that follows leaves the page, which is when the delete goes.
  await act(async () => {
    window.dispatchEvent(new Event("pagehide"));
  });
  expect(sent.filter(({ what }) => what.startsWith("DELETE"))).toEqual([
    { what: "DELETE /api/projects/kiln", as: "Bearer ana-token" },
  ]);
  expectBlankAndSilent();
});

/** What a screen kept outside itself, the way a module cache does. */
let keptByModule: string | null = null;

/** Nobody planned for this one: it keeps things everywhere and saves late. */
function ScreenNobodyThoughtOf({
  save,
}: {
  save: (note: string) => Promise<Response | null>;
}) {
  const [note, setNote] = useState("");
  return (
    <label>
      Note
      <input
        value={note}
        onChange={(event) => {
          const typed = event.target.value;
          setNote(typed);
          keptByModule = typed;
          setTimeout(() => void save(typed), 2000);
        }}
      />
      <output>{keptByModule}</output>
    </label>
  );
}

it.each([
  ["straight after", false],
  ["after the last person signed out", true],
])(
  "covers a new screen without being told about it: the next person %s",
  async (_when, signsOutFirst) => {
    const { authenticatedFetch } = await import("@/services/http/clientFetch");
    vi.useFakeTimers();
    render(
      <ScreenNobodyThoughtOf
        save={(note) =>
          authenticatedFetch("/api/notes", { method: "PUT", body: note })
        }
      />,
    );
    fireEvent.change(screen.getByLabelText("Note"), {
      target: { value: "Ana's idea" },
    });
    expect(screen.getByRole("status")).toBeVisible();

    if (signsOutFirst) {
      await firebaseSays(null);
    }
    await firebaseSays(person("bo"));
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(screen.getByRole("status", { hidden: true })).not.toBeVisible();
    expect(sent.filter(({ what }) => what.includes("/api/notes"))).toEqual([]);
    expectBlankAndSilent();
  },
);

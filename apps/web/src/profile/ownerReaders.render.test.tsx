import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { act, cleanup, render, renderHook } from "@testing-library/react";
import { Profiler, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AgentsBody } from "./agents/AgentsScreen";
import {
  type AgentsApi,
  agentHelpKey,
  agentsViewKey,
} from "./agents/agentsApi";
import {
  handoffsKey,
  LOOKED,
  projectKey,
  PROJECTS,
  readingsKey,
  SOURCES,
  useReadings,
  useYourProjects,
  useYourSources,
} from "./ownerData";
import { useAdded, useAddedAcross } from "./projects/addedClient";
import type { Around } from "./projects/around";
import { useProjectReadings } from "./projects/measures/MeasuresOpen";
import { PeopleBoard } from "./projects/measures/People";
import { RowHandOff } from "./projects/measures/RowMenu";
import { useHandoffs } from "./projects/ProjectHandoffs";
import { useOrders } from "./projects/ordersClient";
import { usePhotos } from "./projects/photosClient";
import { ProjectsHome } from "./projects/ProjectsHome";
import { useScout } from "./projects/scoutClient";
import * as ownerClient from "./public/record/ownerClient";
import { OwnerSwitch } from "./public/record/OwnerSwitch";
import { useSharing } from "./public/record/Share";

import { useNextSteps } from "@/next-steps/useNextSteps";
import { SavedScreen } from "@/saved/SavedScreen";
import * as client from "@/services/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";
import {
  forgetOwnerReads,
  peekOwnerRead,
  readOwner,
  writeOwner,
} from "@/stores/ownerReads";
import { NextRouterFrame, recordingRouter } from "@/test/NextRouterFrame";
import { type WeekApi, weekKey } from "@/week/weekApi";

/*
 * Every place that shows something from the signed-in cache, mounted for
 * real while the network never answers, so the only thing that can change
 * what it draws is the write under test. The last test finds readers this
 * list is missing.
 */

const waiting = new Set<(error: Error) => void>();
let down = false;
/** Never answers, until the connection drops. */
const never = () =>
  new Promise<never>((_, reject) => {
    if (down) {
      reject(new Error("Offline"));
    } else {
      waiting.add(reject);
    }
  });
/** Everything asked so far fails, and everything after. */
function drop() {
  down = true;
  waiting.forEach((reject) => reject(new Error("Offline")));
  waiting.clear();
}

const agents: AgentsApi = {
  read: never,
  mint: never,
  change: never,
  revoke: never,
  readCalls: never,
  help: never,
};
const week: WeekApi = {
  read: never,
  wants: never,
  look: never,
  change: never,
};
const signedInAs = (uid: string | null) =>
  useAuthStore.setState({
    user: uid
      ? {
          uid,
          email: null,
          displayName: null,
          photoURL: null,
          emailVerified: true,
        }
      : null,
    initialized: true,
    loading: false,
  });

const IDS = ["p1"];
const AROUND: Around = {
  night: {
    date: "2026-12-29",
    day: "Tuesday, December 29",
    phase: "ahead",
    hours: "",
    place: "",
    href: "/events",
  },
  deadlines: [],
  openPrograms: 0,
  mentors: [],
  jobs: null,
};
const HANDOFFS = { handoffs: [], canHandTo: [], closers: [], people: {} };
const VIEW = {
  agents: [],
  projects: [{ id: "p1", name: "Kiln" }],
  calls: null,
};

interface Reader {
  readonly file: string;
  readonly name: string;
  readonly keys: readonly string[];
  readonly value: unknown;
  /** Held before it mounts: what it needs to get as far as reading. */
  readonly first?: readonly [string, unknown];
  readonly draw: (uid: string | null) => ReactElement | null;
}

/** A hook, drawn as a component. */
function Uses({ hook }: { hook: () => void }) {
  hook();
  return null;
}
const uses = (hook: (uid: string | null) => void) =>
  function drawn(uid: string | null) {
    return <Uses hook={() => hook(uid)} />;
  };

const READERS: readonly Reader[] = [
  {
    file: "profile/ownerData.ts",
    name: "useYourProjects",
    keys: [PROJECTS],
    value: null,
    draw: uses((uid) => useYourProjects(uid)),
  },
  {
    file: "profile/ownerData.ts",
    name: "useYourSources",
    keys: [SOURCES],
    value: { sources: [] },
    draw: uses((uid) => useYourSources(uid)),
  },
  {
    file: "profile/ownerData.ts",
    name: "useReadings",
    // The plain ones first: they stand in until the marked ones land.
    keys: [readingsKey("p1"), readingsKey("p1", "2026-12-14")],
    value: null,
    draw: uses((uid) => useReadings(uid, IDS, "2026-12-14")),
  },
  {
    file: "profile/projects/ProjectsHome.tsx",
    name: "when you last looked",
    keys: [LOOKED],
    value: "2026-12-14",
    draw: () => (
      <ProjectsHome
        start=""
        keep=""
        add=""
        today="2026-12-24"
        around={AROUND}
      />
    ),
  },
  {
    file: "profile/projects/ProjectHandoffs.tsx",
    name: "useHandoffs",
    keys: [handoffsKey("p1", "all")],
    value: HANDOFFS,
    draw: uses((uid) => useHandoffs(uid, "p1")),
  },
  {
    file: "profile/projects/addedClient.ts",
    name: "useAddedAcross",
    keys: ["added:p1"],
    value: [],
    draw: uses((uid) => useAddedAcross(uid, IDS)),
  },
  {
    file: "profile/projects/addedClient.ts",
    name: "useAdded",
    keys: ["added:p1"],
    value: [],
    draw: uses(() => useAdded("p1")),
  },
  {
    file: "profile/projects/measures/MeasuresOpen.tsx",
    name: "useProjectReadings",
    keys: [readingsKey("p1")],
    value: null,
    draw: uses(() => useProjectReadings("p1")),
  },
  {
    file: "profile/projects/measures/People.tsx",
    name: "PeopleBoard",
    keys: [handoffsKey("p1", "open")],
    value: HANDOFFS,
    draw: (uid) =>
      uid ? (
        <PeopleBoard uid={uid} projectIds={IDS} within={null} phone={false} />
      ) : null,
  },
  {
    file: "profile/projects/measures/RowMenu.tsx",
    name: "RowHandOff",
    keys: [handoffsKey("p1", "open")],
    value: HANDOFFS,
    draw: () => (
      <RowHandOff projectId="p1" onClose={vi.fn()} onMade={vi.fn()} />
    ),
  },
  {
    file: "profile/projects/ordersClient.ts",
    name: "useOrders",
    keys: ["orders:p1"],
    value: null,
    draw: uses(() => useOrders("p1")),
  },
  {
    file: "profile/projects/photosClient.ts",
    name: "usePhotos",
    keys: ["photos:p1"],
    value: { photos: [], people: {} },
    draw: uses(() => usePhotos("p1")),
  },
  {
    file: "profile/projects/scoutClient.ts",
    name: "useScout",
    keys: ["scout:p1"],
    value: null,
    draw: uses(() => useScout("p1")),
  },
  {
    file: "profile/public/record/Share.tsx",
    name: "useSharing",
    keys: ["sharing"],
    value: [],
    draw: uses(() => useSharing()),
  },
  {
    file: "profile/public/record/OwnerSwitch.tsx",
    name: "OwnerSwitch",
    keys: [projectKey("ada", "p1")],
    value: null,
    draw: () => (
      <OwnerSwitch handle="ada" projectId="p1" subscribeToAuth={() => () => {}}>
        <p>visitor</p>
      </OwnerSwitch>
    ),
  },
  {
    file: "profile/agents/AgentsScreen.tsx",
    name: "your agents",
    keys: [agentsViewKey(agents)],
    value: VIEW,
    draw: (uid) => (
      <AgentsBody api={agents} uid={uid} ready onSignedOut={() => undefined} />
    ),
  },
  {
    file: "profile/agents/AgentsScreen.tsx",
    name: "their help",
    keys: [agentHelpKey(agents, IDS)],
    value: {},
    first: [agentsViewKey(agents), VIEW],
    draw: (uid) => (
      <AgentsBody api={agents} uid={uid} ready onSignedOut={() => undefined} />
    ),
  },
  {
    file: "saved/SavedScreen.tsx",
    name: "your week",
    keys: [weekKey(week)],
    value: { searches: [], applications: [], since: null },
    draw: () => <SavedScreen api={week} now={0} />,
  },
  {
    file: "next-steps/useNextSteps.ts",
    name: "useNextSteps",
    keys: ["next-steps"],
    value: { saved: [], items: [] },
    draw: uses(() => useNextSteps()),
  },
];

/** Mounts a reader for ana and counts its draws from then on. */
async function mounted(reader: Reader) {
  signedInAs("ana");
  if (reader.first) {
    writeOwner("ana", ...reader.first);
  }
  const drawn = vi.fn();
  const router = recordingRouter();
  const tree = (uid: string | null) => (
    <NextRouterFrame pathname="/projects" router={router}>
      <Profiler id="reader" onRender={drawn}>
        {reader.draw(uid)}
      </Profiler>
    </NextRouterFrame>
  );
  const view = render(tree("ana"));
  await act(async () => undefined);
  drawn.mockClear();
  return { drawn, become: (uid: string | null) => view.rerender(tree(uid)) };
}

beforeEach(() => {
  down = false;
  waiting.clear();
  vi.spyOn(ownerClient, "ownerToken").mockImplementation(never);
  vi.spyOn(client, "clientRequest").mockImplementation(never);
  vi.spyOn(client, "authorizedRequest").mockImplementation(never);
});
afterEach(() => {
  cleanup();
  act(() => {
    forgetOwnerReads();
    signedInAs(null);
  });
  window.sessionStorage.clear();
  window.localStorage.clear();
});

describe.each(READERS)("$file: $name", (reader) => {
  it("draws every write to what it shows, and none to anything else", async () => {
    const { drawn } = await mounted(reader);
    act(() => writeOwner("ana", "nobody shows this", 1));
    expect(drawn).not.toHaveBeenCalled();
    for (const key of reader.keys) {
      drawn.mockClear();
      act(() => writeOwner("ana", key, reader.value));
      expect(drawn, key).toHaveBeenCalled();
    }
  });

  it("draws a failed read, and keeps what it had", async () => {
    const { drawn } = await mounted(reader);
    act(() =>
      reader.keys.forEach((key) => writeOwner("ana", key, reader.value)),
    );
    // The connection drops: what was on its way fails, and so does the next.
    await act(async () => drop());
    for (const key of reader.keys) {
      const offline = () => Promise.reject(new Error("Offline"));
      const read = await act(() =>
        readOwner("ana", key, offline, { force: true }),
      );
      expect(read, key).toMatchObject({
        value: reader.value,
        error: "Offline",
      });
    }
    expect(drawn).toHaveBeenCalled();
  });

  it("lets go when someone else's read empties the cache, and on signing out", async () => {
    const { drawn, become } = await mounted(reader);
    act(() => {
      for (const key of reader.keys) {
        writeOwner("ana", key, reader.value);
      }
    });
    drawn.mockClear();
    act(() => {
      signedInAs("bo");
      become("bo");
      writeOwner("bo", "nobody shows this", 1);
      if (reader.first) {
        writeOwner("bo", ...reader.first);
      }
    });
    expect(drawn).toHaveBeenCalled();
    for (const key of reader.keys) {
      expect(peekOwnerRead("ana", key).at).toBe(0);
      drawn.mockClear();
      act(() => writeOwner("bo", key, reader.value));
      expect(drawn, key).toHaveBeenCalled();
    }
    drawn.mockClear();
    act(() => {
      signedInAs(null);
      become(null);
    });
    expect(drawn).toHaveBeenCalled();
  });
});

it("puts a change back when it didn't save", async () => {
  signedInAs("ana");
  const asks = [
    { uid: "bo", name: "Bo", photo: null, askedAt: "2026-12-20T00:00:00Z" },
  ];
  const before = { projectId: "p1", name: "Kiln", link: null, asks, notes: [] };
  const { result } = renderHook(() => useSharing());
  act(() => writeOwner("ana", "sharing", [before]));
  act(() => result.current.change("p1", { asks: [] }));
  expect(result.current.all?.[0]?.asks).toEqual([]);
  act(() => result.current.change("p1", { asks }));
  expect(result.current.all).toEqual([before]);
});

it("covers every place that reads the cache", () => {
  const src = path.resolve(import.meta.dirname, "..");
  const found = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/u.test(file) && !file.includes(".test."))
    .filter((file) => file !== path.join("stores", "ownerReads.ts"))
    .flatMap((file) => {
      const text = readFileSync(path.join(src, file), "utf8");
      const reads = text.match(/\buse(?:OwnerRead|HeldReads?)\b(?:<|\()/gu);
      return (reads ?? []).map(() => file.split(path.sep).join("/"));
    });
  // Missing one? Add it to READERS with the keys it shows.
  expect(READERS.map((reader) => reader.file).toSorted()).toEqual(
    found.toSorted(),
  );
});

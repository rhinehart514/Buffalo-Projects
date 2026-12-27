import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { keepPlanAsProject } from "./keepPlan";

import type { User } from "@/domain/authUser";
import { changeDevicePlan, devicePlan } from "@/plan/devicePlan";
import { useAuthStore } from "@/stores/authStore";

const signedIn = useAuthStore.getState();
const request = vi.fn<(path: string, init?: RequestInit) => Response>();
const made = () => Response.json({ project: { id: "p1" } });
const down = () => Response.json({ error: "down" }, { status: 500 });

const answer = (key: string) => ({
  key,
  title: "Tax",
  organization: "State",
  askedOn: "2026-12-01",
  said: null,
  answeredOn: null,
  note: "Sent by post",
});

beforeEach(() => {
  request.mockReset();
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) =>
    Promise.resolve(request(path, init)),
  );
  useAuthStore.setState({
    // SAFETY: only the uid and token are read.
    user: { uid: "u1", getIdToken: () => Promise.resolve("t") } as User,
    initialized: true,
  });
  changeDevicePlan({
    product: "sauce",
    by: "2027-05-01",
    name: "",
    answers: [answer("step:tax"), answer("step:review")],
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  useAuthStore.setState(signedIn);
});

const calls = () =>
  request.mock.calls.map(([path, init]) => [
    init?.method,
    path,
    // SAFETY: every call here sends a JSON string.
    JSON.parse(init?.body as string),
  ]);

it("starts a private project with what they make, when, and what came back", async () => {
  request.mockImplementation(made);
  await expect(keepPlanAsProject("East Side Heat")).resolves.toBe("p1");
  const sent = calls();
  expect(sent.map(([method, path]) => `${method} ${path}`)).toEqual([
    "POST /api/projects",
    "PUT /api/projects/p1/scout",
    "POST /api/projects/p1/scout",
    "POST /api/projects/p1/scout",
  ]);
  expect(sent[1]?.[2]).toMatchObject({ product: "sauce", by: "2027-05-01" });
  expect(sent[2]?.[2]).toMatchObject({ key: "step:tax", note: "Sent by post" });
  expect(devicePlan().product).toBeNull();
});

it("leaves on the device whatever the project didn’t take", async () => {
  request.mockImplementation((_path, init) =>
    String(init?.body).includes("step:review") ? down() : made(),
  );
  await keepPlanAsProject("East Side Heat");
  expect(devicePlan().answers.map(({ key }) => key)).toEqual(["step:review"]);
});

it("keeps everything on the device when no project could be made", async () => {
  request.mockImplementation(down);
  await expect(keepPlanAsProject("East Side Heat")).rejects.toThrow("down");
  expect(devicePlan().answers).toHaveLength(2);
});

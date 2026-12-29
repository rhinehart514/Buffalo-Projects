"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { say } from "@/components/patterns/Say/say";
import { useYourProjects } from "@/profile/ownerData";
import type { YourProject } from "@/profile/public/record/ownerActions";
import {
  ADDED_PROJECTS_MAX,
  type AddedAcrossRead,
  type AddedItem,
  type AddedRead,
} from "@/projectRecord/added";
import { clientRequest } from "@/services/http/clientRequest";
import { LEFT_IN_BROWSER } from "@/services/http/pagePerson";
import { useAuthStore } from "@/stores/authStore";
import {
  changeOwner,
  readOwner,
  useOwnerRead,
  useHeldReads,
} from "@/stores/ownerReads";

/*
 * Adding a job, an event or a funding program to one of your projects, from
 * wherever it is shown. Everyone on the project sees what is added, so every
 * place that adds says who that is first (docs/product.md).
 */

const url = (projectId: string) =>
  `/api/projects/${encodeURIComponent(projectId)}/added`;
const addedKey = (projectId: string) => `added:${projectId}`;

const fetchAdded = (projectId: string) =>
  clientRequest<AddedRead>(url(projectId), { cache: "no-store" }).then(
    (read) => read.added,
  );

/** Many projects' added things, in one request for every ADDED_PROJECTS_MAX. */
async function fetchAddedAcross(
  projectIds: readonly string[],
): Promise<AddedAcrossRead["added"]> {
  const { added } = await clientRequest<AddedAcrossRead>(
    "/api/projects/added",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ projectIds }),
      cache: "no-store",
    },
  );
  return added;
}

/**
 * Reads these projects into the entry each one's own page reads, asking only
 * for those not held fresh or already on their way.
 */
function readAcross(uid: string, projectIds: readonly string[]): void {
  const due: string[] = [];
  // Asked once the loop below has filled `due`.
  const pages = Promise.resolve().then(() =>
    Array.from({ length: Math.ceil(due.length / ADDED_PROJECTS_MAX) }, (_, n) =>
      fetchAddedAcross(
        due.slice(n * ADDED_PROJECTS_MAX, (n + 1) * ADDED_PROJECTS_MAX),
      ),
    ),
  );
  for (const id of projectIds) {
    void readOwner(uid, addedKey(id), async () => {
      const page = Math.floor((due.push(id) - 1) / ADDED_PROJECTS_MAX);
      const items = (await (await pages)[page])?.[id];
      if (!items) {
        throw new Error("It didn’t load.");
      }
      return items;
    });
  }
}

const send = (method: "PUT" | "DELETE", projectId: string, path: string) =>
  clientRequest<{ ok: true }>(
    url(projectId),
    {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path }),
    },
    "That didn’t save. Try again.",
  );

export const addPath = (projectId: string, path: string) =>
  send("PUT", projectId, path);

/** Who sees what is added to a project: "Only you see it", "Your team of 3 sees it". */
export function whoSees(project: YourProject): string {
  return project.people.length > 1
    ? `Your team of ${project.people.length} sees it`
    : "Only you see it";
}

const LAST = LEFT_IN_BROWSER.addTo;

function lastChosen(): string | null {
  try {
    return window.localStorage.getItem(LAST);
  } catch {
    return null;
  }
}

/** The project the next add goes to, remembered in this browser. */
export function rememberTarget(projectId: string): void {
  try {
    window.localStorage.setItem(LAST, projectId);
  } catch {
    // Blocked storage: the first project is offered instead.
  }
}

/** The projects you can add to and the one offered: the last you chose, else your first. */
export function useAddTarget() {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const yours = useYourProjects(uid).value;
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => setChosen(lastChosen()), []);
  const projects = useMemo(
    () =>
      (uid ? (yours?.projects ?? []) : []).filter(
        (each) => each.role !== "viewer" && each.project.status === "active",
      ),
    [uid, yours],
  );
  const target =
    projects.find((each) => each.project.id === chosen) ?? projects[0] ?? null;
  const choose = useCallback((projectId: string) => {
    rememberTarget(projectId);
    setChosen(projectId);
  }, []);
  return { projects, target, choose };
}

/**
 * What is on each of these projects, by project: null until every one has
 * answered. One that didn't load is left out rather than holding the rest.
 */
export function useAddedAcross(
  uid: string | null,
  projectIds: readonly string[] | null,
): Readonly<Record<string, readonly AddedItem[]>> | null {
  // Held back until every one has answered, so each landing alone draws nothing.
  const reads = useHeldReads<readonly AddedItem[]>(uid, (held) => {
    const all = (projectIds ?? []).map((id) => held(addedKey(id)));
    return all.every((read) => read.at || read.error) ? all : [];
  });
  useEffect(() => {
    if (uid && projectIds) {
      readAcross(uid, projectIds);
    }
  }, [uid, projectIds]);
  if (!uid || !projectIds || reads.length < projectIds.length) {
    return null;
  }
  return Object.fromEntries(
    projectIds.map((id, index) => [id, reads[index]?.value ?? []]),
  );
}

/** What is on one project, and the moves that change it: each at once, with an Undo. */
export function useAdded(projectId: string | null) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const read = useOwnerRead(
    uid,
    uid && projectId ? addedKey(projectId) : null,
    () => fetchAdded(projectId ?? ""),
  );
  const items = read.value ?? null;

  const again = useCallback(
    (id: string) =>
      uid
        ? readOwner(uid, addedKey(id), () => fetchAdded(id), { force: true })
        : Promise.resolve(),
    [uid],
  );

  const change = useCallback(
    async (path: string, on: boolean, name: string): Promise<boolean> => {
      if (!uid || !projectId) {
        return false;
      }
      const failed = () =>
        say({
          look: "toast",
          tone: "failed",
          text: "That didn’t save. Try again.",
          irreversible: true,
        });
      const move = async (add: boolean) => {
        await send(add ? "PUT" : "DELETE", projectId, path);
        if (!add) {
          changeOwner<readonly AddedItem[]>(uid, addedKey(projectId), (held) =>
            (held ?? []).filter((each) => each.path !== path),
          );
        }
        await again(projectId).catch(() => undefined);
      };
      try {
        await move(on);
      } catch {
        failed();
        return false;
      }
      say({
        look: "toast",
        tone: "done",
        text: on ? `Added to ${name}` : `Taken off ${name}`,
        undo: () => void move(!on).catch(failed),
      });
      return true;
    },
    [uid, projectId, again],
  );

  return { items, failed: Boolean(read.error) && !items, change };
}

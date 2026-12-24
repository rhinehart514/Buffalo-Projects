"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { readOwnPage, readOwnProject, type OwnerResult } from "./ownerActions";
import { ownerToken } from "./ownerClient";

import { Button } from "@/components/ui/Button";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import {
  useProfileOwnership,
  useReaderHandle,
  type SubscribeToOwnerAuth,
} from "@/profile/owner";
import { projectKey } from "@/profile/ownerData";
import { ProjectRoom } from "@/profile/projects/ProjectRoom";
import type { BuilderPage, ProjectPage } from "@/projectRecord/publicRead";
import { useAuthStore } from "@/stores/authStore";
import {
  peekOwnerRead,
  sourceOf,
  useOwnerReads,
  writeOwner,
} from "@/stores/ownerReads";

export interface OwnerReads {
  readonly page: (
    token: string,
    handle: string,
  ) => Promise<OwnerResult<BuilderPage | null>>;
  readonly project: (
    token: string,
    handle: string,
    projectId: string,
  ) => Promise<OwnerResult<ProjectPage | null>>;
  readonly token: () => Promise<string>;
}

const READS: OwnerReads = {
  page: readOwnPage,
  project: readOwnProject,
  token: ownerToken,
};

/** Where a project read is held: the shared entry, unless reads are injected. */
function heldKeyOf(reads: OwnerReads, handle: string, projectId: string) {
  const key = projectKey(handle, projectId);
  return reads === READS ? key : `${key}#${sourceOf(reads)}`;
}

type Owned =
  | { readonly kind: "builder"; readonly page: BuilderPage }
  | { readonly kind: "project"; readonly page: ProjectPage };

/** `/b/ada` or `/b/ada/p1`, read from the address when the server can't say. */
function pathParts(pathname: string): {
  handle: string;
  projectId: string | null;
} {
  const match = /^\/b\/([^/]+)(?:\/([^/]+))?\/?$/u.exec(pathname);
  return {
    handle: match?.[1] ? decodeURIComponent(match[1]) : "",
    projectId: match?.[2] ? decodeURIComponent(match[2]) : null,
  };
}

/**
 * Who is reading a builder's page. Everyone gets `children`: the visitor's
 * page, or the 404 when it isn't public. When the signed-in reader's own
 * handle is this page's, the server is asked for their page with everything
 * on it; only its answer turns the owner's controls on. On someone else's
 * project the server is asked too: a reader on it (its team, or its owners
 * added them) gets its record without the owner's controls. While that is still
 * being worked out, `pending` shows instead, so an owner never sees a 404
 * flash before their own page.
 */
export function OwnerSwitch({
  handle: givenHandle,
  projectId: givenProject,
  children,
  pending,
  subscribeToAuth,
  reads = READS,
}: {
  handle?: string;
  /** Set on a project's page. */
  projectId?: string | null;
  children: ReactNode;
  /** Shown while ownership is being checked; `children` when unset. */
  pending?: ReactNode;
  subscribeToAuth?: SubscribeToOwnerAuth;
  reads?: OwnerReads;
}) {
  // Follow the address: moving from your page to one of your projects keeps
  // this boundary mounted, so the address is read on every render, not once.
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const where = useMemo(
    () =>
      givenHandle !== undefined
        ? { handle: givenHandle, projectId: givenProject ?? null }
        : pathParts(pathname),
    [givenHandle, givenProject, pathname],
  );
  const ownership = useProfileOwnership(where.handle, subscribeToAuth);
  const readerHandle = useReaderHandle(subscribeToAuth);
  // Signed in on someone else's project: they may be on it (its team, or
  // its owners added them), and only the server's answer says so.
  const maybeMember =
    ownership === "visitor" &&
    Boolean(readerHandle) &&
    Boolean(where.projectId);
  const maybeOwner = ownership === "owner" || maybeMember;
  const following = useFollowedProject({
    projectId: where.projectId,
    handle: where.handle,
    readerHandle: ownership === "visitor" ? readerHandle : undefined,
    reads,
  });
  const [owned, setOwned] = useState<Owned | null>(null);
  // Your project as last read on this visit, shown at once while it is read
  // again: the cache every signed-in page shares, kept per person.
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  useOwnerReads();
  const heldKey = where.projectId
    ? heldKeyOf(reads, where.handle, where.projectId)
    : null;
  const held = heldKey
    ? (peekOwnerRead<ProjectPage | null>(uid, heldKey).value ?? null)
    : null;
  // An owner's read that came back empty or failed: show the visitor's page.
  const [readFailed, setReadFailed] = useState(false);
  // The read itself broke (network, expired sign-in), as opposed to "not yours".
  const [readError, setReadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const token = await reads.token();
    if (where.projectId) {
      const read = await reads.project(token, where.handle, where.projectId);
      const found = read.ok && read.value ? read.value : null;
      if (uid && read.ok) {
        writeOwner(uid, heldKeyOf(reads, where.handle, where.projectId), found);
      }
      setOwned(found ? { kind: "project", page: found } : null);
      setReadFailed(!found);
      setReadError(read.ok ? null : read.error);
      return;
    }
    const read = await reads.page(token, where.handle);
    const found = read.ok && read.value ? read.value : null;
    setOwned(found ? { kind: "builder", page: found } : null);
    setReadFailed(!found);
    setReadError(read.ok ? null : read.error);
  }, [reads, where, uid]);

  useEffect(() => {
    // A new address starts undecided: never the last page's view under it.
    setOwned(null);
    setReadFailed(false);
    setReadError(null);
    if (!maybeOwner) {
      return;
    }
    // A failed read leaves the visitor's page up: never a broken owner view.
    reload().catch(() => {
      setOwned(null);
      setReadFailed(true);
      setReadError("Couldn’t open your project.");
    });
  }, [maybeOwner, reload]);

  // The server answered with the 404's title; once the owner's page opens in
  // its place, the tab says whose page it is.
  useEffect(() => {
    if (!owned) {
      return;
    }
    document.title =
      owned.kind === "builder"
        ? `${owned.page.builder.name} | Buffalo Projects`
        : `${owned.page.project.name} · ${owned.page.builder.name} | Buffalo Projects`;
  }, [owned]);

  // Nothing about a builder is public, so your own page is Your projects.
  const toProjects = owned?.kind === "builder";
  useEffect(() => {
    if (toProjects) {
      router.replace(PROJECTS_PATH);
    }
  }, [toProjects, router]);

  if (toProjects) {
    return pending ?? null;
  }
  if (owned?.kind === "project") {
    return <ProjectRoom page={owned.page} owner={{ reload }} />;
  }
  if (
    held &&
    (ownership !== "visitor" || maybeMember) &&
    !readFailed &&
    readError === null
  ) {
    return <ProjectRoom page={held} owner={{ reload }} />;
  }
  // Your own page failed to load: say so and offer another try, never the 404.
  if (maybeOwner && readError !== null && pending !== undefined) {
    return (
      <div className="grid justify-items-start gap-3 py-16" role="alert">
        <h1 className="text-title font-semibold">Your project didn’t load.</h1>
        <p className="text-ink-2">{readError}</p>
        <Button
          variant="secondary"
          onClick={() => {
            setReadError(null);
            setReadFailed(false);
            reload().catch(() => setReadError("Couldn’t open your project."));
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  const deciding =
    ownership === "checking" || (maybeOwner && !readFailed) || following;
  return <>{deciding && pending !== undefined ? pending : children}</>;
}

/**
 * A link to one of your own projects under a handle that isn't yours now (you
 * renamed it, or the link was copied before): find the project under your
 * handle and open it at its address. True while that is being checked.
 */
function useFollowedProject({
  projectId,
  handle,
  readerHandle,
  reads,
}: {
  readonly projectId: string | null;
  readonly handle: string;
  /** The signed-in reader's handle, once they're known not to own `handle`. */
  readonly readerHandle: string | null | undefined;
  readonly reads: OwnerReads;
}): boolean {
  const router = useRouter();
  const candidate =
    projectId && readerHandle && readerHandle !== handle
      ? `${readerHandle}/${projectId}`
      : null;
  const [settled, setSettled] = useState<string | null>(null);

  useEffect(() => {
    if (!candidate || !projectId || !readerHandle) {
      return undefined;
    }
    let live = true;
    void reads
      .token()
      .then((token) => reads.project(token, readerHandle, projectId))
      .then((read) => {
        if (!live) {
          return;
        }
        if (read.ok && read.value) {
          router.replace(read.value.project.path);
          return;
        }
        setSettled(candidate);
      })
      .catch(() => {
        if (live) {
          setSettled(candidate);
        }
      });
    return () => {
      live = false;
    };
  }, [candidate, projectId, readerHandle, reads, router]);

  return candidate !== null && settled !== candidate;
}

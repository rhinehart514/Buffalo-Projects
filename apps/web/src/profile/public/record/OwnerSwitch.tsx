"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import { BuilderView } from "./BuilderView";
import { readOwnPage, readOwnProject, type OwnerResult } from "./ownerActions";
import { ownerToken } from "./ownerClient";
import { ProjectView } from "./ProjectView";

import {
  useProfileOwnership,
  type SubscribeToOwnerAuth,
} from "@/profile/owner";
import type { BuilderPage, ProjectPage } from "@/projectRecord/publicRead";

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

type Owned =
  | { readonly kind: "builder"; readonly page: BuilderPage }
  | { readonly kind: "project"; readonly page: ProjectPage };

/** `/b/ada` or `/b/ada/p1`, read from the address when the server can't say. */
function pathParts(): { handle: string; projectId: string | null } {
  const match = /^\/b\/([^/]+)(?:\/([^/]+))?\/?$/u.exec(
    window.location.pathname,
  );
  return {
    handle: match?.[1] ? decodeURIComponent(match[1]) : "",
    projectId: match?.[2] ? decodeURIComponent(match[2]) : null,
  };
}

/**
 * Who is reading a builder's page. Everyone gets `children`: the visitor's
 * page, or the 404 when it isn't public. When the signed-in reader's own
 * handle is this page's, the server is asked for their page with everything
 * on it; only its answer turns the owner's controls on. While that is still
 * being worked out, `pending` shows instead, so an owner never sees a 404
 * flash before their own page.
 */
export function OwnerSwitch({
  handle: givenHandle,
  projectId: givenProject,
  children,
  pending,
  publicOpen = false,
  subscribeToAuth,
  reads = READS,
}: {
  handle?: string;
  /** Whether public pages are open; while closed, the owner shares by link. */
  publicOpen?: boolean;
  /** Set on a project's page. */
  projectId?: string | null;
  children: ReactNode;
  /** Shown while ownership is being checked; `children` when unset. */
  pending?: ReactNode;
  subscribeToAuth?: SubscribeToOwnerAuth;
  reads?: OwnerReads;
}) {
  const [where] = useState(() =>
    givenHandle !== undefined
      ? { handle: givenHandle, projectId: givenProject ?? null }
      : typeof window === "undefined"
        ? { handle: "", projectId: null }
        : pathParts(),
  );
  const ownership = useProfileOwnership(where.handle, subscribeToAuth);
  const maybeOwner = ownership === "owner";
  const [owned, setOwned] = useState<Owned | null>(null);
  // An owner's read that came back empty or failed: show the visitor's page.
  const [readFailed, setReadFailed] = useState(false);

  const reload = useCallback(async () => {
    const token = await reads.token();
    if (where.projectId) {
      const read = await reads.project(token, where.handle, where.projectId);
      const found = read.ok && read.value ? read.value : null;
      setOwned(found ? { kind: "project", page: found } : null);
      setReadFailed(!found);
      return;
    }
    const read = await reads.page(token, where.handle);
    const found = read.ok && read.value ? read.value : null;
    setOwned(found ? { kind: "builder", page: found } : null);
    setReadFailed(!found);
  }, [reads, where]);

  useEffect(() => {
    if (!maybeOwner) {
      setOwned(null);
      return;
    }
    // A failed read leaves the visitor's page up: never a broken owner view.
    reload().catch(() => {
      setOwned(null);
      setReadFailed(true);
    });
  }, [maybeOwner, reload]);

  if (owned?.kind === "builder") {
    return <BuilderView page={owned.page} owner={{ reload, publicOpen }} />;
  }
  if (owned?.kind === "project") {
    return <ProjectView page={owned.page} owner={{ reload, publicOpen }} />;
  }
  const deciding =
    ownership === "checking" || (ownership === "owner" && !readFailed);
  return <>{deciding && pending !== undefined ? pending : children}</>;
}

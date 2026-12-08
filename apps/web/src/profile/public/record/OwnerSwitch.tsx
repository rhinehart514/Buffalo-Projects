"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";

import { BuilderView } from "./BuilderView";
import { readOwnPage, readOwnProject, type OwnerResult } from "./ownerActions";
import { ownerToken } from "./ownerClient";
import { ProjectView } from "./ProjectView";

import { useProfileOwner, type SubscribeToOwnerAuth } from "@/profile/owner";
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
 * on it; only its answer turns the owner's controls on.
 */
export function OwnerSwitch({
  handle: givenHandle,
  projectId: givenProject,
  children,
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
  const maybeOwner =
    useProfileOwner(where.handle, subscribeToAuth) !== null &&
    where.handle !== "";
  const [owned, setOwned] = useState<Owned | null>(null);

  const reload = useCallback(async () => {
    const token = await reads.token();
    if (where.projectId) {
      const read = await reads.project(token, where.handle, where.projectId);
      setOwned(
        read.ok && read.value ? { kind: "project", page: read.value } : null,
      );
      return;
    }
    const read = await reads.page(token, where.handle);
    setOwned(
      read.ok && read.value ? { kind: "builder", page: read.value } : null,
    );
  }, [reads, where]);

  useEffect(() => {
    if (!maybeOwner) {
      setOwned(null);
      return;
    }
    // A failed read leaves the visitor's page up: never a broken owner view.
    reload().catch(() => setOwned(null));
  }, [maybeOwner, reload]);

  if (owned?.kind === "builder") {
    return <BuilderView page={owned.page} owner={{ reload, publicOpen }} />;
  }
  if (owned?.kind === "project") {
    return <ProjectView page={owned.page} owner={{ reload, publicOpen }} />;
  }
  return <>{children}</>;
}

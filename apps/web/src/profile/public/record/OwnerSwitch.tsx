"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { BuilderView } from "./BuilderView";
import { readOwnPage, readOwnProject, type OwnerResult } from "./ownerActions";
import { ownerToken } from "./ownerClient";

import { Button } from "@/components/ui/Button";
import {
  useProfileOwnership,
  type SubscribeToOwnerAuth,
} from "@/profile/owner";
import { ProjectRoom } from "@/profile/projects/ProjectRoom";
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
  const maybeOwner = ownership === "owner";
  const [owned, setOwned] = useState<Owned | null>(null);
  // An owner's read that came back empty or failed: show the visitor's page.
  const [readFailed, setReadFailed] = useState(false);
  // The read itself broke (network, expired sign-in), as opposed to "not yours".
  const [readError, setReadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const token = await reads.token();
    if (where.projectId) {
      const read = await reads.project(token, where.handle, where.projectId);
      const found = read.ok && read.value ? read.value : null;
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
  }, [reads, where]);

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
      setReadError("Couldn’t open your page.");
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

  // While nothing about a builder is public, your page is Your projects.
  const toProjects = owned?.kind === "builder" && !publicOpen;
  useEffect(() => {
    if (toProjects) {
      router.replace("/projects");
    }
  }, [toProjects, router]);

  if (owned?.kind === "builder") {
    return <BuilderView page={owned.page} owner={{ reload, publicOpen }} />;
  }
  if (owned?.kind === "project") {
    return <ProjectRoom page={owned.page} owner={{ reload, publicOpen }} />;
  }
  // Your own page failed to load: say so and offer another try, never the 404.
  if (ownership === "owner" && readError !== null && pending !== undefined) {
    return (
      <div className="grid justify-items-start gap-3 py-16" role="alert">
        <h1 className="text-title font-semibold">Your page didn’t load.</h1>
        <p className="text-ink-2">{readError}</p>
        <Button
          variant="secondary"
          onClick={() => {
            setReadError(null);
            setReadFailed(false);
            reload().catch(() => setReadError("Couldn’t open your page."));
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  const deciding =
    ownership === "checking" || (ownership === "owner" && !readFailed);
  return <>{deciding && pending !== undefined ? pending : children}</>;
}

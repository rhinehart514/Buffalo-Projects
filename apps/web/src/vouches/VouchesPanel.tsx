"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  formatVouchDate,
  ownerVouchApi,
  vouchVisibility,
  type OwnerVouchApi,
} from "./ownerVouchApi";
import styles from "./Vouches.module.css";

import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { Skeleton } from "@/components/ui/Skeleton";
import { copyText } from "@/lib/shareLink";
import { initials } from "@/profile/modelShared";
import {
  type OwnerVouch,
  type OwnerVouchLink,
  type VouchProject,
} from "@/vouches/contracts";
import { isOpenLink, vouchLinkUrl } from "@/vouches/tokenProjection";

interface PanelData {
  links: OwnerVouchLink[];
  vouches: OwnerVouch[];
  projects: VouchProject[];
}

type PanelState =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; data: PanelData };

/**
 * The builder's vouch ledger: links still waiting for a witness, and the
 * vouches people have written, each with where it shows.
 */
export function VouchesPanel({
  api = ownerVouchApi,
  nowMs,
}: {
  api?: OwnerVouchApi;
  /** Fixed clock for tests; live screens read the time at render. */
  nowMs?: number;
}) {
  const [state, setState] = useState<PanelState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    void Promise.all([api.listLinks(), api.listVouches(), api.listProjects()])
      .then(([links, vouches, projects]) => {
        if (live) {
          setState({ status: "ready", data: { links, vouches, projects } });
        }
      })
      .catch(() => {
        if (live) {
          setState({ status: "failed" });
        }
      });
    return () => {
      live = false;
    };
  }, [api, attempt]);

  const revoke = useCallback(
    async (link: OwnerVouchLink) => {
      setRevoking(link.id);
      setError("");
      setNotice("");
      try {
        await api.revokeLink(link.id);
        setState((current) =>
          current.status === "ready"
            ? {
                status: "ready",
                data: {
                  ...current.data,
                  links: current.data.links.map((candidate) =>
                    candidate.id === link.id
                      ? { ...candidate, revoked: true }
                      : candidate,
                  ),
                },
              }
            : current,
        );
        setNotice("Link turned off. It no longer opens.");
      } catch (err) {
        setError(
          err instanceof Error && err.message
            ? err.message
            : "Couldn’t turn off that link. Try again.",
        );
      } finally {
        setRevoking(null);
      }
    },
    [api],
  );

  if (state.status === "loading") {
    return (
      // Rows of the shape that will arrive, so nothing moves when they do.
      <div
        className={styles["panel"]}
        role="status"
        aria-label="Loading your vouches"
      >
        {[0, 1].map((row) => (
          <div key={row} className="flex flex-col gap-2 py-3">
            <Skeleton className="h-3.5 w-44" />
            <Skeleton className="h-3 w-80 max-w-full" />
          </div>
        ))}
      </div>
    );
  }
  if (state.status === "failed") {
    return (
      <div className={styles["panel"]} role="alert">
        <p>Your vouches couldn’t load.</p>
        <Button onClick={() => setAttempt((value) => value + 1)}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <VouchLedger
      data={state.data}
      nowMs={nowMs ?? Date.now()}
      revoking={revoking}
      onRevoke={(link) => void revoke(link)}
      notice={notice}
      error={error}
    />
  );
}

function VouchLedger({
  data,
  nowMs,
  revoking,
  onRevoke,
  notice,
  error,
}: {
  data: PanelData;
  nowMs: number;
  revoking: string | null;
  onRevoke: (link: OwnerVouchLink) => void;
  notice: string;
  error: string;
}) {
  const projectById = useMemo(
    () => new Map(data.projects.map((project) => [project.id, project])),
    [data.projects],
  );
  const openLinks = data.links.filter((link) => isOpenLink(link, nowMs));
  const received = data.vouches.filter((vouch) => vouch.status === "completed");

  return (
    <div className={styles["panel"]}>
      <section aria-labelledby="received-heading">
        <h2 id="received-heading">
          Received <span className={styles["count"]}>{received.length}</span>
        </h2>
        {received.length === 0 ? (
          <p className={styles["empty"]}>No vouches yet.</p>
        ) : (
          <ul className={styles["list"]}>
            {received.map((vouch) => {
              const project = vouch.projectId
                ? projectById.get(vouch.projectId)
                : undefined;
              const visibility = vouchVisibility(vouch, project);
              const words = vouch.contribution ?? vouch.text;
              return (
                <li key={vouch.id} className={styles["item"]}>
                  <p className={styles["itemMeta"]}>
                    <span>{project?.title ?? "Your profile"}</span>
                    <span>{formatVouchDate(vouch.completedAt)}</span>
                  </p>
                  {words ? <blockquote>{words}</blockquote> : null}
                  {vouch.outcome ? (
                    <p className={styles["outcome"]}>{vouch.outcome}</p>
                  ) : null}
                  <p className={styles["author"]}>
                    <Face
                      size={22}
                      person={{
                        name: vouch.authorName ?? "A witness",
                        initials: initials(vouch.authorName ?? "") || "?",
                        photo: null,
                      }}
                    />
                    <span>
                      {vouch.authorName ?? "A witness"}
                      {vouch.authorRole ? ` · ${vouch.authorRole}` : ""}
                      {vouch.relationship ? ` · ${vouch.relationship}` : ""}
                    </span>
                  </p>
                  <p
                    className={
                      visibility.shown ? styles["shown"] : styles["notShown"]
                    }
                  >
                    {visibility.label}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="waiting-heading">
        <h2 id="waiting-heading">
          Waiting for a witness{" "}
          <span className={styles["count"]}>{openLinks.length}</span>
        </h2>
        {openLinks.length === 0 ? (
          <p className={styles["empty"]}>No open vouch links.</p>
        ) : (
          <ul className={styles["list"]}>
            {openLinks.map((link) => (
              <OpenLink
                key={link.id}
                link={link}
                project={
                  link.projectId ? projectById.get(link.projectId) : undefined
                }
                revoking={revoking === link.id}
                onRevoke={() => onRevoke(link)}
              />
            ))}
          </ul>
        )}
      </section>

      <p role="status" className={styles["meta"]}>
        {notice}
      </p>
      {error ? (
        <p role="alert" className={styles["error"]}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

function OpenLink({
  link,
  project,
  revoking,
  onRevoke,
}: {
  link: OwnerVouchLink;
  project: VouchProject | undefined;
  revoking: boolean;
  onRevoke: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const title = project?.title ?? "Your profile";
  return (
    <li className={styles["item"]}>
      <p className={styles["itemMeta"]}>
        <span>{title}</span>
        <span>Expires {formatVouchDate(link.expiresAt)}</span>
      </p>
      {link.note ? <p className={styles["note"]}>{link.note}</p> : null}
      <div className={styles["actions"]}>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          widest="Copy link"
          onClick={() => {
            if (!link.token) {
              return;
            }
            void copyText(
              vouchLinkUrl(window.location.origin, link.token),
            ).then(setCopied);
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={revoking}
          status={revoking ? "pending" : undefined}
          aria-label={`Turn off the vouch link for ${title}`}
          onClick={onRevoke}
        >
          {revoking ? "Turning off…" : "Turn off link"}
        </Button>
      </div>
    </li>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import type {
  ExistingEngagementCommand,
  ProjectEngagement,
} from "../contracts";

import { EngagementCard } from "./EngagementCard";
import styles from "./Engagements.module.css";

import { clientRequest } from "@/lib/http/clientRequest";

const ENDPOINT = "/api/building/engagements";

/** The Organizations this Project works with, from the builder's side. */
export function ProjectOrganizations({
  ownerId,
  projectId,
  canEdit,
}: {
  ownerId: string;
  projectId: string;
  canEdit: boolean;
}) {
  const [engagements, setEngagements] = useState<ProjectEngagement[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const query = new URLSearchParams({ ownerId, projectId });
      const result = await clientRequest<{ engagements: ProjectEngagement[] }>(
        `${ENDPOINT}?${query.toString()}`,
        { cache: "no-store" },
        "Couldn’t load organizations for this Project.",
      );
      setEngagements(result.engagements);
      setStatus("ready");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Couldn’t load organizations for this Project.",
      );
      setStatus("error");
    }
  }, [ownerId, projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const send = useCallback(
    async (command: ExistingEngagementCommand) => {
      await clientRequest(
        ENDPOINT,
        { method: "POST", body: JSON.stringify(command), cache: "no-store" },
        "Couldn’t save this change.",
      );
      await load();
    },
    [load],
  );

  const open = engagements.filter((e) =>
    ["proposed", "active", "delivered", "accepted"].includes(e.state),
  );

  return (
    <section aria-labelledby="project-organizations-heading">
      <h2 id="project-organizations-heading">Organizations</h2>
      {status === "loading" ? (
        <p className={styles["muted"]}>Loading…</p>
      ) : status === "error" ? (
        <p role="alert" className={`${styles["notice"]} ${styles["error"]}`}>
          {error}
        </p>
      ) : open.length === 0 ? (
        <p className={styles["muted"]}>
          Build for a Buffalo organization: answer a project brief on an{" "}
          <Link href="/organizations">organization’s page</Link>, or ask one
          that supports or uses your work to confirm it.
        </p>
      ) : (
        <div className={styles["list"]}>
          {open.map((engagement) =>
            canEdit ? (
              <EngagementCard
                key={engagement.id}
                engagement={engagement}
                side="builder"
                onCommand={send}
              />
            ) : (
              <p key={engagement.id} className={styles["muted"]}>
                {engagement.organizationName} · {engagement.state}
              </p>
            ),
          )}
        </div>
      )}
    </section>
  );
}

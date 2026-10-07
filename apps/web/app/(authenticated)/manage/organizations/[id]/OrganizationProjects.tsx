"use client";
import { useCallback, useEffect, useState } from "react";

import { organizationRequest } from "./organizationRequest";
import styles from "./OrganizationWorkspace.module.css";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  engagementRoleOrganizationLabels,
  engagementRoleSchema,
  engagementRoles,
  type EngagementRole,
  type ExistingEngagementCommand,
  type ProjectEngagement,
} from "@/projectEngagements/contracts";
import { EngagementCard } from "@/projectEngagements/ui/EngagementCard";
import engagementStyles from "@/projectEngagements/ui/Engagements.module.css";

const groups: ReadonlyArray<{
  title: string;
  match: (engagement: ProjectEngagement) => boolean;
}> = [
  {
    title: "Needs your decision",
    match: (e) =>
      e.state === "delivered" ||
      (e.state === "proposed" && e.proposal.side === "builder"),
  },
  {
    title: "In progress",
    match: (e) =>
      e.state === "active" ||
      (e.state === "proposed" && e.proposal.side === "organization"),
  },
  { title: "Accepted and confirmed", match: (e) => e.state === "accepted" },
  {
    title: "Closed",
    match: (e) => ["declined", "withdrawn", "ended"].includes(e.state),
  },
];

/** Projects this Organization asked for, supports, uses or confirms. */
export function OrganizationProjects({
  id,
  canAct,
}: {
  id: string;
  canAct: boolean;
}) {
  const [engagements, setEngagements] = useState<ProjectEngagement[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [proposing, setProposing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState<EngagementRole>("user");
  const [projectUrl, setProjectUrl] = useState("");
  const [note, setNote] = useState("");
  const [showCredit, setShowCredit] = useState(true);

  const load = useCallback(async () => {
    try {
      const result = await organizationRequest<{
        engagements: ProjectEngagement[];
      }>(id, "engagements");
      setEngagements(result.engagements);
      setStatus("ready");
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Couldn’t load projects.",
      );
      setStatus("error");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const send = useCallback(
    async (command: ExistingEngagementCommand) => {
      await organizationRequest(id, "engagements", command);
      await load();
    },
    [id, load],
  );

  async function propose() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await organizationRequest(id, "engagements", {
        action: "propose",
        projectUrl: projectUrl.trim(),
        role,
        message: note.trim(),
        showCredit,
      });
      setProposing(false);
      setProjectUrl("");
      setNote("");
      setMessage("Sent. The project’s builders will confirm or decline it.");
      await load();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Couldn’t send this.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles["section"]} aria-labelledby="projects-title">
      <div className={styles["heading"]}>
        <div>
          <h2 id="projects-title">Projects</h2>
          <p className={styles["muted"]}>
            Work Buffalo builders do for you or with you. Publish a{" "}
            <strong>Project</strong> offering as a brief and builders can take
            it on; accept the work when it meets the brief. You can also confirm
            projects you support, use, or can vouch for.
          </p>
        </div>
        {canAct && !proposing ? (
          <Button onClick={() => setProposing(true)}>Connect a project</Button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className={`${styles["notice"]} ${styles["error"]}`}>
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" className={styles["notice"]}>
          {message}
        </p>
      ) : null}
      {proposing ? (
        <form
          className={styles["form"]}
          onSubmit={(event) => {
            event.preventDefault();
            void propose();
          }}
        >
          <h3>Connect a project</h3>
          <label>
            Link to the project’s public page
            <Input
              value={projectUrl}
              onChange={(event) => setProjectUrl(event.target.value)}
              required
              placeholder="https://buffaloprojects.com/b/handle/project"
            />
          </label>
          <label>
            How is your organization involved?
            <NativeSelect
              className={styles["select"]}
              value={role}
              onChange={(event) =>
                setRole(engagementRoleSchema.parse(event.target.value))
              }
            >
              {engagementRoles.map((value) => (
                <option key={value} value={value}>
                  {engagementRoleOrganizationLabels[value]}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label>
            Note to the builders (optional)
            <Textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1000}
              rows={3}
            />
          </label>
          <Checkbox
            className={engagementStyles["muted"]}
            checked={showCredit}
            onCheckedChange={setShowCredit}
            label="Show this on both public pages once the builders agree"
          />
          <div className={engagementStyles["actions"]}>
            <Button type="submit" disabled={busy}>
              Send to the builders
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setProposing(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}
      {status === "loading" ? (
        <p className={styles["muted"]}>Loading projects…</p>
      ) : status === "ready" && engagements.length === 0 ? (
        <p className={styles["muted"]}>
          No projects yet. Publish a Project offering in{" "}
          <em>Briefs & offerings</em> to invite builders, or connect a project
          you already know.
        </p>
      ) : (
        groups.map((group) => {
          const items = engagements.filter(group.match);
          return items.length > 0 ? (
            <div key={group.title} className={engagementStyles["group"]}>
              <h3>{group.title}</h3>
              <div className={engagementStyles["list"]}>
                {items.map((engagement) =>
                  canAct ? (
                    <EngagementCard
                      key={engagement.id}
                      engagement={engagement}
                      side="organization"
                      onCommand={send}
                    />
                  ) : (
                    <p key={engagement.id} className={styles["muted"]}>
                      {engagement.projectTitle} · {engagement.state}
                    </p>
                  ),
                )}
              </div>
            </div>
          ) : null;
        })
      )}
    </section>
  );
}

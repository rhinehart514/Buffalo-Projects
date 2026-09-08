"use client";
import { useState } from "react";

import { organizationRequest } from "./organizationRequest";
import type { TeamMember } from "./OrganizationTeam";
import styles from "./OrganizationWorkspace.module.css";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import {
  offeringFieldsSchema,
  offeringKindLabels,
  type OrganizationOffering,
} from "@/organizations/offeringContracts";
export function OrganizationOfferings({
  id,
  offerings,
  canEdit,
  members,
  onChanged,
}: {
  id: string;
  offerings: OrganizationOffering[];
  canEdit: boolean;
  members: TeamMember[];
  onChanged: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<OrganizationOffering | "new" | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("all");
  const current = editing && editing !== "new" ? editing : null;
  async function action(body: object, success: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await organizationRequest(id, "offerings", body);
      setEditing(null);
      setMessage(success);
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t save this offering.");
    } finally {
      setBusy(false);
    }
  }
  const visible = offerings.filter(
    (o) => filter === "all" || o.state === filter,
  );
  return (
    <section className={styles["section"]} aria-labelledby="offerings-title">
      <div className={styles["heading"]}>
        <div>
          <h2 id="offerings-title">What you offer</h2>
          <p className={styles["muted"]}>
            Give people a clear reason to apply, attend, visit, or get in touch.
            Published offerings appear on your organization’s public page.
          </p>
        </div>
        {canEdit && !editing && (
          <Button
            onClick={() => {
              setEditing("new");
              setError("");
              setMessage("");
            }}
          >
            Add an offering
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className={`${styles["notice"]} ${styles["error"]}`}>
          {error}
        </p>
      )}
      {message && (
        <p role="status" className={styles["notice"]}>
          {message}
        </p>
      )}
      {editing && (
        <form
          key={current?.id ?? "new"}
          className={styles["form"]}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const rawDeadline = data.get("deadline");
            const deadline = typeof rawDeadline === "string" ? rawDeadline : "";
            const parsed = offeringFieldsSchema.safeParse({
              title: data.get("title"),
              kind: data.get("kind"),
              description: data.get("description"),
              audience: data.get("audience"),
              action: data.get("nextAction"),
              url: data.get("url"),
              deadline: deadline
                ? new Date(`${deadline}T23:59:59`).toISOString()
                : null,
              maintainerId: data.get("maintainerId") || null,
            });
            if (!parsed.success) {
              setError(parsed.error.issues.map((i) => i.message).join(" "));
              return;
            }
            void action(
              {
                action: "save",
                ...(current ? { id: current.id } : {}),
                expectedRevision: current?.revision ?? 0,
                fields: parsed.data,
              },
              "Draft saved. Review it below before publishing.",
            );
          }}
        >
          <h3>{current ? "Edit offering" : "Add an offering"}</h3>
          <label>
            What are you offering?
            <Input
              name="title"
              required
              maxLength={160}
              defaultValue={current?.title}
              placeholder="e.g. Saturday woodworking workshop"
            />
          </label>
          <label>
            Type
            <select
              name="kind"
              className={styles["select"]}
              defaultValue={current?.kind ?? "event"}
            >
              {Object.entries(offeringKindLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            What should people know?
            <Textarea
              name="description"
              required
              maxLength={2000}
              defaultValue={current?.description}
              placeholder="Include the location, schedule, cost, and what someone can expect."
            />
          </label>
          <label>
            Who is it for?
            <Textarea
              name="audience"
              maxLength={1000}
              defaultValue={current?.audience}
              placeholder="Include eligibility or experience requirements, if any."
            />
          </label>
          <div className={styles["columns"]}>
            <label>
              Next step
              <select
                name="nextAction"
                className={styles["select"]}
                defaultValue={current?.action ?? "Register"}
              >
                {["Apply", "Register", "Visit", "Inquire", "Volunteer"].map(
                  (a) => (
                    <option key={a}>{a}</option>
                  ),
                )}
              </select>
            </label>
            <label>
              Deadline (optional)
              <Input
                type="date"
                name="deadline"
                defaultValue={current?.deadline?.slice(0, 10)}
              />
              <span className={styles["muted"]}>
                Closes at the end of this date in your time zone.
              </span>
            </label>
          </div>
          <label>
            Where should people go?
            <Input
              name="url"
              type="url"
              required
              maxLength={2000}
              defaultValue={current?.url}
              placeholder="https://your-organization.org/register"
            />
          </label>
          <label>
            Maintained by
            <select
              name="maintainerId"
              className={styles["select"]}
              defaultValue={current?.maintainerId ?? ""}
            >
              <option value="">Anyone on the team</option>
              {members
                .filter((m) => m.subjectKind === "person")
                .map((m) => (
                  <option key={m.id} value={m.subjectId}>
                    {m.name}
                  </option>
                ))}
            </select>
          </label>
          <p className={styles["muted"]}>
            Saving keeps your changes private. If this offering is already
            published, its last published version stays visible until you
            publish again or close it.
          </p>
          <div className={styles["actions"]}>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save draft"}
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
      {offerings.length > 0 && (
        <label className={styles["context"]}>
          Show
          <select
            className={styles["select"]}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All offerings</option>
            <option value="draft">Drafts</option>
            <option value="published">Published</option>
            <option value="closed">Closed</option>
          </select>
        </label>
      )}
      {!visible.length && (
        <div className={styles["empty"]}>
          <h3>
            {offerings.length
              ? "No offerings in this view"
              : "Give people something they can take part in"}
          </h3>
          <p className={styles["muted"]}>
            {offerings.length
              ? "Choose another view to see your offerings."
              : "Add a job, event, program, space, or request. Explain who it’s for and link to the next step."}
          </p>
        </div>
      )}
      <ul className={styles["list"]}>
        {visible.map((offering) => (
          <li className={styles["row"]} key={offering.id}>
            <div>
              <p className={styles["meta"]}>
                {offeringKindLabels[offering.kind]} ·{" "}
                {offering.state === "draft" && offering.publishedFields
                  ? "Draft changes · Previous version published"
                  : offering.state}
                {offering.deadline &&
                Date.parse(offering.deadline) <= Date.now()
                  ? " · Deadline passed"
                  : ""}
              </p>
              <h3>{offering.title}</h3>
              <p className={styles["muted"]}>{offering.description}</p>
              {offering.audience && (
                <p className={styles["muted"]}>For: {offering.audience}</p>
              )}
              <p className={styles["muted"]}>
                <a
                  className={styles["link"]}
                  href={offering.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {offering.action} at {new URL(offering.url).hostname}
                </a>
              </p>
              <p className={styles["meta"]}>
                {offering.clicks}{" "}
                {offering.clicks === 1 ? "link click" : "link clicks"} ·{" "}
                {members.find((m) => m.subjectId === offering.maintainerId)
                  ?.name ?? "Team maintained"}
                {offering.deadline
                  ? ` · Deadline ${new Date(offering.deadline).toLocaleDateString()}`
                  : ""}
              </p>
            </div>
            {canEdit && (
              <div className={styles["actions"]}>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setEditing(offering);
                    setError("");
                  }}
                >
                  Edit
                </Button>
                {offering.state === "draft" && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void action(
                        {
                          action: "publish",
                          id: offering.id,
                          expectedRevision: offering.revision,
                        },
                        "Offering published on your organization’s page.",
                      )
                    }
                  >
                    Publish
                  </Button>
                )}
                {(offering.state === "published" ||
                  (offering.publishedFields &&
                    offering.state !== "closed")) && (
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() =>
                      void action(
                        {
                          action: "close",
                          id: offering.id,
                          expectedRevision: offering.revision,
                        },
                        "Offering closed. It no longer appears on your public page.",
                      )
                    }
                  >
                    Close offering
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

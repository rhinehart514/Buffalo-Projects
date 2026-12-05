"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Link } from "@/components/common/Link";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { clientRequest } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import {
  BUILDER_ENGAGEMENTS,
  readEngagements,
  sendEngagement,
} from "@/profile/engagementClient";
import { EngagementRows } from "@/profile/EngagementRows";
import engagementStyles from "@/profile/Engagements.module.css";
import instrument from "@/profile/Instrument.module.css";
import {
  engagementRoleLabels,
  engagementRoleSchema,
  type EngagementBrief,
  type EngagementRole,
  type EngagementView,
} from "@/projectEngagements/contracts";
import styles from "@/projectEngagements/ui/Engagements.module.css";

interface OwnedProject {
  readonly id: string;
  readonly builderId: string;
  readonly title: string;
  readonly privacy: string;
}

const NEW_PROJECT = "__new__";
const supportRoles: EngagementRole[] = ["host", "user", "attester"];
const supportRoleHelp: Record<EngagementRole, string> = {
  requester: "They asked for this work.",
  host: "They gave space, equipment, a program or money.",
  user: "They use what this project made.",
  attester: "They can confirm the work happened.",
  contributor: "They helped make it.",
};

interface ConnectProjectProps {
  organization: { id: string; slug: string; displayName: string };
  brief: EngagementBrief | null;
}

export function ConnectProjectScreen(props: ConnectProjectProps) {
  const router = useRouter();
  return (
    <>
      <ConnectProjectForm {...props} navigate={(path) => router.push(path)} />
      <ConnectedProjects organization={props.organization} />
    </>
  );
}

/**
 * What this builder's projects already have with this Organization, with
 * every move each side may make next: deliver, update, end, or take a credit
 * back. Nothing here when there is none.
 */
function ConnectedProjects({
  organization,
}: {
  organization: ConnectProjectProps["organization"];
}) {
  const [views, setViews] = useState<readonly EngagementView[]>([]);
  const read = useCallback(async () => {
    try {
      const owned = await readEngagements(BUILDER_ENGAGEMENTS);
      setViews(
        owned.filter(
          (view) =>
            view.partyKind === "organization" &&
            view.partyId === organization.id,
        ),
      );
    } catch {
      // These are additive: the form above works without them.
      setViews([]);
    }
  }, [organization.id]);
  useEffect(() => {
    void read();
  }, [read]);
  if (views.length === 0) {
    return null;
  }
  return (
    <section
      data-instrument=""
      aria-label={`Your projects with ${organization.displayName}`}
      className={cn(instrument["screen"], engagementStyles["layer"])}
    >
      <div className="mx-auto grid max-w-2xl gap-2 px-6 pb-10">
        <h2 className={engagementStyles["title"]}>
          Your projects with {organization.displayName}
        </h2>
        <EngagementRows
          views={views}
          send={(command) => sendEngagement(BUILDER_ENGAGEMENTS, command)}
          onChanged={() => void read()}
        />
      </div>
    </section>
  );
}

/** The same HTTP-backed form, with navigation supplied by its owning route. */
export function ConnectProjectForm({
  organization,
  brief,
  navigate,
}: ConnectProjectProps & { navigate: (path: string) => void }) {
  const [projects, setProjects] = useState<OwnedProject[] | null>(null);
  const [selected, setSelected] = useState(NEW_PROJECT);
  const [newTitle, setNewTitle] = useState(brief?.title ?? "");
  const [role, setRole] = useState<EngagementRole>(
    brief ? "requester" : "user",
  );
  const [message, setMessage] = useState("");
  const [showCredit, setShowCredit] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    async function loadProjects() {
      try {
        const result = await clientRequest<{ projects: OwnedProject[] }>(
          "/api/builder/projects",
          { cache: "no-store" },
          "Couldn’t load your projects.",
        );
        if (!current) {
          return;
        }
        setProjects(result.projects);
        if (!brief && result.projects[0]) {
          setSelected(result.projects[0].id);
        }
      } catch (failure) {
        if (current) {
          setProjects([]);
          setError(
            failure instanceof Error
              ? failure.message
              : "Couldn’t load your projects.",
          );
        }
      }
    }
    void loadProjects();
    return () => {
      current = false;
    };
  }, [brief]);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      let project = projects?.find((candidate) => candidate.id === selected);
      if (!project) {
        const created = await clientRequest<{ project: OwnedProject }>(
          "/api/builder/projects",
          {
            method: "POST",
            body: JSON.stringify({
              title: newTitle.trim(),
              privacy: "private",
              description: brief?.description,
            }),
          },
          "Couldn’t start the project.",
        );
        project = created.project;
        const fresh = project;
        // A failed proposal below can be retried without a duplicate project.
        setProjects((current) => [...(current ?? []), fresh]);
        setSelected(fresh.id);
      }
      await clientRequest(
        "/api/building/engagements",
        {
          method: "POST",
          body: JSON.stringify({
            action: "propose",
            party: { kind: "organization", organizationId: organization.id },
            project: { ownerId: project.builderId, projectId: project.id },
            role,
            briefId: brief?.id ?? null,
            message: message.trim(),
            showCredit,
          }),
        },
        "Couldn’t send this to the organization.",
      );
      navigate(`/app/${encodeURIComponent(project.id)}`);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Couldn’t send this to the organization.",
      );
      setBusy(false);
    }
  }

  const ready =
    projects !== null &&
    (selected !== NEW_PROJECT || newTitle.trim().length > 0);

  return (
    <main className="mx-auto grid max-w-2xl gap-6 px-6 py-10">
      <div className="grid gap-2">
        <p className={styles["muted"]}>
          <Link href={`/organizations/${organization.slug}`}>
            {organization.displayName}
          </Link>
        </p>
        <h1 className="text-title font-medium tracking-display">
          {brief ? "Take on this brief" : "Connect a project"}
        </h1>
        <p className={styles["muted"]}>
          {brief
            ? `${organization.displayName} will see your project’s title, your note and the updates you share here. They decide whether to work with you, and whether the finished work meets the brief.`
            : `Ask ${organization.displayName} to confirm how it’s involved in your project. It only becomes part of your record if they agree.`}
        </p>
      </div>

      {brief ? (
        <div className={styles["brief"]}>
          <strong>{brief.title}</strong>
          <span>{brief.description}</span>
          {brief.deadline ? (
            <span className={styles["muted"]}>
              Due{" "}
              {new Date(brief.deadline).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
              })}
            </span>
          ) : null}
        </div>
      ) : null}

      <form
        className={styles["form"]}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label>
          Project
          <NativeSelect
            className={styles["select"]}
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
            disabled={projects === null}
          >
            <option value={NEW_PROJECT}>Start a new project</option>
            {(projects ?? []).map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </NativeSelect>
        </label>
        {selected === NEW_PROJECT ? (
          <label>
            New project title
            <Input
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              maxLength={500}
              required
            />
          </label>
        ) : null}
        {brief ? null : (
          <label>
            How is {organization.displayName} involved?
            <NativeSelect
              className={styles["select"]}
              value={role}
              onChange={(event) =>
                setRole(engagementRoleSchema.parse(event.target.value))
              }
            >
              {supportRoles.map((value) => (
                <option key={value} value={value}>
                  {engagementRoleLabels[value]} {organization.displayName} —{" "}
                  {supportRoleHelp[value]}
                </option>
              ))}
            </NativeSelect>
          </label>
        )}
        <label>
          Note to {organization.displayName} (optional)
          <Textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={1000}
            rows={3}
            placeholder={
              brief
                ? "What you'll build first and when they'll see it"
                : "Anything that helps them recognize the work"
            }
          />
        </label>
        <Checkbox
          className={styles["muted"]}
          checked={showCredit}
          onCheckedChange={setShowCredit}
          label={
            <>
              Show this on my project page and theirs once they agree
              {brief ? " and accept the work" : ""}. Your project must also be
              public.
            </>
          }
        />
        {error ? (
          <p role="alert" className={cn(styles["notice"], styles["error"])}>
            {error}
          </p>
        ) : null}
        <div className={styles["actions"]}>
          <Button type="submit" disabled={!ready || busy}>
            {brief ? "Send to take this on" : "Ask them to confirm"}
          </Button>
        </div>
      </form>
    </main>
  );
}

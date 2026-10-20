"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { NativeSelect } from "@/components/ui/Select";
import { ClientRequestError, clientRequest } from "@/lib/clientRequest";
import type {
  PendingInviteSummary,
  ProjectMember,
} from "@/services/projectInviteService";
import type { ProjectInviteKind, ProjectRole } from "@/types/domain";

const ROLE_LABELS = {
  lead: "Lead",
  developer: "Developer",
  designer: "Designer",
  business: "Business",
  other: "Collaborator",
} as const satisfies Record<ProjectRole, string>;

const KIND_HELP: Record<ProjectInviteKind, string> = {
  collaborator: "Can see the project and propose changes.",
  co_owner: "Equal owner. Can edit everything and invite others.",
};

interface PeoplePayload {
  viewer: { uid: string; isStorageOwner: boolean };
  members: ProjectMember[];
  invites: PendingInviteSummary[];
}

interface CreatedInvite {
  invite: PendingInviteSummary;
  inviteUrl: string;
  emailDelivery: "sent" | "failed" | "not_configured" | "not_requested";
}

function tierLabel(member: ProjectMember): string {
  if (member.tier === "owner") {
    return "Owner";
  }
  if (member.tier === "co_owner") {
    return "Co-owner";
  }
  return ROLE_LABELS[member.role ?? "other"];
}

function endpoint(projectId: string): string {
  return `/api/builder/projects/${encodeURIComponent(projectId)}/invites`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

/**
 * The people on a Project: owner, co-owners, collaborators, pending invites,
 * and an invite-link generator. Visible to owners and co-owners; renders
 * nothing for anyone else (the API answers 404). Mount it in the Project's
 * Status tab: `<ProjectPeople projectId={project.id} />`.
 */
export function ProjectPeople({ projectId }: { projectId: string }) {
  const [data, setData] = useState<PeoplePayload | null>(null);
  const [status, setStatus] = useState<
    "loading" | "ready" | "hidden" | "error"
  >("loading");
  const [error, setError] = useState("");
  const [kind, setKind] = useState<ProjectInviteKind>("collaborator");
  const [email, setEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const payload = await clientRequest<PeoplePayload>(
        endpoint(projectId),
        { cache: "no-store" },
        "Couldn’t load the people on this project.",
      );
      setData(payload);
      setStatus("ready");
    } catch (failure) {
      if (
        failure instanceof ClientRequestError &&
        (failure.status === 404 || failure.status === 403)
      ) {
        setStatus("hidden");
        return;
      }
      setError(
        failure instanceof Error
          ? failure.message
          : "Couldn’t load the people on this project.",
      );
      setStatus("error");
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  const createInvite = useCallback(async () => {
    setCreating(true);
    try {
      const result = await clientRequest<CreatedInvite>(
        endpoint(projectId),
        {
          method: "POST",
          body: JSON.stringify({ kind, email: email.trim() }),
          cache: "no-store",
        },
        "Couldn’t create the invite.",
      );
      setCreated(result);
      setEmail("");
      if (result.emailDelivery === "sent") {
        toast.success("Invite emailed. You can also copy the link.");
      } else if (result.emailDelivery === "failed") {
        toast.error("Email didn’t send. Copy the link and share it yourself.");
      }
      await load();
    } catch (failure) {
      toast.error(
        failure instanceof Error
          ? failure.message
          : "Couldn’t create the invite.",
      );
    } finally {
      setCreating(false);
    }
  }, [email, kind, load, projectId]);

  const copyLink = useCallback(async () => {
    if (!created) {
      return;
    }
    try {
      await navigator.clipboard.writeText(created.inviteUrl);
      toast.success("Invite link copied");
    } catch {
      toast.error("Could not copy. Select the link and copy it.");
    }
  }, [created]);

  const revoke = useCallback(
    async (inviteId: string) => {
      setBusyId(inviteId);
      try {
        await clientRequest(
          `${endpoint(projectId)}?id=${encodeURIComponent(inviteId)}`,
          { method: "DELETE", cache: "no-store" },
          "Couldn’t revoke the invite.",
        );
        if (created?.invite.id === inviteId) {
          setCreated(null);
        }
        toast.success("Invite revoked");
        await load();
      } catch (failure) {
        toast.error(
          failure instanceof Error
            ? failure.message
            : "Couldn’t revoke the invite.",
        );
      } finally {
        setBusyId(null);
      }
    },
    [created, load, projectId],
  );

  const removeMember = useCallback(
    async (member: ProjectMember) => {
      const path = member.tier === "co_owner" ? "co-owners" : "collaborators";
      setBusyId(member.uid);
      try {
        await clientRequest(
          `/api/builder/projects/${encodeURIComponent(projectId)}/${path}?uid=${encodeURIComponent(member.uid)}`,
          { method: "DELETE", cache: "no-store" },
          "Couldn’t remove this person.",
        );
        toast.success(`${member.name} removed`);
        await load();
      } catch (failure) {
        toast.error(
          failure instanceof Error
            ? failure.message
            : "Couldn’t remove this person.",
        );
      } finally {
        setBusyId(null);
      }
    },
    [load, projectId],
  );

  if (status === "hidden") {
    return null;
  }

  const viewer = data?.viewer;
  const canRemove = (member: ProjectMember) =>
    !!viewer &&
    member.uid !== viewer.uid &&
    (member.tier === "collaborator" ||
      (member.tier === "co_owner" && viewer.isStorageOwner));

  return (
    <section
      aria-labelledby="project-people-heading"
      className="flex flex-col gap-4"
    >
      <h2
        id="project-people-heading"
        className="text-[16px] font-semibold text-foreground"
      >
        People
      </h2>

      {status === "loading" ? (
        <p className="text-sm text-foreground-secondary">Loading…</p>
      ) : status === "error" ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : data ? (
        <>
          <ul className="flex flex-col gap-2">
            {data.members.map((member) => (
              <li
                key={member.uid}
                className="flex items-center justify-between gap-3"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {member.profileHref ? (
                    <Link
                      href={member.profileHref}
                      className="truncate text-sm font-medium text-foreground underline-offset-2 hover:underline"
                    >
                      {member.name}
                    </Link>
                  ) : (
                    <span className="truncate text-sm font-medium text-foreground">
                      {member.name}
                    </span>
                  )}
                  <span className="shrink-0 text-xs text-foreground-secondary">
                    {tierLabel(member)}
                    {member.uid === viewer?.uid ? " · You" : ""}
                  </span>
                </div>
                {canRemove(member) ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busyId === member.uid}
                    onClick={() => void removeMember(member)}
                  >
                    Remove
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>

          {data.invites.length > 0 ? (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-foreground">
                Pending invites
              </h3>
              <ul className="flex flex-col gap-2">
                {data.invites.map((invite) => (
                  <li
                    key={invite.id}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="min-w-0 truncate text-sm text-foreground-secondary">
                      {invite.inviteeEmail ?? "Link invite"} ·{" "}
                      {invite.kind === "co_owner" ? "Co-owner" : "Collaborator"}{" "}
                      · expires {formatDate(invite.expiresAt)}
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={busyId === invite.id}
                      onClick={() => void revoke(invite.id)}
                    >
                      Revoke
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <h3 className="text-sm font-semibold text-foreground">
              Invite someone
            </h3>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-foreground-secondary">Access</span>
              <NativeSelect
                value={kind}
                disabled={creating}
                onChange={(event) =>
                  setKind(
                    event.target.value === "co_owner"
                      ? "co_owner"
                      : "collaborator",
                  )
                }
              >
                <option value="collaborator">Collaborator</option>
                <option value="co_owner">Co-owner</option>
              </NativeSelect>
              <span className="text-xs text-foreground-tertiary">
                {KIND_HELP[kind]}
              </span>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-foreground-secondary">
                Email (optional)
              </span>
              <Input
                type="email"
                value={email}
                placeholder="name@example.com"
                disabled={creating}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <div>
              <Button
                type="button"
                size="sm"
                disabled={creating}
                status={creating ? "pending" : undefined}
                onClick={() => void createInvite()}
              >
                Create invite link
              </Button>
            </div>

            {created ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Input
                    aria-label="Invite link"
                    readOnly
                    value={created.inviteUrl}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void copyLink()}
                  >
                    Copy
                  </Button>
                </div>
                <p className="text-xs text-foreground-tertiary">
                  Copy it now. For security this link is shown once; it works
                  for one person and expires in 14 days.
                </p>
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  );
}

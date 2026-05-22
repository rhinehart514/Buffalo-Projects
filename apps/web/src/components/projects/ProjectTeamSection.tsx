"use client";

import { m, AnimatePresence } from "framer-motion";
import { ChevronDown, Clock, Plus, X } from "lucide-react";
import { useState, useMemo, useEffect } from "react";

import { InviteForm } from "./InviteForm";
import { TeamRolePicker, ROLES } from "./TeamRolePicker";

import { Badge, Button, Card, CardMeta, Surface } from "@/components/ui-next";
import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import type {
  ProjectRole,
  ProjectCollaborator,
  ProjectInvite,
} from "@/types/accelerator";

interface BuilderProfile {
  uid: string;
  name: string;
  handle: string;
  avatarUrl: string | null;
  oneLiner: string | null;
}

interface TeamMember {
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string;
  role: ProjectRole;
  isOwner?: boolean;
}

interface ProjectTeamSectionProps {
  projectId: string;
  projectTitle: string;
  owner: {
    id: string;
    name: string;
    avatarUrl?: string;
  };
  collaborators: ProjectCollaborator[];
  pendingInvites: ProjectInvite[];
  openRoles: ProjectRole[];
  onOpenRolesChange?: (roles: ProjectRole[]) => void;
  onInviteCancel?: (inviteId: string) => void;
  onRemoveCollaborator?: (builderId: string) => void;
  isOwner?: boolean;
  className?: string;
}

function getRoleLabel(role: ProjectRole): string {
  return ROLES.find((r) => r.value === role)?.label ?? role;
}

function MemberAvatar({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl?: string;
  size?: "sm" | "md";
}) {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sizeClasses = size === "sm" ? "size-8 text-xs" : "size-10 text-sm";

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={cn("rounded-full object-cover", sizeClasses)}
      />
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-full bg-muted font-medium text-foreground-secondary",
        sizeClasses,
      )}
    >
      {initials}
    </div>
  );
}

function MemberRow({
  member,
  showRemove = false,
  onRemove,
}: {
  member: TeamMember;
  showRemove?: boolean;
  onRemove?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-card px-3 py-2.5 transition-colors hover:bg-muted">
      <div className="flex items-center gap-3">
        <MemberAvatar name={member.name} avatarUrl={member.avatarUrl} />
        <div>
          <p className="text-sm font-medium text-foreground">
            {member.name}
            {member.isOwner && (
              <Badge
                variant="secondary"
                appearance="ghost"
                size="xs"
                className="ml-2"
              >
                Owner
              </Badge>
            )}
          </p>
          <p className="text-xs text-foreground-secondary">
            {getRoleLabel(member.role)}
          </p>
        </div>
      </div>
      {showRemove && !member.isOwner && (
        <Button
          type="button"
          onClick={onRemove}
          variant="ghost"
          size="icon-sm"
          className="text-foreground-secondary"
        >
          <X strokeWidth={1.5} />
        </Button>
      )}
    </div>
  );
}

function PendingInviteRow({
  invite,
  onCancel,
}: {
  invite: ProjectInvite;
  onCancel?: () => void;
}) {
  return (
    <Card
      variant="note"
      padding="xs"
      className="flex items-center justify-between gap-3 border-dashed"
    >
      <div className="flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-full bg-muted">
          <Clock
            size={18}
            strokeWidth={1.5}
            className="text-foreground-secondary"
          />
        </div>
        <div>
          <p className="text-sm text-foreground-secondary">
            {invite.inviteeEmail ?? "Invite link"}
          </p>
          <p className="text-xs text-foreground-secondary">
            {getRoleLabel(invite.role)} - pending
          </p>
        </div>
      </div>
      {onCancel && (
        <Button
          type="button"
          onClick={onCancel}
          variant="ghost"
          size="icon-sm"
          className="text-foreground-secondary"
        >
          <X strokeWidth={1.5} />
        </Button>
      )}
    </Card>
  );
}

export function ProjectTeamSection({
  projectId,
  projectTitle: _projectTitle,
  owner,
  collaborators,
  pendingInvites,
  openRoles,
  onOpenRolesChange,
  onInviteCancel,
  onRemoveCollaborator,
  isOwner = false,
  className,
}: ProjectTeamSectionProps) {
  const [showInvitePanel, setShowInvitePanel] = useState(false);
  const [inviteRole, setInviteRole] = useState<ProjectRole | null>(null);
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [collaboratorProfiles, setCollaboratorProfiles] = useState<
    Record<string, BuilderProfile>
  >({});

  // Fetch builder profiles for collaborators
  useEffect(() => {
    const collaboratorIds = collaborators.map((c) => c.builderId);
    if (collaboratorIds.length === 0) {
      setCollaboratorProfiles({});
      return;
    }

    let cancelled = false;

    async function fetchProfiles() {
      try {
        const res = await fetch("/api/builders/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uids: collaboratorIds }),
        });

        if (!res.ok || cancelled) {
          return;
        }

        const data = (await res.json()) as {
          builders: Record<string, BuilderProfile>;
        };
        if (!cancelled) {
          setCollaboratorProfiles(data.builders);
        }
      } catch {
        // Silently fail - will show fallback names
      }
    }

    void fetchProfiles();

    return () => {
      cancelled = true;
    };
  }, [collaborators]);

  // Combine owner and collaborators into team members list
  const teamMembers = useMemo<TeamMember[]>(() => {
    const members: TeamMember[] = [
      {
        id: owner.id,
        name: owner.name,
        avatarUrl: owner.avatarUrl,
        role: "lead",
        isOwner: true,
      },
    ];

    collaborators.forEach((collab) => {
      const profile = collaboratorProfiles[collab.builderId];
      members.push({
        id: collab.builderId,
        name: profile?.name ?? "Loading...",
        avatarUrl: profile?.avatarUrl ?? undefined,
        role: collab.role,
      });
    });

    return members;
  }, [owner, collaborators, collaboratorProfiles]);

  const handleStartInvite = (role: ProjectRole) => {
    setInviteRole(role);
    setShowInvitePanel(true);
  };

  return (
    <div className={className}>
      <Surface variant="panel" padding="lg" radius="lg">
        <div className="flex flex-col gap-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground">Team</h3>
            {isOwner && (
              <Button
                type="button"
                onClick={() => setShowInvitePanel(!showInvitePanel)}
                variant="ghost"
                size="sm"
                leftIcon={<Plus strokeWidth={1.5} />}
              >
                Invite
              </Button>
            )}
          </div>

          {/* Team members */}
          <div className="flex flex-col gap-1">
            {teamMembers.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                showRemove={isOwner}
                onRemove={() => onRemoveCollaborator?.(member.id)}
              />
            ))}
          </div>

          {/* Pending invites */}
          {pendingInvites.length > 0 && (
            <div className="flex flex-col gap-2">
              <CardMeta>Pending</CardMeta>
              {pendingInvites.map((invite) => (
                <PendingInviteRow
                  key={invite.id}
                  invite={invite}
                  onCancel={
                    isOwner ? () => onInviteCancel?.(invite.id) : undefined
                  }
                />
              ))}
            </div>
          )}

          {/* Open roles */}
          {isOwner && openRoles.length > 0 && (
            <div className="flex flex-col gap-3">
              <CardMeta>Looking for</CardMeta>
              <div className="flex flex-wrap gap-2">
                {openRoles.map((role) => (
                  <Button
                    key={role}
                    type="button"
                    onClick={() => handleStartInvite(role)}
                    variant="secondary"
                    size="sm"
                    leftIcon={<Plus strokeWidth={1.5} />}
                    className="border-dashed"
                  >
                    {getRoleLabel(role)}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Invite panel */}
          <AnimatePresence>
            {showInvitePanel && isOwner && (
              <m.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={ANIMATIONS.transition.butter}
                className="overflow-hidden"
              >
                <div className="flex flex-col gap-4 border-t border-border pt-4">
                  {/* Role selector */}
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-medium text-foreground-secondary">
                      What role are you looking for?
                    </label>
                    {showRolePicker || !inviteRole ? (
                      <TeamRolePicker
                        selectedRoles={inviteRole ? [inviteRole] : []}
                        onChange={(roles) => {
                          setInviteRole(roles[roles.length - 1] ?? null);
                          if (roles.length > 0) {
                            setShowRolePicker(false);
                          }
                        }}
                      />
                    ) : (
                      <Button
                        type="button"
                        onClick={() => setShowRolePicker(true)}
                        variant="secondary"
                        size="md"
                        className="w-full justify-between"
                        rightIcon={<ChevronDown strokeWidth={1.5} />}
                      >
                        {getRoleLabel(inviteRole)}
                      </Button>
                    )}
                  </div>

                  {/* Invite form */}
                  {inviteRole && (
                    <InviteForm
                      projectId={projectId}
                      role={inviteRole}
                      onInviteSent={() => {
                        setShowInvitePanel(false);
                        setInviteRole(null);
                      }}
                    />
                  )}

                  {/* Edit open roles */}
                  {onOpenRolesChange && (
                    <div className="flex flex-col gap-2 border-t border-border pt-4">
                      <label className="text-xs font-medium text-foreground-secondary">
                        Open roles (shown on project page)
                      </label>
                      <TeamRolePicker
                        selectedRoles={openRoles}
                        onChange={onOpenRolesChange}
                      />
                    </div>
                  )}
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </Surface>
    </div>
  );
}

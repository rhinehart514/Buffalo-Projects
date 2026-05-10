"use client";

import { m, AnimatePresence } from "framer-motion";
import { ChevronDown, Clock, Plus, X } from "lucide-react";
import { useState, useMemo, useEffect } from "react";

import { InviteForm } from "./InviteForm";
import { TeamRolePicker, ROLES } from "./TeamRolePicker";

import { GlassCard } from "@/components/ui-next";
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

  const sizeClasses = size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";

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
        "flex items-center justify-center rounded-full bg-glass-fill-elevated font-medium text-foreground-secondary",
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
    <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-glass-fill-elevated">
      <div className="flex items-center gap-3">
        <MemberAvatar name={member.name} avatarUrl={member.avatarUrl} />
        <div>
          <p className="text-sm font-medium text-foreground">
            {member.name}
            {member.isOwner && (
              <span className="ml-2 text-xs text-foreground-secondary">
                (Owner)
              </span>
            )}
          </p>
          <p className="text-xs text-foreground-secondary">
            {getRoleLabel(member.role)}
          </p>
        </div>
      </div>
      {showRemove && !member.isOwner && (
        <button
          type="button"
          onClick={onRemove}
          className="rounded-lg p-1.5 text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
        >
          <X size={14} strokeWidth={1.5} />
        </button>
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
    <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-glass-border px-3 py-2.5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-glass-fill-elevated">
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
            {getRoleLabel(invite.role)} - Pending
          </p>
        </div>
      </div>
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg p-1.5 text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
        >
          <X size={14} strokeWidth={1.5} />
        </button>
      )}
    </div>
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
      <GlassCard variant="default" size="lg" animated={false}>
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground">Team</h3>
            {isOwner && (
              <button
                type="button"
                onClick={() => setShowInvitePanel(!showInvitePanel)}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5",
                  "text-sm text-primary transition-colors hover:bg-primary/10",
                )}
              >
                <Plus size={14} strokeWidth={1.5} />
                Invite
              </button>
            )}
          </div>

          {/* Team members */}
          <div className="space-y-1">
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
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-foreground-secondary">
                Pending
              </p>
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
            <div className="space-y-3">
              <p className="text-xs font-medium uppercase tracking-wider text-foreground-secondary">
                Looking for
              </p>
              <div className="flex flex-wrap gap-2">
                {openRoles.map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleStartInvite(role)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3 py-1.5",
                      "border border-dashed border-primary/30 bg-primary/5",
                      "text-sm text-primary transition-colors",
                      "hover:border-primary/50 hover:bg-primary/10",
                    )}
                  >
                    <Plus size={12} strokeWidth={1.5} />
                    {getRoleLabel(role)}
                  </button>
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
                <div className="space-y-4 border-t border-glass-border pt-4">
                  {/* Role selector */}
                  <div className="space-y-2">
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
                      <button
                        type="button"
                        onClick={() => setShowRolePicker(true)}
                        className={cn(
                          "flex items-center justify-between w-full rounded-xl px-4 py-2.5",
                          "border border-glass-border bg-glass-fill",
                          "text-sm text-foreground transition-colors hover:bg-glass-fill-elevated",
                        )}
                      >
                        {getRoleLabel(inviteRole)}
                        <ChevronDown
                          size={16}
                          strokeWidth={1.5}
                          className="text-foreground-secondary"
                        />
                      </button>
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
                    <div className="space-y-2 border-t border-divider pt-4">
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
      </GlassCard>
    </div>
  );
}

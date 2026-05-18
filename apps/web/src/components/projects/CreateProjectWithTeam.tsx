"use client";

import { m, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState, useCallback } from "react";
import { toast } from "sonner";

import { InviteForm } from "./InviteForm";
import { TeamRolePicker, ROLES } from "./TeamRolePicker";

import { Button, Input, Textarea } from "@/components/ui-next";
import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import type { Project, ProjectRole } from "@/types/accelerator";

type Step = "info" | "team";

interface CreateProjectWithTeamProps {
  onCreated: (project: Project) => void;
  onCancel: () => void;
}

export function CreateProjectWithTeam({
  onCreated,
  onCancel,
}: CreateProjectWithTeamProps) {
  const [step, setStep] = useState<Step>("info");
  const [submitting, setSubmitting] = useState(false);

  // Project info
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  // Team info
  const [selectedRoles, setSelectedRoles] = useState<ProjectRole[]>([]);
  const [createdProject, setCreatedProject] = useState<Project | null>(null);
  const [invitingRole, setInvitingRole] = useState<ProjectRole | null>(null);

  const canProceedToTeam = title.trim().length > 0;

  const handleCreateProject = useCallback(async () => {
    if (!title.trim()) {
      toast.error("Project title is required");
      return;
    }

    setSubmitting(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("You need to be signed in");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/projects", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          // Include open roles if any selected
          ...(selectedRoles.length > 0 && { openRoles: selectedRoles }),
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(data.error ?? "Failed to create project");
        return;
      }

      const { project } = (await res.json()) as { project: Project };
      setCreatedProject(project);
      toast.success("Project created!");

      // If no roles selected, complete immediately
      if (selectedRoles.length === 0) {
        onCreated(project);
      }
    } catch (_err) {
      toast.error("Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }, [title, description, selectedRoles, onCreated]);

  const handleFinish = useCallback(() => {
    if (!createdProject) {
      return;
    }
    // Use the actual project from the API response (includes real builderId)
    onCreated(createdProject);
  }, [createdProject, onCreated]);

  return (
    <m.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden rounded-card border border-glass-border bg-surface-elevated p-6"
    >
      <AnimatePresence mode="wait">
        {step === "info" ? (
          <m.div
            key="info"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={ANIMATIONS.transition.butter}
            className="space-y-5"
          >
            <div>
              <h3 className="text-lg font-semibold text-foreground">
                New Project
              </h3>
              <p className="text-sm text-foreground-secondary">
                What are you building?
              </p>
            </div>

            <div className="space-y-4">
              <Input
                label="Project name"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="My awesome project"
                autoFocus
                className="border-glass-border bg-surface-elevated"
              />

              <Textarea
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What problem does it solve? (optional)"
                rows={3}
                className="border-glass-border bg-surface-elevated"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={onCancel}
                className="text-sm text-foreground-secondary transition-colors hover:text-foreground"
              >
                Cancel
              </button>
              <Button
                variant="primary"
                size="md"
                rightIcon={<ChevronRight size={16} strokeWidth={1.5} />}
                onClick={() => setStep("team")}
                disabled={!canProceedToTeam}
              >
                Next: Team
              </Button>
            </div>
          </m.div>
        ) : (
          <m.div
            key="team"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={ANIMATIONS.transition.butter}
            className="space-y-5"
          >
            <div>
              <h3 className="text-lg font-semibold text-foreground">
                Who&apos;s on your team?
              </h3>
              <p className="text-sm text-foreground-secondary">
                Select roles you need or skip to create solo
              </p>
            </div>

            <TeamRolePicker
              selectedRoles={selectedRoles}
              onChange={setSelectedRoles}
              disabled={submitting}
            />

            {/* Invite section for selected roles */}
            {createdProject && selectedRoles.length > 0 && (
              <div className="space-y-4 border-t border-glass-border pt-4">
                <p className="text-sm text-foreground-secondary">
                  Invite teammates now or later
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedRoles.map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() =>
                        setInvitingRole(invitingRole === role ? null : role)
                      }
                      className={cn(
                        "rounded-full px-3 py-1.5 text-sm transition-colors",
                        invitingRole === role
                          ? "bg-primary text-primary-foreground"
                          : "border border-glass-border text-foreground-secondary hover:bg-surface-elevated",
                      )}
                    >
                      {ROLES.find((r) => r.value === role)?.label}
                    </button>
                  ))}
                </div>

                <AnimatePresence>
                  {invitingRole && (
                    <m.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <InviteForm
                        projectId={createdProject.id}
                        role={invitingRole}
                      />
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  if (createdProject) {
                    // Already created, just go back to edit
                    setStep("info");
                  } else {
                    setStep("info");
                  }
                }}
                className="flex items-center gap-1 text-sm text-foreground-secondary transition-colors hover:text-foreground"
              >
                <ChevronLeft size={16} strokeWidth={1.5} />
                Back
              </button>

              {createdProject ? (
                <Button variant="primary" size="md" onClick={handleFinish}>
                  Done
                </Button>
              ) : (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRoles([]);
                      void handleCreateProject();
                    }}
                    disabled={submitting}
                    className="text-sm text-foreground-secondary transition-colors hover:text-foreground"
                  >
                    Skip, create solo
                  </button>
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => void handleCreateProject()}
                    isLoading={submitting}
                    disabled={submitting}
                  >
                    {selectedRoles.length > 0
                      ? "Create & Invite"
                      : "Create Project"}
                  </Button>
                </div>
              )}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </m.div>
  );
}

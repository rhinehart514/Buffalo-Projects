import { formatDistanceToNow } from "date-fns";
import { motion, useReducedMotion } from "framer-motion";
import { Copy, Users, ClipboardList, Clock, AlertTriangle } from "lucide-react";
import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AppHeader } from "@/components/common/AppHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { staggerContainer, staggerItem } from "@/lib/motion";
import { useGroupStore } from "@/stores/groupStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

export default function Groups() {
  const shouldReduceMotion = useReducedMotion();
  const {
    groups,
    loadGroups,
    createGroup,
    joinGroup,
    loading,
    error,
    clearError,
  } = useGroupStore();
  const { workspaces, loadWorkspaces } = useWorkspaceStore();

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [groupSemester, setGroupSemester] = useState("");
  const [groupInstitution, setGroupInstitution] = useState("");
  const [creatingGroup, setCreatingGroup] = useState(false);

  useEffect(() => {
    void loadGroups();
    void loadWorkspaces();
  }, [loadGroups, loadWorkspaces]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const totalMembers = useMemo(
    () => groups.reduce((count, group) => count + group.members.length, 0),
    [groups],
  );

  const handleCreateGroup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (creatingGroup) {
      return;
    }

    const trimmedName = groupName.trim();
    if (!trimmedName) {
      toast.error("Name your class or group first.");
      return;
    }

    setCreatingGroup(true);
    try {
      const group = await createGroup({
        name: trimmedName,
        ...(groupDescription.trim()
          ? { description: groupDescription.trim() }
          : {}),
        ...(groupSemester.trim() ? { semester: groupSemester.trim() } : {}),
        ...(groupInstitution.trim()
          ? { institution: groupInstitution.trim() }
          : {}),
      });
      toast.success(
        `Group ${group.name} created. Share code ${group.code} to invite students.`,
      );
      setGroupName("");
      setGroupDescription("");
      setGroupSemester("");
      setGroupInstitution("");
      setCreateDialogOpen(false);
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Copied ${code}`);
    } catch {
      toast.error("Unable to copy right now. Try manually.");
    }
  };

  const handleAttachWorkspace = async (
    groupCode: string,
    workspaceCode: string,
  ) => {
    const workspace = workspaces.find((entry) => entry.code === workspaceCode);
    if (!workspace) {
      toast.error("Workspace not found locally. Open it once and try again.");
      return;
    }

    const membership = await joinGroup(groupCode, {
      workspaceCode: workspace.code,
      projectName: workspace.projectName,
      ...(workspace.creator ? { participantName: workspace.creator } : {}),
      joinedAt: new Date().toISOString(),
      lastActivity: workspace.lastModified,
      status: "active",
    });

    if (membership) {
      toast.success(`${workspace.projectName} linked to ${membership.name}.`);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppHeader
        title="Group dashboards"
        subtitle="Create cohorts, track workspace progress, and export snapshots when grades are due."
        actions={
          <Button
            onClick={() => setCreateDialogOpen(true)}
            className="rounded-full px-4 text-sm"
          >
            Create a group
          </Button>
        }
      />

      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="sm:max-w-xl border-white/10 bg-[#0b0d0f]/95">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-foreground">
              New class or cohort
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              void handleCreateGroup(e);
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                Name
              </label>
              <Input
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
                placeholder="ENTR 201 – Fall Studio"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                Description (optional)
              </label>
              <Textarea
                value={groupDescription}
                onChange={(event) => setGroupDescription(event.target.value)}
                placeholder="Weekly deliverables covering customer discovery, MVP scope, and demo day prep."
                rows={3}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  Semester
                </label>
                <Input
                  value={groupSemester}
                  onChange={(event) => setGroupSemester(event.target.value)}
                  placeholder="Fall 2025"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  Institution (optional)
                </label>
                <Input
                  value={groupInstitution}
                  onChange={(event) => setGroupInstitution(event.target.value)}
                  placeholder="University at Buffalo"
                />
              </div>
            </div>
            <DialogFooter className="flex items-center justify-between pt-4">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setCreateDialogOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={creatingGroup}
                className="rounded-full px-4 text-sm"
              >
                {creatingGroup ? "Creating…" : "Create group"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <main className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-12 sm:px-6 lg:px-8">
        {loading && (
          <Card
            variant="light"
            className="border-primary/30 bg-primary/10 text-primary-foreground"
          >
            <CardContent className="flex items-center gap-3 py-4 text-sm">
              <Clock className="h-4 w-4" />
              Syncing latest group activity…
            </CardContent>
          </Card>
        )}
        <motion.section
          className="grid gap-4 sm:grid-cols-3"
          {...(!shouldReduceMotion ? { initial: "hidden" as const } : {})}
          {...(!shouldReduceMotion ? { animate: "show" as const } : {})}
          {...(!shouldReduceMotion ? { variants: staggerContainer } : {})}
        >
          <motion.div
            {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
          >
            <Card variant="light" className="border-white/10 bg-white/5">
              <CardHeader className="flex items-center justify-between pb-2">
                <CardTitle className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  Active groups
                </CardTitle>
                <Badge
                  variant="outline"
                  className="rounded-full border-white/20 text-xs"
                >
                  <ClipboardList className="mr-1 h-3 w-3" />
                  {groups.length}
                </Badge>
              </CardHeader>
              <CardContent>
                <p className="font-display text-3xl text-foreground">
                  {groups.length}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Cohorts tracking Buffalo Projects this term.
                </p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
          >
            <Card variant="light" className="border-white/10 bg-white/5">
              <CardHeader className="flex items-center justify-between pb-2">
                <CardTitle className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  Linked workspaces
                </CardTitle>
                <Badge
                  variant="outline"
                  className="rounded-full border-white/20 text-xs"
                >
                  <Users className="mr-1 h-3 w-3" />
                  {totalMembers}
                </Badge>
              </CardHeader>
              <CardContent>
                <p className="font-display text-3xl text-foreground">
                  {totalMembers}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Teams updating canvases, journals, and pivots.
                </p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
          >
            <Card variant="light" className="border-white/10 bg-white/5">
              <CardHeader className="flex items-center justify-between pb-2">
                <CardTitle className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  Workspace sync
                </CardTitle>
                <Badge
                  variant="outline"
                  className="rounded-full border-white/20 text-xs"
                >
                  <Clock className="mr-1 h-3 w-3" />
                  Real-time
                </Badge>
              </CardHeader>
              <CardContent>
                <p className="font-display text-3xl text-foreground">
                  {groups.some((group) => group.members.length === 0)
                    ? "Warming up"
                    : "On track"}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Students see updates instantly; offline work syncs once they
                  sign in.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </motion.section>

        {groups.length === 0 ? (
          <Card
            variant="light"
            className="flex flex-col items-center justify-center gap-4 py-20 text-center"
          >
            <AlertTriangle className="h-10 w-10 text-primary" />
            <div className="space-y-2">
              <h2 className="font-display text-2xl text-foreground">
                No groups yet
              </h2>
              <p className="text-sm text-muted-foreground">
                Spin up your first class or studio cohort to generate a
                shareable group code.
              </p>
            </div>
            <Button
              onClick={() => setCreateDialogOpen(true)}
              className="rounded-full px-4 text-sm"
            >
              Create your first group
            </Button>
          </Card>
        ) : (
          <motion.section
            className="space-y-6"
            {...(!shouldReduceMotion ? { initial: "hidden" as const } : {})}
            {...(!shouldReduceMotion ? { animate: "show" as const } : {})}
            {...(!shouldReduceMotion ? { variants: staggerContainer } : {})}
          >
            {groups.map((group) => (
              <motion.div
                key={group.code}
                {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
              >
                <Card variant="light" className="border-white/10 bg-white/5">
                  <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-2">
                      <CardTitle className="text-lg text-foreground">
                        {group.name}
                      </CardTitle>
                      <CardDescription className="text-sm text-muted-foreground">
                        {group.description ||
                          "Share updates, collect deliverables, and monitor pivots across your class."}
                      </CardDescription>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {group.semester && (
                          <Badge
                            variant="outline"
                            className="rounded-full border-white/20"
                          >
                            {group.semester}
                          </Badge>
                        )}
                        {group.institution && (
                          <Badge
                            variant="outline"
                            className="rounded-full border-white/20"
                          >
                            {group.institution}
                          </Badge>
                        )}
                        <Badge
                          variant="secondary"
                          className="rounded-full bg-white/10"
                        >
                          {group.members.length} member
                          {group.members.length === 1 ? "" : "s"}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          void handleCopyCode(group.code);
                        }}
                        className="rounded-full border-white/20 px-4 text-xs uppercase tracking-[0.24em]"
                      >
                        <Copy className="mr-2 h-4 w-4" />
                        {group.code}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {group.members.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-muted-foreground">
                        No linked workspaces yet. Share the code above or attach
                        one of your existing workspaces.
                        {workspaces.length > 0 && (
                          <div className="mt-4 flex flex-wrap justify-center gap-2">
                            {workspaces.map((workspace) => (
                              <Button
                                key={workspace.code}
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  void handleAttachWorkspace(
                                    group.code,
                                    workspace.code,
                                  );
                                }}
                                className="rounded-full border border-white/10 px-3 text-xs"
                              >
                                Attach {workspace.projectName}
                              </Button>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {group.members.map((member) => (
                          <div
                            key={member.workspaceCode}
                            className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="font-medium text-foreground">
                                {member.projectName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Updated{" "}
                                {formatDistanceToNow(
                                  new Date(member.lastActivity),
                                  { addSuffix: true },
                                )}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="outline"
                                className="rounded-full border-white/20 text-xs"
                              >
                                {member.status === "active"
                                  ? "On track"
                                  : member.status}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  window.open(
                                    `/workspace/${member.workspaceCode}`,
                                    "_blank",
                                  )
                                }
                                className="rounded-full px-3 text-xs"
                              >
                                View workspace
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <Separator className="border-white/10" />
                    <div className="flex flex-col gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                      <span>
                        Created{" "}
                        {formatDistanceToNow(new Date(group.createdAt), {
                          addSuffix: true,
                        })}
                      </span>
                      <span>
                        Updated{" "}
                        {formatDistanceToNow(new Date(group.updatedAt), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.section>
        )}
      </main>
    </div>
  );
}

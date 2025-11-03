import { format } from "date-fns";
import { motion, useReducedMotion } from "framer-motion";
import {
  ClipboardList,
  Plus,
  Search,
  FolderOpen,
  Clock,
  Share2,
} from "lucide-react";
import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { staggerContainer, staggerItem } from "@/lib/motion";
import { useAuthStore } from "@/stores/authStore";
import { useGroupStore } from "@/stores/groupStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { workspaces, loadWorkspaces, createWorkspace, assignClassCode } =
    useWorkspaceStore();
  const { joinGroup, pendingGroupCode, setPendingGroupCode } = useGroupStore();
  const shouldReduceMotion = useReducedMotion();

  const [searchQuery, setSearchQuery] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [joinDialogOpen, setJoinDialogOpen] = useState(false);
  const [joinWorkspaceCode, setJoinWorkspaceCode] = useState("");
  const [joinClassCode, setJoinClassCode] = useState("");
  const [isJoiningGroup, setIsJoiningGroup] = useState(false);

  useEffect(() => {
    void loadWorkspaces();
  }, [loadWorkspaces]);

  useEffect(() => {
    if (pendingGroupCode) {
      setJoinClassCode(pendingGroupCode);
      setJoinDialogOpen(true);
    }
  }, [pendingGroupCode]);

  useEffect(() => {
    if (workspaces.length === 1 && !joinWorkspaceCode) {
      const first = workspaces[0];
      if (first) {
        setJoinWorkspaceCode(first.code);
      }
    }
  }, [workspaces, joinWorkspaceCode]);

  const handleCreateProject = async () => {
    setIsCreating(true);
    try {
      const workspace = await createWorkspace({
        projectName: "Untitled Project",
        description: "",
      });
      void navigate(`/workspace/${workspace.code}`);
    } finally {
      setIsCreating(false);
    }
  };

  const handleOpenJoinDialog = () => {
    setJoinDialogOpen(true);
  };

  const handleJoinGroupSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isJoiningGroup) {
      return;
    }

    const normalizedCode = joinClassCode.trim().toUpperCase();
    if (!normalizedCode) {
      toast.error("Enter a group code to continue.");
      return;
    }

    const workspace = workspaces.find(
      (entry) => entry.code === joinWorkspaceCode,
    );
    if (!workspace) {
      toast.error("Select a workspace to attach to the class.");
      return;
    }

    setIsJoiningGroup(true);
    try {
      const membership = await joinGroup(normalizedCode, {
        workspaceCode: workspace.code,
        projectName: workspace.projectName,
        ...(workspace.creator ? { participantName: workspace.creator } : {}),
        joinedAt: new Date().toISOString(),
        lastActivity: workspace.lastModified,
        status: "active",
      });

      if (membership) {
        assignClassCode(workspace.code, normalizedCode);
        setPendingGroupCode(null);
        toast.success(`${workspace.projectName} joined ${membership.name}.`);
        setJoinDialogOpen(false);
      } else {
        toast.error(
          "We couldn’t find that group code yet. Double-check with your instructor.",
        );
      }
    } finally {
      setIsJoiningGroup(false);
    }
  };

  const filteredWorkspaces = useMemo(
    () =>
      workspaces.filter(
        (ws) =>
          ws.projectName.toLowerCase().includes(searchQuery.toLowerCase()) ||
          ws.description?.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    [searchQuery, workspaces],
  );

  const activeCount = filteredWorkspaces.length;
  const publicCount = filteredWorkspaces.filter((ws) => ws.isPublic).length;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        title="Workspace hub"
        subtitle={`Welcome back, ${user?.firstName || user?.email}`}
        actions={
          <Button
            onClick={() => {
              void handleCreateProject();
            }}
            disabled={isCreating}
            className="rounded-full px-4 text-sm"
          >
            <Plus className="mr-2 h-4 w-4" />
            {isCreating ? "Creating…" : "New workspace"}
          </Button>
        }
      />

      <Dialog
        open={joinDialogOpen}
        onOpenChange={(open) => {
          setJoinDialogOpen(open);
          if (!open) {
            setPendingGroupCode(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md border-white/10 bg-[#0b0d0f]/95">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-foreground">
              Join a class or cohort
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              void handleJoinGroupSubmit(e);
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                Class or group code
              </Label>
              <Input
                value={joinClassCode}
                onChange={(event) =>
                  setJoinClassCode(event.target.value.toUpperCase())
                }
                placeholder="BUF-GRP-1234"
                className="uppercase tracking-[0.28em]"
              />
            </div>

            {workspaces.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 px-3 py-4 text-xs text-muted-foreground">
                Create a workspace first, then return here to link it to your
                class.
              </div>
            ) : (
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                  Workspace
                </Label>
                <Select
                  value={joinWorkspaceCode}
                  onValueChange={(value) => setJoinWorkspaceCode(value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select workspace" />
                  </SelectTrigger>
                  <SelectContent>
                    {workspaces.map((workspace) => (
                      <SelectItem key={workspace.code} value={workspace.code}>
                        {workspace.projectName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <DialogFooter className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setJoinDialogOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isJoiningGroup || workspaces.length === 0}
                className="rounded-full px-4 text-sm"
              >
                {isJoiningGroup ? "Joining…" : "Join group"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <motion.main
        className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-12 sm:px-6 lg:px-8"
        {...(!shouldReduceMotion ? { initial: "hidden" as const } : {})}
        {...(!shouldReduceMotion ? { animate: "show" as const } : {})}
        {...(!shouldReduceMotion ? { variants: staggerContainer } : {})}
      >
        <motion.section
          className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
          {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
        >
          <motion.div
            {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
          >
            <Card variant="light" className="flex flex-col gap-6">
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search your workspaces"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="h-12 rounded-full pl-12"
                />
              </div>
              <div className="grid gap-4 text-sm text-muted-foreground sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                    Active workspaces
                  </p>
                  <p className="mt-2 font-display text-2xl text-foreground">
                    {activeCount}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Track canvases, interviews, and AI notes in one place.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                    Published
                  </p>
                  <p className="mt-2 font-display text-2xl text-foreground">
                    {publicCount}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Shareable Buffalo Projects available to the community.
                  </p>
                </div>
              </div>
            </Card>
          </motion.div>

          <motion.div
            {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
          >
            <Card variant="light" className="flex flex-col gap-4">
              <CardHeader className="space-y-2 pb-0">
                <CardTitle className="text-lg text-foreground">
                  Quick actions
                </CardTitle>
                <CardDescription className="text-muted-foreground">
                  Speed up your weekly sprint rituals.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  variant="ghost"
                  className="w-full justify-start rounded-xl border border-white/10 bg-white/5 text-sm text-foreground hover:border-white/20"
                  onClick={() => {
                    void handleCreateProject();
                  }}
                  disabled={isCreating}
                >
                  <Plus className="mr-3 h-4 w-4" />
                  Start a fresh workspace
                </Button>
                <Button
                  variant="ghost"
                  className="w-full justify-start rounded-xl border border-white/10 bg-white/5 text-sm text-foreground hover:border-white/20"
                  onClick={() => {
                    if (workspaces.length > 0) {
                      const first = workspaces[0];
                      if (first) {
                        setJoinWorkspaceCode(first.code);
                      }
                    }
                    handleOpenJoinDialog();
                  }}
                >
                  <ClipboardList className="mr-3 h-4 w-4" />
                  Join with class code
                </Button>
                <Button
                  variant="ghost"
                  className="w-full justify-start rounded-xl border border-white/10 bg-white/5 text-sm text-foreground hover:border-white/20"
                  onClick={() => {
                    void navigate("/resources");
                  }}
                >
                  <Share2 className="mr-3 h-4 w-4" />
                  Browse resource hub
                </Button>
                <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-muted-foreground">
                  <p className="flex items-center gap-2 text-foreground">
                    <Clock className="h-4 w-4 text-primary" />
                    Weekly reminder
                  </p>
                  <p className="mt-2 leading-relaxed">
                    Schedule your Friday public update so Buffalo&apos;s
                    community can follow your momentum.
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </motion.section>

        {filteredWorkspaces.length === 0 ? (
          <motion.div
            {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
          >
            <Card
              variant="light"
              className="flex flex-col items-center justify-center gap-4 py-16 text-center"
            >
              <FolderOpen className="h-12 w-12 text-muted-foreground" />
              <div className="space-y-2">
                <h3 className="font-display text-2xl text-foreground">
                  No workspaces yet
                </h3>
                <p className="text-sm text-muted-foreground">
                  Create your first workspace to start documenting your idea.
                </p>
              </div>
              <Button
                onClick={() => {
                  void handleCreateProject();
                }}
                disabled={isCreating}
                className="rounded-full px-4"
              >
                <Plus className="mr-2 h-4 w-4" />
                Create workspace
              </Button>
            </Card>
          </motion.div>
        ) : (
          <motion.section
            className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3"
            {...(!shouldReduceMotion ? { variants: staggerContainer } : {})}
          >
            {filteredWorkspaces.map((workspace) => (
              <motion.div
                key={workspace.code}
                {...(!shouldReduceMotion ? { variants: staggerItem } : {})}
              >
                <Card
                  variant="interactive"
                  onClick={() => {
                    void navigate(`/workspace/${workspace.code}`);
                  }}
                  className="group h-full"
                >
                  <CardHeader className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="line-clamp-1 text-lg text-foreground group-hover:text-primary transition-colors">
                          {workspace.projectName}
                        </CardTitle>
                        <CardDescription className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                          {workspace.code}
                        </CardDescription>
                      </div>
                      {workspace.isPublic && (
                        <Badge
                          variant="secondary"
                          className="rounded-full bg-primary/20 text-primary-foreground"
                        >
                          Public
                        </Badge>
                      )}
                    </div>
                    <p className="line-clamp-3 text-sm text-muted-foreground">
                      {workspace.description ||
                        "No description yet – jot down what you’re exploring."}
                    </p>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between border-t border-white/10 pt-4 text-xs text-muted-foreground">
                    <span>
                      Updated{" "}
                      {format(new Date(workspace.lastModified), "MMM d, yyyy")}
                    </span>
                    {workspace.pivots && workspace.pivots.length > 0 && (
                      <Badge
                        variant="outline"
                        className="rounded-full border-white/20 text-xs text-muted-foreground"
                      >
                        {workspace.pivots.length} pivot
                        {workspace.pivots.length !== 1 ? "s" : ""}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.section>
        )}
      </motion.main>
    </div>
  );
}

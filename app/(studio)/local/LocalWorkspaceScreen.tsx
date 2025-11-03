"use client";

import { formatDistanceToNow } from "date-fns";
import { ArrowRight, FolderOpen, PlusCircle, RefreshCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { localWorkspaceService } from "@/services/localWorkspaceService";
import type { Workspace } from "@/types";

export function LocalWorkspaceScreen() {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);

  const loadWorkspaces = useCallback(() => {
    try {
      const results = localWorkspaceService.getWorkspaces();
      setWorkspaces(results);
    } catch (error) {
      toast.error("Unable to read local workspaces");
      console.error("Local workspace load failed", error);
    }
  }, []);

  useEffect(() => {
    loadWorkspaces();
  }, [loadWorkspaces]);

  const handleCreateWorkspace = () => {
    try {
      const workspace = localWorkspaceService.createWorkspace({
        projectName: "Untitled Project",
        description: "",
      });
      toast.success("Local project created");
      loadWorkspaces();
      router.push(`/project/${workspace.code}`);
    } catch (error) {
      toast.error("Could not create a local project");
      console.error("Local workspace create failed", error);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-16 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
            Offline mode
          </p>
          <h1 className="font-display text-3xl text-foreground sm:text-4xl">
            Local studio
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            Capture ideas, pivots, and project updates without Firebase. These
            workspaces stay on this device until you sign in, then they sync to
            your account.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full px-4"
            onClick={() => {
              loadWorkspaces();
              toast.info("Local workspace list refreshed");
            }}
          >
            <RefreshCcw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
          <Button
            size="sm"
            className="rounded-full px-4"
            onClick={handleCreateWorkspace}
          >
            <PlusCircle className="mr-2 h-4 w-4" />
            New local project
          </Button>
        </div>
      </header>

      {workspaces.length === 0 ? (
        <Card className="border-dashed border-white/10 bg-white/5 py-16 text-center text-sm text-muted-foreground">
          <CardContent className="space-y-4">
            <FolderOpen className="mx-auto h-10 w-10 text-primary" />
            <p>You do not have any local workspaces yet.</p>
            <p className="text-xs">
              Create one now or sign in to access your synced Buffalo Projects
              studio.
            </p>
            <div className="flex items-center justify-center gap-3">
              <Button
                variant="default"
                className="rounded-full px-4"
                onClick={handleCreateWorkspace}
              >
                Create local project
              </Button>
              <Button
                variant="ghost"
                className="rounded-full px-4 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  router.push("/signin?redirect=/studio");
                }}
              >
                Sign in
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {workspaces.map((workspace) => {
            const lastSavedLabel = workspace.lastModified
              ? formatDistanceToNow(new Date(workspace.lastModified), {
                  addSuffix: true,
                })
              : "Just now";

            return (
              <Card
                key={workspace.code}
                variant="interactive"
                className="flex h-full flex-col justify-between p-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    router.push(`/project/${workspace.code}`);
                  }}
                  className="flex flex-1 flex-col items-start gap-4 p-6 text-left transition hover:bg-white/5"
                >
                  <CardHeader className="w-full space-y-2 p-0">
                    <Badge
                      variant="outline"
                      className="w-fit rounded-full text-xs"
                    >
                      Local draft
                    </Badge>
                    <CardTitle className="text-xl text-foreground">
                      {workspace.projectName || "Untitled project"}
                    </CardTitle>
                    <CardDescription className="text-sm leading-6 text-muted-foreground">
                      {workspace.description ||
                        workspace.projectDescription ||
                        "Keep building. Publish to share with mentors when you connect Buffalo Projects to Firebase."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex w-full items-center justify-between p-0 text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
                    <span>Last saved {lastSavedLabel}</span>
                    <span className="inline-flex items-center gap-2 text-primary">
                      Open
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </CardContent>
                </button>
              </Card>
            );
          })}
        </section>
      )}
    </div>
  );
}

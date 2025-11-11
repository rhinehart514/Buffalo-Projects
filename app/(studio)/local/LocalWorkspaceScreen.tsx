"use client";

import { formatDistanceToNow } from "date-fns";
import { m } from "framer-motion";
import { ArrowRight, PlusCircle, RefreshCcw, Folder } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/unified";
import { Button } from "@/components/unified";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/unified";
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
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-20 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-4 py-1.5">
            <span className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
              Offline mode
            </span>
          </div>
          <h1 className="font-display text-5xl text-foreground tracking-tight">
            Local studio
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Build offline, sync when ready. Your workspaces stay on this device
            until you sign in.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="md"
            className="flex items-center gap-2 rounded-full px-5"
            onClick={() => {
              loadWorkspaces();
              toast.info("Workspace list refreshed");
            }}
          >
            <RefreshCcw className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">Refresh</span>
          </Button>
          <Button
            size="md"
            className="flex items-center gap-2 rounded-full px-6"
            onClick={handleCreateWorkspace}
          >
            <PlusCircle className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">New project</span>
          </Button>
        </div>
      </header>

      {workspaces.length === 0 ? (
        <Card className="border-dashed border-white/10 bg-white/[0.02] py-20 text-center">
          <CardContent className="space-y-8">
            <m.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Folder className="mx-auto h-14 w-14 text-blue-400" />
            </m.div>
            <div className="space-y-3">
              <h3 className="text-2xl font-semibold text-foreground">
                Your first project starts here
              </h3>
              <p className="mx-auto max-w-md text-base leading-relaxed text-muted-foreground">
                Start building now. When you sign in, everything syncs
                automatically to your account.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Button
                size="lg"
                className="flex items-center gap-2 rounded-full px-8"
                onClick={handleCreateWorkspace}
              >
                <PlusCircle className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">Start building</span>
              </Button>
              <Button
                variant="ghost"
                size="lg"
                className="rounded-full px-8"
                onClick={() => {
                  router.push("/signin?redirect=/profile");
                }}
              >
                <span className="whitespace-nowrap">Sign in to sync</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <section className="grid gap-6 md:grid-cols-2">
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
                className="group flex h-full flex-col justify-between p-0 transition-all duration-200"
              >
                <button
                  type="button"
                  onClick={() => {
                    router.push(`/project/${workspace.code}`);
                  }}
                  className="flex flex-1 flex-col items-start gap-5 p-6 text-left transition-colors group-hover:bg-white/[0.03]"
                >
                  <CardHeader className="w-full space-y-3 p-0">
                    <Badge
                      variant="secondary"
                      className="w-fit rounded-full text-xs"
                    >
                      Local draft
                    </Badge>
                    <CardTitle className="text-2xl text-foreground">
                      {workspace.projectName || "Untitled project"}
                    </CardTitle>
                    <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                      {workspace.description ||
                        workspace.projectDescription ||
                        "Keep building. Sign in to sync and publish when ready."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex w-full items-center justify-between p-0 text-xs uppercase tracking-[0.24em] text-muted-foreground">
                    <span>Saved {lastSavedLabel}</span>
                    <span className="inline-flex items-center gap-2 text-blue-400 transition-colors group-hover:text-blue-300">
                      Open
                      <ArrowRight className="h-4 w-4" />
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

"use client";

import { PlusCircle, Star, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Badge, Button } from "@/components/unified";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/unified";
import { ImportDialog } from "@/components/import";
import type { ImportResult } from "@/services/importService";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { ProjectStage } from "@/types";

const myProjects = [
  {
    id: "permitbridge",
    title: "PermitBridge",
    oneLiner: "Unified municipal permit workflow for Buffalo builders.",
    stage: "WIP",
    updatedAt: "2h ago",
    asks: ["Pilot partner intro"],
    hasFeaturedEvidence: true,
  },
  {
    id: "heatwatch",
    title: "HeatWatch",
    oneLiner: "Smart sensors to prevent furnace failures for seniors.",
    stage: "Idea",
    updatedAt: "Yesterday",
    asks: ["Mentor for hardware sourcing"],
    hasFeaturedEvidence: false,
  },
];

export function StudioShelfScreen() {
  const router = useRouter();
  const [showImportDialog, setShowImportDialog] = useState(false);
  const createWorkspace = useWorkspaceStore((state) => state.createWorkspace);

  const handleImportComplete = async (result: ImportResult) => {
    try {
      // Map ImportResult stage to ProjectStage
      const mapToProjectStage = (stage: ImportResult["stage"]): ProjectStage | undefined => {
        if (!stage) return undefined;
        // ImportResult uses: "idea" | "building" | "testing" | "launched"
        // ProjectStage uses: "idea" | "research" | "planning" | "building" | "testing" | "launching" | "scaling"
        // Map directly where possible
        if (stage === "launched") return "launching"; // Map "launched" to "launching"
        return stage as ProjectStage; // "idea", "building", "testing" map directly
      };

      // Create workspace with imported data
      const workspace = await createWorkspace({
        projectName: result.projectName,
        description: result.description || "",
        stage: mapToProjectStage(result.stage),
        tags: result.tags,
      });

      if (workspace?.code) {
        // Update workspace with imported BMC data and oneLiner
        // Merge imported data with existing empty canvas state
        workspace.bmcData = {
          ...workspace.bmcData,
          ...result.bmcData,
        };
        if (result.oneLiner) {
          workspace.oneLiner = result.oneLiner;
        }

        toast.success(`Project "${result.projectName}" imported successfully!`);
        router.push(`/workspace/${workspace.code}`);
      } else {
        toast.error("Failed to create workspace");
      }
    } catch (error) {
      console.error("Failed to create workspace from import:", error);
      toast.error("Failed to create workspace. Please try again.");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-16 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
              Studio
            </p>
            <h1 className="font-display text-3xl text-foreground sm:text-4xl">
              Personal Shelf
            </h1>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="gap-2 rounded-full px-4"
              onClick={() => setShowImportDialog(true)}
            >
              <Upload className="size-4" />
              Import
            </Button>
            <Link href="/workspace/new" className="inline-flex">
              <Button size="sm" className="gap-2 rounded-full px-4">
                <PlusCircle className="size-4" />
                New project
              </Button>
            </Link>
          </div>
        </div>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Project canvas, snapshots, and exports live here. Publish in under ten
          minutes and share safe public pages instantly.
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <h2 className="text-xs uppercase tracking-[0.24em] text-muted-foreground/60">
            Projects
          </h2>
          <div className="grid gap-4">
            {myProjects.map((project) => (
              <Card
                key={project.id}
                variant="interactive"
                className="p-0 transition hover:border-primary/50"
              >
                <Link
                  href={`/project/${project.id}`}
                  className="flex flex-col gap-4 p-6"
                >
                  <div className="flex items-center justify-between text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
                    <span>{project.stage}</span>
                    <span>{project.updatedAt}</span>
                  </div>
                  <CardTitle className="text-xl text-foreground">
                    {project.title}
                  </CardTitle>
                  <CardDescription className="text-sm leading-6 text-muted-foreground">
                    {project.oneLiner}
                  </CardDescription>
                  <CardContent className="flex items-center gap-3 p-0">
                    <Badge variant="secondary">
                      Ask • {project.asks.join(", ")}
                    </Badge>
                    {project.hasFeaturedEvidence ? (
                      <Badge variant="secondary" className="gap-1">
                        <Star className="size-3.5" />
                        Featured evidence
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Add featured evidence</Badge>
                    )}
                  </CardContent>
                </Link>
              </Card>
            ))}
          </div>
        </div>

        <aside className="space-y-6 text-sm text-muted-foreground">
          <section className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground/70">
              Publish Gate
            </p>
            <div className="mt-4 space-y-3 text-sm text-foreground">
              <div className="flex items-center justify-between">
                <span>PermitBridge</span>
                <Badge variant="secondary">Ready</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>HeatWatch</span>
                <Badge variant="secondary">Needs demo</Badge>
              </div>
            </div>
          </section>
          <section className="rounded-2xl border border-white/5 bg-white/[0.03] p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground/70">
              Suggested actions
            </p>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-foreground/80">
              <li>Add 30-second demo for HeatWatch to unlock Publish.</li>
              <li>Snapshot PermitBridge before sharing with mentors.</li>
            </ul>
          </section>
        </aside>
      </section>

      {/* Import Dialog */}
      <ImportDialog
        open={showImportDialog}
        onOpenChange={setShowImportDialog}
        onImportComplete={handleImportComplete}
      />
    </div>
  );
}

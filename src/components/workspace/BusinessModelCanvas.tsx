"use client";

import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { CanvasField } from "@/components/workspace/CanvasField";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { CanvasBlockId, Workspace } from "@/types";

type CanvasFieldConfig = {
  id: CanvasBlockId;
  title: string;
  hint: string;
  placeholder: string;
  accent?: string;
};

const FIELD_CONFIG: CanvasFieldConfig[] = [
  {
    id: "keyPartners",
    title: "Key partners",
    hint: "Who helps you deliver?",
    placeholder: "List suppliers, collaborators, or distribution partners powering the solution.",
  },
  {
    id: "keyActivities",
    title: "Key activities",
    hint: "What must you excel at?",
    placeholder: "Describe the core work you must do every day to deliver value.",
  },
  {
    id: "keyResources",
    title: "Key resources",
    hint: "What assets keep you moving?",
    placeholder: "Include people, technology, data, capital, or unique assets you rely on.",
  },
  {
    id: "valuePropositions",
    title: "Value propositions",
    hint: "Why do customers care?",
    placeholder: "Summarize the promise that makes your solution compelling and differentiated.",
    accent: "bg-primary/10 text-primary-foreground border-primary/30",
  },
  {
    id: "customerRelationships",
    title: "Customer relationships",
    hint: "How do you build trust?",
    placeholder: "Outline how you acquire, onboard, and support your customers.",
  },
  {
    id: "channels",
    title: "Channels",
    hint: "How do you reach people?",
    placeholder: "List the marketing, sales, or distribution channels that fit your audience.",
  },
  {
    id: "customerSegments",
    title: "Customer segments",
    hint: "Who feels the pain most?",
    placeholder: "Describe the primary audiences you’re serving, including personas or niches.",
  },
  {
    id: "costStructure",
    title: "Cost structure",
    hint: "Where does money go?",
    placeholder: "Capture fixed and variable costs required to keep the venture running.",
    accent: "bg-white/5 border-white/10",
  },
  {
    id: "revenueStreams",
    title: "Revenue streams",
    hint: "How do you earn?",
    placeholder: "List the pricing, monetization, or funding models that support the venture.",
    accent: "bg-emerald-500/10 border-emerald-500/30 text-emerald-200",
  },
];

const LAYOUT_CLASSES: Record<CanvasBlockId, string> = {
  keyPartners: "md:col-span-1",
  keyActivities: "md:col-span-1",
  keyResources: "md:col-span-1",
  valuePropositions: "md:col-span-3",
  customerRelationships: "md:col-span-1",
  channels: "md:col-span-1",
  customerSegments: "md:col-span-1",
  costStructure: "md:col-span-2",
  revenueStreams: "md:col-span-2",
};

function getFieldValue(workspace: Workspace, field: CanvasBlockId): string {
  return workspace.bmcData?.[field] ?? "";
}

export function BusinessModelCanvas() {
  const workspace = useWorkspaceStore((state) => state.currentWorkspace);
  const updateWorkspace = useWorkspaceStore((state) => state.updateWorkspace);

  const projectName = workspace?.projectName ?? "Untitled project";
  const description = workspace?.projectDescription ?? "";

  const handleChange = (field: CanvasBlockId, value: string) => {
    if (!workspace) {
      return;
    }

    updateWorkspace({
      bmcData: {
        ...workspace.bmcData,
        [field]: value,
      },
      lastModified: new Date().toISOString(),
    });
  };

  const canvasSummary = useMemo(() => {
    if (!workspace) {
      return {
        completed: 0,
        total: FIELD_CONFIG.length,
      };
    }
    const completed = FIELD_CONFIG.reduce((count, field) => {
      const value = workspace.bmcData?.[field.id];
      if (value && value.trim().length > 0) {
        return count + 1;
      }
      return count;
    }, 0);
    return {
      completed,
      total: FIELD_CONFIG.length,
    };
  }, [workspace]);

  if (!workspace) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-6 w-48 rounded-full" />
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={`canvas-skeleton-${index}`}
              className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-4"
            >
              <Skeleton className="h-5 w-40 rounded-full" />
              <Skeleton className="h-28 w-full rounded-2xl" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
            Business model canvas
          </p>
          <h2 className="font-display text-2xl text-foreground sm:text-3xl">
            Map the path forward
          </h2>
        </div>
        <Badge variant="outline" className="rounded-full border-white/15 text-xs text-muted-foreground">
          {canvasSummary.completed}/{canvasSummary.total} sections complete
        </Badge>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        {FIELD_CONFIG.map((field) => {
          const accentClass = field.accent ?? "bg-white/5 border-white/10 text-muted-foreground";
          return (
            <article
              key={field.id}
              className={`flex h-full flex-col rounded-3xl border p-4 backdrop-blur ${accentClass} ${LAYOUT_CLASSES[field.id] ?? ""}`}
            >
              <div className="space-y-1 pb-3">
                <h3 className="text-sm font-semibold uppercase tracking-[0.28em] text-foreground">
                  {field.title}
                </h3>
                <p className="text-xs text-muted-foreground">{field.hint}</p>
              </div>
              <CanvasField
                blockId={field.id}
                title={field.title}
                placeholder={field.placeholder}
                value={getFieldValue(workspace, field.id)}
                bmcData={workspace.bmcData}
                projectName={projectName}
                projectDescription={description}
                onChange={(value) => handleChange(field.id, value)}
              />
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default BusinessModelCanvas;

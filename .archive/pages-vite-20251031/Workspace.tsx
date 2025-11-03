import { Save } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";

import { AppHeader } from "@/components/common/AppHeader";
import { Breadcrumbs } from "@/components/navigation/Breadcrumbs";
import { WorkspaceSidebar } from "@/components/navigation/WorkspaceSidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import CanvasField from "@/components/workspace/CanvasField";
import DocumentManager from "@/components/workspace/DocumentManager";
import { PivotTimeline } from "@/components/workspace/PivotTimeline";
import { ProjectJournal } from "@/components/workspace/ProjectJournal";
import { ShareDialog } from "@/components/workspace/ShareDialog";
import WorkspaceProgress from "@/components/workspace/WorkspaceProgress";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { CanvasBlockId, ProjectDocument } from "@/types";

const canvasBlocks: Array<{
  id: CanvasBlockId;
  title: string;
  description: string;
}> = [
  {
    id: "keyPartners",
    title: "Key Partners",
    description: "Who are your key partners and suppliers?",
  },
  {
    id: "keyActivities",
    title: "Key Activities",
    description: "What key activities does your value proposition require?",
  },
  {
    id: "keyResources",
    title: "Key Resources",
    description: "What key resources does your value proposition require?",
  },
  {
    id: "valuePropositions",
    title: "Value Propositions",
    description: "What value do you deliver to the customer?",
  },
  {
    id: "customerRelationships",
    title: "Customer Relationships",
    description: "What type of relationship does each segment expect?",
  },
  {
    id: "channels",
    title: "Channels",
    description: "Through which channels do customers want to be reached?",
  },
  {
    id: "customerSegments",
    title: "Customer Segments",
    description: "For whom are you creating value?",
  },
  {
    id: "costStructure",
    title: "Cost Structure",
    description: "What are the most important costs?",
  },
  {
    id: "revenueStreams",
    title: "Revenue Streams",
    description: "For what value are customers willing to pay?",
  },
];

export default function Workspace() {
  const { code } = useParams<{ code: string }>();
  const {
    currentWorkspace,
    loadWorkspace,
    updateWorkspace,
    saveWorkspace,
    saveAndCreateSnapshot,
    loading,
    error,
  } = useWorkspaceStore();
  const [isSaving, setIsSaving] = useState(false);
  const [activeSection, setActiveSection] = useState<
    "canvas" | "journal" | "timeline"
  >("canvas");

  useEffect(() => {
    if (code) {
      void loadWorkspace(code);
    }
  }, [code, loadWorkspace]);

  // Show error toasts
  useEffect(() => {
    if (error) {
      toast.error(error);
    }
  }, [error]);

  // Auto-save on workspace exit (component unmount)
  useEffect(() => {
    return () => {
      // Create snapshot when component unmounts (user navigates away)
      if (currentWorkspace) {
        void saveAndCreateSnapshot();
      }
    };
  }, [currentWorkspace, saveAndCreateSnapshot]);

  // Auto-save on browser close/refresh
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (currentWorkspace) {
        void saveAndCreateSnapshot();
        // Show confirmation dialog if there are unsaved changes
        e.preventDefault();
        e.returnValue = "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [currentWorkspace, saveAndCreateSnapshot]);

  useEffect(() => {
    if (currentWorkspace) {
      setActiveSection("canvas");
    }
  }, [currentWorkspace]);

  if (loading || !currentWorkspace) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading workspace…</p>
      </div>
    );
  }

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveWorkspace();
      toast.success("Workspace saved successfully");
    } catch {
      toast.error("Failed to save workspace");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCanvasUpdate = (blockId: CanvasBlockId, value: string) => {
    updateWorkspace({
      bmcData: {
        ...currentWorkspace.bmcData,
        [blockId]: value,
      },
    });
  };

  const handleProjectNameUpdate = (projectName: string) => {
    updateWorkspace({ projectName });
  };

  const handleDescriptionUpdate = (description: string) => {
    updateWorkspace({
      description,
      projectDescription: description,
    });
  };

  const handleDocumentsChange = (documents: ProjectDocument[]) => {
    updateWorkspace({ documents });
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        breadcrumbs={
          <Breadcrumbs
            items={[
              { label: "My Work", href: "/dashboard" },
              { label: currentWorkspace.projectName || "Untitled project" },
            ]}
          />
        }
        titleContent={
          <div className="space-y-2">
            <Input
              value={currentWorkspace.projectName}
              onChange={(e) => handleProjectNameUpdate(e.target.value)}
              className="h-auto border border-transparent bg-transparent px-0 text-3xl font-display text-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
              placeholder="Project name"
            />
            <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
              Code: {currentWorkspace.code}
            </p>
            {currentWorkspace.classCode && (
              <p className="text-xs uppercase tracking-[0.28em] text-primary">
                Class: {currentWorkspace.classCode}
              </p>
            )}
          </div>
        }
        actions={
          <div className="flex items-center gap-2">
            <ShareDialog />
            <Button
              size="sm"
              onClick={() => {
                void handleSave();
              }}
              disabled={isSaving}
              className="rounded-full px-4 text-xs uppercase tracking-[0.24em]"
            >
              <Save className="mr-2 h-4 w-4" />
              {isSaving ? "Saving…" : "Save"}
            </Button>
          </div>
        }
      />

      <main className="bg-background">
        <Tabs
          value={activeSection}
          onValueChange={(value) =>
            setActiveSection(value as typeof activeSection)
          }
        >
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[260px_1fr] lg:px-8">
            <WorkspaceSidebar
              activeSection={activeSection}
              onSectionChange={(section) => setActiveSection(section)}
              workspaceName={currentWorkspace.projectName}
              workspaceCode={currentWorkspace.code}
            />

            <div className="space-y-6">
              <TabsContent value="canvas" className="space-y-6">
                <WorkspaceProgress workspace={currentWorkspace} />
                <Card variant="light" className="border-white/10 bg-white/5">
                  <CardHeader>
                    <CardTitle className="text-lg text-foreground">
                      Project overview
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Textarea
                      value={currentWorkspace.description || ""}
                      onChange={(e) => handleDescriptionUpdate(e.target.value)}
                      placeholder="Describe your project, traction, and north star metrics."
                      rows={4}
                      className="resize-none"
                    />
                  </CardContent>
                </Card>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {canvasBlocks.map((block) => (
                    <Card
                      key={block.id}
                      variant="light"
                      className="border-white/10 bg-white/5 transition hover:border-white/20"
                    >
                      <CardHeader>
                        <CardTitle className="text-base text-foreground">
                          {block.title}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground">
                          {block.description}
                        </p>
                      </CardHeader>
                      <CardContent>
                        <CanvasField
                          blockId={block.id}
                          title={block.title}
                          placeholder={`Enter ${block.title.toLowerCase()}…`}
                          value={currentWorkspace.bmcData[block.id] || ""}
                          bmcData={currentWorkspace.bmcData}
                          projectName={currentWorkspace.projectName}
                          projectDescription={
                            currentWorkspace.description ||
                            currentWorkspace.projectDescription
                          }
                          onChange={(newValue) =>
                            handleCanvasUpdate(block.id, newValue)
                          }
                        />
                      </CardContent>
                    </Card>
                  ))}
                </div>

                <DocumentManager
                  documents={currentWorkspace.documents || []}
                  onDocumentsChange={handleDocumentsChange}
                  workspaceCode={currentWorkspace.code}
                />
              </TabsContent>

              <TabsContent value="journal">
                <ProjectJournal />
              </TabsContent>

              <TabsContent value="timeline">
                <PivotTimeline />
              </TabsContent>
            </div>
          </div>
        </Tabs>
      </main>
    </div>
  );
}

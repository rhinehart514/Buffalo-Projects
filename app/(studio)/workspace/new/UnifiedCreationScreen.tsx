"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Loader2 } from "@/icons";
import { useWorkspaceStore } from "@/stores/workspaceStore";

/**
 * Instant Project Creation
 *
 * Creates a new workspace immediately and redirects to Getting Public mode (Basics section).
 * No form - users fill in project details progressively in the editor.
 */
export function UnifiedCreationScreen() {
  const router = useRouter();
  const createWorkspace = useWorkspaceStore((state) => state.createWorkspace);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const createAndRedirect = async () => {
      try {
        // Generate default name with timestamp to avoid collisions
        const defaultName = `Project ${new Date().toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })}`;

        // Create workspace with minimal data
        const workspace = await createWorkspace({
          projectName: defaultName,
          stage: "idea",
          buffaloAffiliated: true,
        });

        // Redirect to editor in Getting Public mode (defaults to Basics section)
        router.push(`/edit/${workspace.code}`);
      } catch (err) {
        console.error("Failed to create workspace:", err);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to create project. Please try again.",
        );

        // Redirect back to dashboard on error
        setTimeout(() => router.push("/dashboard"), 2000);
      }
    };

    void createAndRedirect();
  }, [createWorkspace, router]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        {error ? (
          <div className="space-y-4">
            <div className="text-destructive">
              <p className="text-lg font-medium">Couldn't create project</p>
              <p className="text-sm text-muted-foreground">{error}</p>
            </div>
            <p className="text-sm text-muted-foreground">
              Redirecting back to dashboard...
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />
            <div>
              <p className="text-lg font-medium">Creating your project...</p>
              <p className="text-sm text-muted-foreground">
                You'll be editing in just a moment
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

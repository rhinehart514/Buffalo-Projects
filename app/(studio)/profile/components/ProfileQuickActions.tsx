"use client";

import { Plus, Share2, Download, BarChart } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/unified";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/unified";

interface ProfileQuickActionsProps {
  hasProjects: boolean;
  hasPublicProjects: boolean;
}

export function ProfileQuickActions({
  hasProjects,
  hasPublicProjects: _hasPublicProjects,
}: ProfileQuickActionsProps) {
  const router = useRouter();

  const handleShareProfile = async () => {
    const profileUrl = `${window.location.origin}/profile`;
    try {
      await navigator.clipboard.writeText(profileUrl);
      toast.success("Profile link copied to clipboard");
    } catch (error) {
      toast.error("Failed to copy link");
    }
  };

  const handleExportData = () => {
    // TODO: Implement data export functionality
    toast.info("Data export feature coming soon");
  };

  const actions = [
    {
      icon: Plus,
      label: "New Project",
      description: "Start building",
      onClick: () => router.push("/studio/new"),
      variant: "default" as const,
      show: true,
    },
    {
      icon: Share2,
      label: "Share Profile",
      description: "Copy profile link",
      onClick: handleShareProfile,
      variant: "outline" as const,
      show: true,
    },
    {
      icon: Download,
      label: "Export Data",
      description: "Download projects",
      onClick: handleExportData,
      variant: "outline" as const,
      show: true,
    },
    {
      icon: BarChart,
      label: "Analytics",
      description: "View insights",
      onClick: () => router.push("/analytics"),
      variant: "outline" as const,
      show: hasProjects, // Only show if user has projects
    },
  ].filter((action) => action.show);

  return (
    <Card variant="default" padding="md">
      <CardHeader className="pb-4">
        <CardTitle>Quick Actions</CardTitle>
        <CardDescription>
          Manage your profile and projects
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Button
                key={action.label}
                variant={action.variant}
                onClick={action.onClick}
                className="flex h-auto flex-col items-center gap-2 p-4 text-center"
              >
                <Icon className="h-5 w-5" />
                <div className="space-y-1">
                  <div className="text-sm font-semibold leading-tight">
                    {action.label}
                  </div>
                  <div className="text-xs font-normal text-muted-foreground leading-tight">
                    {action.description}
                  </div>
                </div>
              </Button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

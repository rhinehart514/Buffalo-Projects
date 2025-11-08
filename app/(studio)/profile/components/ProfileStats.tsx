"use client";

import {
  FileText,
  TrendingUp,
  Award,
  Briefcase,
  MessageSquare,
  ArrowUpRight,
} from "lucide-react";
import { useRouter } from "next/navigation";

import { Card, CardContent } from "@/components/unified";
import { cn } from "@/lib/utils";

interface ProfileStatsProps {
  projects: number;
  pivots: number;
  publicProjects: number;
  versions: number;
  comments: number;
}

interface StatCardProps {
  icon: React.ElementType;
  value: number;
  label: string;
  onClick?: () => void;
  description?: string;
  clickable?: boolean;
}

function StatCard({
  icon: Icon,
  value,
  label,
  onClick,
  description,
  clickable = false,
}: StatCardProps) {
  const isEmpty = value === 0;

  return (
    <Card
      variant="default"
      padding="sm"
      className={cn(
        "group relative overflow-hidden transition-all duration-200",
        clickable && !isEmpty && "cursor-pointer hover:border-primary/50 hover:shadow-md hover:scale-[1.02]",
        isEmpty && "opacity-60",
      )}
      onClick={!isEmpty && clickable ? onClick : undefined}
      role={clickable && !isEmpty ? "button" : undefined}
      tabIndex={clickable && !isEmpty ? 0 : -1}
      onKeyDown={(e) => {
        if (clickable && !isEmpty && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick?.();
        }
      }}
      aria-label={`${label}: ${value}${clickable && !isEmpty ? ". Click for details" : ""}`}
    >
      <CardContent className="flex flex-col items-center justify-center p-4 text-center relative">
        {/* Hover effect background */}
        {clickable && !isEmpty && (
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
        )}

        {/* Content */}
        <div className="relative z-10 flex flex-col items-center w-full">
          <div className="mb-2 flex items-center justify-center">
            <Icon
              className={cn(
                "h-5 w-5 transition-colors duration-200",
                isEmpty ? "text-muted-foreground/40" : "text-foreground/60",
                clickable && !isEmpty && "group-hover:text-primary",
              )}
            />
            {clickable && !isEmpty && (
              <ArrowUpRight className="h-3 w-3 ml-1 text-muted-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
            )}
          </div>

          <div
            className={cn(
              "text-2xl font-bold transition-colors duration-200",
              isEmpty ? "text-muted-foreground" : "text-foreground",
              clickable && !isEmpty && "group-hover:text-primary",
            )}
          >
            {value}
          </div>

          <div className="text-xs text-muted-foreground mt-1">{label}</div>

          {/* Empty state description with better visibility */}
          {isEmpty && description && (
            <p className="mt-2 text-xs text-muted-foreground leading-tight">
              {description}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function ProfileStats({
  projects,
  pivots,
  publicProjects,
  versions,
  comments,
}: ProfileStatsProps) {
  const router = useRouter();

  const stats = [
    {
      icon: FileText,
      value: projects,
      label: "Projects",
      description: "Create your first project to get started",
      onClick: () => {
        document
          .getElementById("profile-projects")
          ?.scrollIntoView({ behavior: "smooth" });
      },
      clickable: true,
    },
    {
      icon: TrendingUp,
      value: pivots,
      label: "Pivots",
      description: "Track changes to your projects over time",
      clickable: false,
    },
    {
      icon: Award,
      value: publicProjects,
      label: "Public",
      description: "Publish projects to share with the community",
      onClick: () => router.push("/projects"),
      clickable: true,
    },
    {
      icon: Briefcase,
      value: versions,
      label: "Versions",
      description: "Saved versions track your progress",
      clickable: false,
    },
    {
      icon: MessageSquare,
      value: comments,
      label: "Comments",
      description: "Engage with the community on public projects",
      clickable: false,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
      {stats.map((stat) => (
        <StatCard key={stat.label} {...stat} />
      ))}
    </div>
  );
}

"use client";

import {
  FileText,
  TrendingUp,
  Award,
  Briefcase,
  MessageSquare,
} from "lucide-react";

import { Card, CardContent } from "@/components/unified";

interface ProfileStatsProps {
  projects: number;
  pivots: number;
  publicProjects: number;
  versions: number;
  comments: number;
}

export function ProfileStats({
  projects,
  pivots,
  publicProjects,
  versions,
  comments,
}: ProfileStatsProps) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      <Card className="rounded-lg border border-border bg-card">
        <CardContent className="flex flex-col items-center justify-center p-4 text-center">
          <FileText className="h-5 w-5 text-foreground/60 mb-2" />
          <div className="text-2xl font-bold text-foreground">{projects}</div>
          <div className="text-xs text-muted-foreground">Projects</div>
        </CardContent>
      </Card>

      <Card className="rounded-lg border border-border bg-card">
        <CardContent className="flex flex-col items-center justify-center p-4 text-center">
          <TrendingUp className="h-5 w-5 text-foreground/60 mb-2" />
          <div className="text-2xl font-bold text-foreground">{pivots}</div>
          <div className="text-xs text-muted-foreground">Pivots</div>
        </CardContent>
      </Card>

      <Card className="rounded-lg border border-border bg-card">
        <CardContent className="flex flex-col items-center justify-center p-4 text-center">
          <Award className="h-5 w-5 text-foreground/60 mb-2" />
          <div className="text-2xl font-bold text-foreground">
            {publicProjects}
          </div>
          <div className="text-xs text-muted-foreground">Public</div>
        </CardContent>
      </Card>

      <Card className="rounded-lg border border-border bg-card">
        <CardContent className="flex flex-col items-center justify-center p-4 text-center">
          <Briefcase className="h-5 w-5 text-foreground/60 mb-2" />
          <div className="text-2xl font-bold text-foreground">{versions}</div>
          <div className="text-xs text-muted-foreground">Versions</div>
        </CardContent>
      </Card>

      <Card className="rounded-lg border border-border bg-card">
        <CardContent className="flex flex-col items-center justify-center p-4 text-center">
          <MessageSquare className="h-5 w-5 text-foreground/60 mb-2" />
          <div className="text-2xl font-bold text-foreground">{comments}</div>
          <div className="text-xs text-muted-foreground">Comments</div>
        </CardContent>
      </Card>
    </div>
  );
}

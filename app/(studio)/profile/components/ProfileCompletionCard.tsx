"use client";

import { CheckCircle2, Circle, Sparkles } from "lucide-react";
import { useMemo } from "react";

import { Progress } from "@/components/unified";
import { cn } from "@/lib/utils";
import type { User } from "@/types";

interface ProfileCompletionCardProps {
  user: User;
}

interface CompletionItem {
  id: string;
  label: string;
  completed: boolean;
  description?: string;
}

export function ProfileCompletionCard({ user }: ProfileCompletionCardProps) {
  const completionItems = useMemo<CompletionItem[]>(() => {
    return [
      {
        id: "name",
        label: "Add your name",
        completed: Boolean(
          user.displayName || (user.firstName && user.lastName),
        ),
        description: "Help others recognize you",
      },
      {
        id: "bio",
        label: "Write a bio",
        completed: Boolean(user.bio && user.bio.length > 10),
        description: "Tell your story in a few sentences",
      },
      {
        id: "connection",
        label: "Add Buffalo connection",
        completed: Boolean(user.buffaloConnection),
        description: "How are you connected to Buffalo?",
      },
      {
        id: "photo",
        label: "Upload profile photo",
        completed: Boolean(user.photoURL),
        description: "A picture helps build trust",
      },
    ];
  }, [user]);

  const completedCount = useMemo(
    () => completionItems.filter((item) => item.completed).length,
    [completionItems],
  );
  const completionPercentage = (completedCount / completionItems.length) * 100;

  // Don't show if profile is 100% complete
  if (completionPercentage === 100) {
    return null;
  }

  return (
    <div className="relative space-y-3 rounded-lg border border-border/50 bg-card/50 p-4">
      {/* Header with percentage */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Profile {Math.round(completionPercentage)}%
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {completedCount} of {completionItems.length} steps
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      <Progress
        value={completionPercentage}
        className="h-1.5 bg-muted/50"
      />

      {/* Completion Items - Only show incomplete */}
      <div className="space-y-1.5">
        {completionItems.filter(item => !item.completed).map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-2 text-xs text-muted-foreground"
          >
            <Circle className="h-3 w-3 shrink-0" />
            <p>{item.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

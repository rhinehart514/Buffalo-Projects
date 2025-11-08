"use client";

import { CheckCircle2, Circle, Sparkles } from "lucide-react";
import { useMemo } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Progress,
} from "@/components/unified";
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
        completed: Boolean(user.displayName || (user.firstName && user.lastName)),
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
    <Card variant="feature" padding="sm">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Complete Your Profile
            </CardTitle>
            <CardDescription>
              {completedCount} of {completionItems.length} completed
            </CardDescription>
          </div>
          <div className="text-right">
            <div
              className="text-2xl font-bold text-primary"
              role="progressbar"
              aria-valuenow={Math.round(completionPercentage)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Profile ${Math.round(completionPercentage)}% complete`}
            >
              {Math.round(completionPercentage)}%
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Progress value={completionPercentage} className="h-2" />

        <div className="space-y-2">
          {completionItems.map((item) => (
            <div
              key={item.id}
              className={`flex items-start gap-3 rounded-md p-2 transition-colors ${
                item.completed
                  ? "text-muted-foreground"
                  : "bg-background/50 text-foreground"
              }`}
            >
              {item.completed ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary mt-0.5" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-muted-foreground mt-0.5" />
              )}
              <div className="flex-1 space-y-0.5">
                <p
                  className={`text-sm font-medium leading-tight ${
                    item.completed ? "line-through" : ""
                  }`}
                >
                  {item.label}
                </p>
                {!item.completed && item.description && (
                  <p className="text-xs text-muted-foreground">
                    {item.description}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

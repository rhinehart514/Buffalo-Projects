"use client";

import { m } from "framer-motion";

import { Clock, Sparkles, Zap } from "@/icons";
import { cn } from "@/lib/utils";

interface TrackSelectorProps {
  onSelectTrack: (track: "quick" | "full") => void;
  projectName?: string;
}

export function TrackSelector({
  onSelectTrack,
  projectName,
}: TrackSelectorProps) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6">
      <m.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-2xl space-y-8"
      >
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="font-display text-3xl text-foreground">
            How would you like to share
            {projectName ? ` "${projectName}"` : " your project"}?
          </h1>
          <p className="text-muted-foreground">
            Choose based on where you are in your journey
          </p>
        </div>

        {/* Track Options */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Quick Share Track */}
          <m.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onSelectTrack("quick")}
            className={cn(
              "relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-6 text-left transition-colors hover:border-primary/50 hover:bg-white/10",
              "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background"
            )}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/20">
                  <Zap className="h-5 w-5 text-primary" />
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  <span>~30 seconds</span>
                </div>
              </div>

              <div>
                <h3 className="font-display text-xl text-foreground">
                  Quick Share
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Get discovered fast with the basics
                </p>
              </div>

              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-primary" />
                  Project name & description
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-primary" />
                  Category & stage
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-muted-foreground/50" />
                  Enhance anytime later
                </li>
              </ul>

              <div className="pt-2">
                <span className="text-xs font-medium uppercase tracking-wider text-primary">
                  Best for early feedback
                </span>
              </div>
            </div>
          </m.button>

          {/* Full Showcase Track */}
          <m.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onSelectTrack("full")}
            className={cn(
              "relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-6 text-left transition-colors hover:border-primary/50 hover:bg-white/10",
              "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background"
            )}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20">
                  <Sparkles className="h-5 w-5 text-amber-500" />
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  <span>~5 minutes</span>
                </div>
              </div>

              <div>
                <h3 className="font-display text-xl text-foreground">
                  Full Showcase
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Polish your project to impress
                </p>
              </div>

              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-amber-500" />
                  Cover image & media
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-amber-500" />
                  Links & team credits
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-amber-500" />
                  Gives & Asks for matching
                </li>
              </ul>

              <div className="pt-2">
                <span className="text-xs font-medium uppercase tracking-wider text-amber-500">
                  Best for attracting collaborators
                </span>
              </div>
            </div>
          </m.button>
        </div>

        {/* Footer hint */}
        <p className="text-center text-xs text-muted-foreground">
          You can switch tracks or upgrade anytime from your project settings
        </p>
      </m.div>
    </div>
  );
}

export default TrackSelector;

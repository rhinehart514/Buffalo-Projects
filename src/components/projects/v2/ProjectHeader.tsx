"use client";

import { m } from "framer-motion";
import Image from "next/image";
import { useState } from "react";
import { toast } from "sonner";

import { Badge, Button } from "@/components/unified";
import { getStageConfig } from "@/constants/stages";
import {
  Share2,
  ExternalLink,
  Github,
  Play,
  X,
  Linkedin,
  Heart,
} from "@/icons";
import { cn } from "@/lib/utils";
import { firebaseDatabase } from "@/services/firebaseDatabase";
import { useAuthStore } from "@/stores/authStore";
import type { Workspace } from "@/types";

export interface ProjectHeaderProps {
  workspace: Workspace;
  onShare?: () => void;
  className?: string;
}

/**
 * ProjectHeader - LinkedIn-inspired profile banner
 *
 * Design: Clean, professional header with cover image, name, one-liner, and primary CTA
 * Height: 40vh (not 60vh like old Hero)
 * Focus: Quick scan, clear action
 */
export function ProjectHeader({
  workspace,
  onShare,
  className,
}: ProjectHeaderProps) {
  const stageConfig = workspace.stage ? getStageConfig(workspace.stage) : null;
  const coverImage = workspace.assets?.coverImage;
  const { user } = useAuthStore();

  const [appreciationCount, setAppreciationCount] = useState(
    workspace.appreciations || 0,
  );
  const [isAppreciating, setIsAppreciating] = useState(false);
  const [hasAppreciated, setHasAppreciated] = useState(false);

  const handleAppreciate = async () => {
    if (!user) {
      toast.error("Please sign in to show appreciation");
      return;
    }

    if (hasAppreciated) {
      toast.info("You've already appreciated this project");
      return;
    }

    setIsAppreciating(true);
    try {
      const newCount = await firebaseDatabase.incrementAppreciation(
        workspace.code,
      );
      setAppreciationCount(newCount);
      setHasAppreciated(true);
      toast.success("Thanks for showing your appreciation!");
    } catch (error) {
      console.error("Error appreciating project:", error);
      toast.error("Failed to appreciate. Please try again.");
    } finally {
      setIsAppreciating(false);
    }
  };

  return (
    <header
      className={cn(
        "relative bg-black overflow-hidden",
        "border-b border-white/[0.06]",
        className,
      )}
    >
      {/* Gradient Mesh Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-black via-black to-neutral-950" />
        <div
          className="absolute top-[20%] left-[10%] w-[600px] h-[600px] rounded-full opacity-15 animate-float-slow"
          style={{
            background:
              "radial-gradient(circle, rgba(59, 130, 246, 0.3) 0%, transparent 70%)",
            filter: "blur(40px)",
            willChange: "transform",
          }}
        />
        <div
          className="absolute top-[10%] right-[15%] w-[500px] h-[500px] rounded-full opacity-10 animate-float-medium"
          style={{
            background:
              "radial-gradient(circle, rgba(139, 92, 246, 0.25) 0%, transparent 70%)",
            filter: "blur(40px)",
            willChange: "transform",
          }}
        />
      </div>

      {/* Cover Image Background (prominent but harmonious) */}
      {coverImage && (
        <div className="absolute inset-0 z-0">
          <Image
            src={coverImage}
            alt=""
            fill
            className="object-cover opacity-25"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/85 to-background/70" />
        </div>
      )}

      {/* Content */}
      <div className="relative z-10 mx-auto max-w-6xl px-6 py-16 md:py-20">
        <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
        >
          {/* Badges Row - Consolidated and cleaner */}
          <div className="mb-8 flex flex-wrap items-center gap-2.5">
            {/* Primary Badges - Stage, Buffalo, TwentySix */}
            {stageConfig && (
              <Badge className="bg-primary/90 text-primary-foreground font-medium">
                {stageConfig.label}
              </Badge>
            )}
            {workspace.buffaloAffiliated && (
              <Badge variant="secondary" className="font-medium">
                🦬 Buffalo
              </Badge>
            )}
            {workspace.isForTwentySix && (
              <Badge className="bg-amber-500/90 text-white font-medium">
                TwentySix '25
              </Badge>
            )}

            {/* Tags - Limited to 4 max with overflow indicator */}
            {workspace.tags && workspace.tags.length > 0 && (
              <>
                {workspace.tags.slice(0, 4).map((tag, index) => (
                  <Badge
                    key={index}
                    variant="outline"
                    className="bg-white/[0.03] text-foreground/90 border-white/[0.12] font-normal"
                  >
                    {tag}
                  </Badge>
                ))}
                {workspace.tags.length > 4 && (
                  <Badge
                    variant="outline"
                    className="bg-white/[0.05] text-muted-foreground border-white/[0.12] font-normal"
                  >
                    +{workspace.tags.length - 4} more
                  </Badge>
                )}
              </>
            )}
          </div>

          {/* Project Name */}
          <h1 className="mb-5 text-5xl font-bold tracking-tight text-white md:text-6xl lg:text-7xl">
            {workspace.projectName}
          </h1>

          {/* One-liner */}
          {workspace.oneLiner && (
            <p className="mb-6 max-w-3xl text-xl font-light text-neutral-300 md:text-2xl leading-relaxed">
              {workspace.oneLiner}
            </p>
          )}

          {/* Creator Attribution */}
          {workspace.creator && (
            <div className="mb-8 flex items-center gap-3">
              {/* Creator Avatar/Initial */}
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-sm font-semibold text-primary">
                {workspace.creator.charAt(0).toUpperCase()}
              </div>

              {/* Creator Info */}
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground font-light">
                <span>Built by</span>
                <span className="font-medium text-foreground">
                  {workspace.creator}
                </span>
                {/* Location shown in badges now, removed from here to reduce redundancy */}
              </div>
            </div>
          )}

          {/* CTA Section - Cleaner, better grouped */}
          <div className="space-y-4">
            {/* Primary Actions Row - Demo, Website, GitHub */}
            <div className="flex flex-wrap gap-3">
              {workspace.embeds?.demo && (
                <a
                  href={workspace.embeds.demo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-13 items-center justify-center gap-2.5 rounded-xl bg-primary px-8 text-base font-semibold text-primary-foreground shadow-xl shadow-blue-500/30 transition-all duration-200 hover:bg-primary/90 hover:shadow-blue-500/50 hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Play className="h-5 w-5" />
                  Try Live Demo
                </a>
              )}

              {workspace.embeds?.website && (
                <a
                  href={workspace.embeds.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    "inline-flex h-13 items-center justify-center gap-2.5 rounded-xl px-8 text-base font-semibold transition-all duration-200 hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    workspace.embeds?.demo
                      ? "bg-white/[0.08] backdrop-blur-sm border border-white/[0.18] text-foreground hover:bg-white/[0.12] hover:border-white/[0.25]"
                      : "bg-primary text-primary-foreground shadow-xl shadow-blue-500/30 hover:bg-primary/90 hover:shadow-blue-500/50",
                  )}
                >
                  <ExternalLink className="h-5 w-5" />
                  Visit Website
                </a>
              )}

              {workspace.embeds?.github?.repoUrl && (
                <a
                  href={workspace.embeds.github.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-13 items-center justify-center gap-2.5 rounded-xl px-8 text-base font-semibold bg-white/[0.08] backdrop-blur-sm border border-white/[0.18] text-foreground hover:bg-white/[0.12] hover:border-white/[0.25] transition-all duration-200 hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Github className="h-5 w-5" />
                  View Code
                </a>
              )}
            </div>

            {/* Secondary Actions Row - Share, Feedback, Appreciation (only if public) */}
            {workspace.isPublic && (
              <div className="flex flex-wrap items-center gap-2.5">
                {onShare && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onShare}
                    className="gap-2 h-10 bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] transition-all duration-200"
                  >
                    <Share2 className="h-4 w-4" />
                    Share
                  </Button>
                )}

                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-2 h-10 bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] transition-all duration-200"
                  onClick={() => {
                    const commentsSection = document.getElementById("comments");
                    commentsSection?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  Give Feedback
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    void handleAppreciate();
                  }}
                  disabled={isAppreciating || hasAppreciated}
                  className={cn(
                    "gap-2 h-10 bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] transition-all duration-200",
                    hasAppreciated && "border-red-500/20 bg-red-500/5",
                  )}
                >
                  <Heart
                    className={cn(
                      "h-4 w-4 transition-all",
                      hasAppreciated && "fill-red-500 text-red-500",
                    )}
                  />
                  {appreciationCount > 0 ? appreciationCount : null}
                </Button>

                {/* Social Links - Compact */}
                {(workspace.socialLinks?.twitter ||
                  workspace.socialLinks?.linkedin) && (
                  <div className="ml-2 flex gap-2">
                    {workspace.socialLinks?.twitter && (
                      <a
                        href={workspace.socialLinks.twitter}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-all duration-200"
                        aria-label="Twitter"
                      >
                        <X className="h-4 w-4" />
                      </a>
                    )}

                    {workspace.socialLinks?.linkedin && (
                      <a
                        href={workspace.socialLinks.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] transition-all duration-200"
                        aria-label="LinkedIn"
                      >
                        <Linkedin className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </m.div>
      </div>
    </header>
  );
}

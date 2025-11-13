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
          {/* Badges Row */}
          <div className="mb-6 flex flex-wrap gap-2">
            {stageConfig && (
              <Badge className="bg-primary/90 text-primary-foreground">
                {stageConfig.label}
              </Badge>
            )}
            {workspace.buffaloAffiliated && (
              <Badge variant="secondary">🦬 Buffalo</Badge>
            )}
            {workspace.isForTwentySix && (
              <Badge className="bg-amber-500/90 text-white">
                TwentySix '25
              </Badge>
            )}
            {workspace.location && (
              <Badge variant="outline">{workspace.location}</Badge>
            )}
            {/* Tags */}
            {workspace.tags && workspace.tags.length > 0 && (
              <>
                {workspace.tags.map((tag, index) => (
                  <Badge
                    key={index}
                    variant="outline"
                    className="bg-white/[0.03] text-foreground border-white/[0.15]"
                  >
                    {tag}
                  </Badge>
                ))}
              </>
            )}
          </div>

          {/* Project Name */}
          <h1 className="mb-6 text-5xl font-bold tracking-tight text-white md:text-6xl lg:text-7xl">
            {workspace.projectName}
          </h1>

          {/* One-liner */}
          {workspace.oneLiner && (
            <p className="mb-8 max-w-3xl text-xl font-light text-neutral-300 md:text-2xl leading-relaxed">
              {workspace.oneLiner}
            </p>
          )}

          {/* Creator Attribution */}
          {workspace.creator && (
            <div className="mb-10 flex items-center gap-3">
              {/* Creator Avatar/Initial */}
              <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-sm font-semibold text-primary">
                {workspace.creator.charAt(0).toUpperCase()}
              </div>

              {/* Creator Info */}
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>Built by</span>
                <span className="font-medium text-foreground">
                  {workspace.creator}
                </span>
                {/* Optional: Add location/school if available */}
                {workspace.location && (
                  <>
                    <span className="text-muted-foreground/50">•</span>
                    <span className="capitalize">{workspace.location}</span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* CTA Row - Hero-sized "Try It Now" emphasis */}
          <div className="flex flex-wrap gap-4">
            {/* Primary Action Links - Demo, Website, GitHub */}
            {workspace.embeds?.demo && (
              <a
                href={workspace.embeds.demo}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-14 items-center justify-center gap-3 rounded-xl bg-primary px-10 text-lg font-semibold text-primary-foreground shadow-2xl shadow-blue-500/40 transition-all duration-200 hover:bg-primary/90 hover:shadow-blue-500/60 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Play className="h-6 w-6" />
                Try Live Demo
              </a>
            )}

            {workspace.embeds?.website && (
              <a
                href={workspace.embeds.website}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "inline-flex h-14 items-center justify-center gap-3 rounded-xl px-10 text-lg font-semibold transition-all duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  workspace.embeds?.demo
                    ? "bg-white/[0.08] backdrop-blur-sm border border-white/[0.2] text-foreground hover:bg-white/[0.12] hover:border-white/[0.3]"
                    : "bg-primary text-primary-foreground shadow-2xl shadow-blue-500/40 hover:bg-primary/90 hover:shadow-blue-500/60",
                )}
              >
                <ExternalLink className="h-6 w-6" />
                Visit Website
              </a>
            )}

            {workspace.embeds?.github?.repoUrl && (
              <a
                href={workspace.embeds.github.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "inline-flex h-14 items-center justify-center gap-3 rounded-xl px-10 text-lg font-semibold transition-all duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  workspace.embeds?.demo || workspace.embeds?.website
                    ? "bg-white/[0.08] backdrop-blur-sm border border-white/[0.2] text-foreground hover:bg-white/[0.12] hover:border-white/[0.3]"
                    : "bg-primary text-primary-foreground shadow-2xl shadow-blue-500/40 hover:bg-primary/90 hover:shadow-blue-500/60",
                )}
              >
                <Github className="h-6 w-6" />
                View Code
              </a>
            )}

            {/* Secondary Actions */}
            {workspace.isPublic && onShare && (
              <Button
                variant="outline"
                size="lg"
                onClick={onShare}
                className="gap-2.5 h-12 bg-white/[0.03] backdrop-blur-sm border-white/[0.1] hover:bg-white/[0.06] hover:border-white/[0.15] transition-all duration-200"
              >
                <Share2 className="h-4 w-4" />
                Share
              </Button>
            )}

            {/* Give Feedback CTA */}
            {workspace.isPublic && (
              <Button
                variant="outline"
                size="lg"
                className="gap-2.5 h-12 bg-white/[0.03] backdrop-blur-sm border-white/[0.1] hover:bg-white/[0.06] hover:border-white/[0.15] transition-all duration-200"
                onClick={() => {
                  const commentsSection = document.getElementById("comments");
                  commentsSection?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                Give Feedback
              </Button>
            )}

            {/* Appreciation Button */}
            {workspace.isPublic && (
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  void handleAppreciate();
                }}
                disabled={isAppreciating || hasAppreciated}
                className={cn(
                  "gap-2.5 h-12 bg-white/[0.03] backdrop-blur-sm border-white/[0.1] hover:bg-white/[0.06] hover:border-white/[0.15] transition-all duration-200",
                  hasAppreciated && "border-red-500/30 bg-red-500/5",
                )}
              >
                <Heart
                  className={cn(
                    "h-4 w-4 transition-all",
                    hasAppreciated && "fill-red-500 text-red-500",
                  )}
                />
                {appreciationCount > 0 && (
                  <span className="text-sm font-medium">
                    {appreciationCount}
                  </span>
                )}
                {appreciationCount === 0 && "Appreciate"}
              </Button>
            )}

            {/* Social Links */}
            {workspace.socialLinks?.twitter && (
              <a
                href={workspace.socialLinks.twitter}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-white/[0.03] backdrop-blur-sm border border-white/[0.1] hover:bg-white/[0.06] hover:border-white/[0.15] transition-all duration-200"
                aria-label="Twitter"
              >
                <X className="h-5 w-5" />
              </a>
            )}

            {workspace.socialLinks?.linkedin && (
              <a
                href={workspace.socialLinks.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-white/[0.03] backdrop-blur-sm border border-white/[0.1] hover:bg-white/[0.06] hover:border-white/[0.15] transition-all duration-200"
                aria-label="LinkedIn"
              >
                <Linkedin className="h-5 w-5" />
              </a>
            )}
          </div>
        </m.div>
      </div>
    </header>
  );
}

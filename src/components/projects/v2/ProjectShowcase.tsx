"use client";

import { m } from "framer-motion";
import Image from "next/image";

import { EmptyState } from "./EmptyState";

import { Badge } from "@/components/unified";
import {
  ExternalLink,
  Github,
  Play,
  FileText,
  Image as ImageIcon,
} from "@/icons";
import { cn } from "@/lib/utils";
import type { Workspace } from "@/types";

export interface ProjectShowcaseProps {
  workspace: Workspace;
  isOwner?: boolean;
  className?: string;
}

/**
 * ProjectShowcase - Visual portfolio section
 *
 * Design: Merged gallery + demos/links
 * Content: Screenshots, demos, GitHub, visual evidence
 * Layout: Featured demos at top, image grid below
 */
export function ProjectShowcase({
  workspace,
  isOwner = false,
  className,
}: ProjectShowcaseProps) {
  const { assets, embeds, documents } = workspace;

  // Collect all images
  const images: Array<{ url: string; name: string; type: string }> = [];

  if (assets?.screenshots) {
    assets.screenshots.forEach((url, index) => {
      images.push({
        url,
        name: `Screenshot ${index + 1}`,
        type: "screenshot",
      });
    });
  }

  if (documents) {
    documents
      .filter((doc) => doc.type === "image" && doc.url)
      .forEach((doc) => {
        images.push({
          url: doc.url!,
          name: doc.name,
          type: "document",
        });
      });
  }

  // Check for demo/links
  const hasDemos =
    embeds?.demo ||
    embeds?.website ||
    embeds?.github?.repoUrl ||
    embeds?.pitch ||
    embeds?.youtube?.url;

  const hasVisuals = images.length > 0 || assets?.coverImage;
  const hasShowcaseContent = hasVisuals || hasDemos;

  return (
    <m.section
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }}
      className={cn(
        "border-b border-white/[0.06] bg-background py-16 md:py-20",
        className,
      )}
    >
      <div className="mx-auto max-w-7xl px-6">
        {/* Section Header */}
        <div className="mb-12">
          <h2 className="mb-3 text-3xl font-bold tracking-tight text-foreground md:text-4xl lg:text-5xl">
            Showcase
          </h2>
          <p className="text-lg text-muted-foreground font-light">
            Demos, visuals, and resources
          </p>
        </div>

        {hasShowcaseContent ? (
          <>
            {/* Featured Demos/Links */}
            {hasDemos && (
              <div className="mb-10 grid grid-cols-1 gap-6 md:grid-cols-2">
                {embeds?.demo && (
                  <a
                    href={embeds.demo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative overflow-hidden rounded-2xl border border-white/[0.1] bg-gradient-to-br from-primary/10 to-primary/5 backdrop-blur-sm p-8 transition-all duration-300 hover:border-primary/50 hover:shadow-2xl hover:shadow-primary/20 hover:scale-[1.02]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="mb-2 flex items-center gap-2">
                          <Play className="h-5 w-5 text-primary" />
                          <Badge>Live Demo</Badge>
                        </div>
                        <h3 className="mb-1 text-lg font-semibold text-foreground">
                          Try It Live
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Interactive demonstration
                        </p>
                      </div>
                      <ExternalLink className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:translate-y-[-4px]" />
                    </div>
                  </a>
                )}

                {embeds?.github?.repoUrl && (
                  <a
                    href={embeds.github.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative overflow-hidden rounded-2xl border border-white/[0.1] bg-gradient-to-br from-muted/50 to-muted/20 backdrop-blur-sm p-8 transition-all duration-300 hover:border-muted-foreground/50 hover:shadow-2xl hover:shadow-white/10 hover:scale-[1.02]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="mb-2 flex items-center gap-2">
                          <Github className="h-5 w-5" />
                          <Badge variant="secondary">Source Code</Badge>
                        </div>
                        <h3 className="mb-1 text-lg font-semibold text-foreground">
                          View on GitHub
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Explore the codebase
                        </p>
                      </div>
                      <ExternalLink className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:translate-y-[-4px]" />
                    </div>
                  </a>
                )}

                {embeds?.website && !embeds?.demo && (
                  <a
                    href={embeds.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative overflow-hidden rounded-2xl border border-white/[0.1] bg-gradient-to-br from-blue-500/10 to-blue-500/5 backdrop-blur-sm p-8 transition-all duration-300 hover:border-blue-500/50 hover:shadow-2xl hover:shadow-blue-500/20 hover:scale-[1.02]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="mb-2 flex items-center gap-2">
                          <ExternalLink className="h-5 w-5 text-blue-500" />
                          <Badge variant="outline">Website</Badge>
                        </div>
                        <h3 className="mb-1 text-lg font-semibold text-foreground">
                          Visit Website
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Learn more online
                        </p>
                      </div>
                      <ExternalLink className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:translate-y-[-4px]" />
                    </div>
                  </a>
                )}

                {embeds?.pitch && (
                  <a
                    href={embeds.pitch}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative overflow-hidden rounded-2xl border border-white/[0.1] bg-gradient-to-br from-purple-500/10 to-purple-500/5 backdrop-blur-sm p-8 transition-all duration-300 hover:border-purple-500/50 hover:shadow-2xl hover:shadow-purple-500/20 hover:scale-[1.02]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="mb-2 flex items-center gap-2">
                          <FileText className="h-5 w-5 text-purple-500" />
                          <Badge variant="secondary">Pitch Deck</Badge>
                        </div>
                        <h3 className="mb-1 text-lg font-semibold text-foreground">
                          View Pitch
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Presentation slides
                        </p>
                      </div>
                      <ExternalLink className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:translate-y-[-4px]" />
                    </div>
                  </a>
                )}

                {embeds?.youtube?.url && (
                  <a
                    href={embeds.youtube.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative overflow-hidden rounded-2xl border border-white/[0.1] bg-gradient-to-br from-red-500/10 to-red-500/5 backdrop-blur-sm p-8 transition-all duration-300 hover:border-red-500/50 hover:shadow-2xl hover:shadow-red-500/20 hover:scale-[1.02]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="mb-2 flex items-center gap-2">
                          <Play className="h-5 w-5 text-red-500" />
                          <Badge variant="destructive">Demo Video</Badge>
                        </div>
                        <h3 className="mb-1 text-lg font-semibold text-foreground">
                          Watch Video
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Video demonstration
                        </p>
                      </div>
                      <ExternalLink className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:translate-y-[-4px]" />
                    </div>
                  </a>
                )}
              </div>
            )}

            {/* Image Gallery */}
            {images.length > 0 && (
              <div>
                <div className="mb-6 flex items-center gap-2.5 text-base text-muted-foreground font-medium">
                  <ImageIcon className="h-5 w-5" />
                  <span>
                    {images.length} {images.length === 1 ? "image" : "images"}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {images.map((image, index) => (
                    <m.div
                      key={`${image.type}-${index}`}
                      initial={{ opacity: 0, scale: 0.95 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      viewport={{ once: true }}
                      transition={{
                        duration: 0.3,
                        delay: index * 0.04,
                        ease: [0.25, 0.1, 0.25, 1],
                      }}
                      className="group relative aspect-video overflow-hidden rounded-2xl border border-white/[0.1] bg-muted shadow-xl hover:shadow-2xl hover:border-white/[0.2] transition-all duration-300"
                      style={{ willChange: "transform" }}
                    >
                      <Image
                        src={image.url}
                        alt={image.name}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                        <div className="absolute bottom-0 left-0 right-0 p-5">
                          <p className="text-base font-semibold text-white drop-shadow-lg">
                            {image.name}
                          </p>
                        </div>
                      </div>
                    </m.div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <EmptyState
            icon={ImageIcon}
            title="No visuals or demos yet"
            description="Add screenshots, demo links, or videos to showcase what you've built and bring your project to life."
            ctaText={isOwner ? "Add in editor" : undefined}
            ctaHref={isOwner ? `/edit/${workspace.code}` : undefined}
            showCta={isOwner}
          />
        )}
      </div>
    </m.section>
  );
}

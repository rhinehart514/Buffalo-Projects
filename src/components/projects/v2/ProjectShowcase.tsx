"use client";

import { m } from "framer-motion";
import Image from "next/image";
import {
  ExternalLink,
  Github,
  Play,
  FileText,
  Image as ImageIcon,
} from "@/icons";
import { Badge } from "@/components/unified";
import { cn } from "@/lib/utils";
import type { Workspace } from "@/types";

export interface ProjectShowcaseProps {
  workspace: Workspace;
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
    embeds?.demo || embeds?.website || embeds?.github?.repoUrl || embeds?.pitch;

  const hasVisuals = images.length > 0 || assets?.coverImage;

  if (!hasVisuals && !hasDemos) {
    return null;
  }

  return (
    <m.section
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 0.5 }}
      className={cn(
        "border-b border-border/40 bg-background py-12 md:py-16",
        className,
      )}
    >
      <div className="mx-auto max-w-7xl px-6">
        {/* Section Header */}
        <div className="mb-10">
          <h2 className="mb-2 text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Showcase
          </h2>
          <p className="text-muted-foreground">Demos, visuals, and resources</p>
        </div>

        {/* Featured Demos/Links */}
        {hasDemos && (
          <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {embeds?.demo && (
              <a
                href={embeds.demo}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative overflow-hidden rounded-lg border border-border bg-gradient-to-br from-primary/10 to-primary/5 p-6 transition-all hover:border-primary/50 hover:shadow-lg"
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
                className="group relative overflow-hidden rounded-lg border border-border bg-gradient-to-br from-muted/50 to-muted/20 p-6 transition-all hover:border-muted-foreground/50 hover:shadow-lg"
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
                className="group relative overflow-hidden rounded-lg border border-border bg-gradient-to-br from-blue-500/10 to-blue-500/5 p-6 transition-all hover:border-blue-500/50 hover:shadow-lg"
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
                className="group relative overflow-hidden rounded-lg border border-border bg-gradient-to-br from-purple-500/10 to-purple-500/5 p-6 transition-all hover:border-purple-500/50 hover:shadow-lg"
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
          </div>
        )}

        {/* Image Gallery */}
        {images.length > 0 && (
          <div>
            <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
              <ImageIcon className="h-4 w-4" />
              <span>
                {images.length} {images.length === 1 ? "image" : "images"}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {images.map((image, index) => (
                <m.div
                  key={`${image.type}-${index}`}
                  initial={{ opacity: 0, scale: 0.95 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: index * 0.05 }}
                  className="group relative aspect-video overflow-hidden rounded-lg border border-border bg-muted"
                >
                  <Image
                    src={image.url}
                    alt={image.name}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100">
                    <div className="absolute bottom-0 left-0 right-0 p-3">
                      <p className="text-sm font-medium text-white">
                        {image.name}
                      </p>
                    </div>
                  </div>
                </m.div>
              ))}
            </div>
          </div>
        )}
      </div>
    </m.section>
  );
}

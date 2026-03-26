"use client";

import { IconExternalLink } from "@tabler/icons-react";
import { m } from "framer-motion";

import { staggerItem, liftHover } from "@/lib/animations";

interface ResourceCardProps {
  name: string;
  description: string;
  url: string;
  category: string;
}

export function ResourceCard({
  name,
  description,
  url,
  category,
}: ResourceCardProps) {
  const categoryColors: Record<string, string> = {
    Coworking: "text-blue-400 bg-blue-400/10 border-blue-400/20",
    Funding: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
    Events: "text-amber-400 bg-amber-400/10 border-amber-400/20",
    Organizations: "text-purple-400 bg-purple-400/10 border-purple-400/20",
    Education: "text-pink-400 bg-pink-400/10 border-pink-400/20",
  };

  return (
    <m.a
      variants={staggerItem}
      {...liftHover}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-xl border border-border bg-card p-4 hover:border-foreground/10 transition-all no-underline group"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="text-sm font-semibold text-foreground">{name}</h3>
        <IconExternalLink
          size={14}
          className="text-muted-foreground/40 group-hover:text-primary transition-colors shrink-0 mt-0.5"
        />
      </div>
      <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
        {description}
      </p>
      <span
        className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${
          categoryColors[category] ??
          "text-muted-foreground bg-secondary border-border"
        }`}
      >
        {category}
      </span>
    </m.a>
  );
}

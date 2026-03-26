"use client";

import {
  IconCopy,
  IconCheck,
  IconExternalLink,
  IconCode,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "framer-motion";
import Link from "next/link";
import { useState } from "react";

import { liftHover, bounceIn } from "@/lib/animations";
import type { Builder } from "@/types/accelerator";

interface DashboardProofCardProps {
  builder: Builder;
}

export function DashboardProofCard({ builder }: DashboardProofCardProps) {
  const [copied, setCopied] = useState(false);
  const [embedCopied, setEmbedCopied] = useState(false);

  const proofUrl = `buffaloprojects.com/b/${builder.handle}`;
  const fullProofUrl = `https://buffaloprojects.com/b/${builder.handle}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullProofUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: do nothing
    }
  };

  const handleEmbed = async () => {
    const embedCode = `<a href="${fullProofUrl}" target="_blank" rel="noopener noreferrer">Built with Buffalo</a>`;
    try {
      await navigator.clipboard.writeText(embedCode);
      setEmbedCopied(true);
      setTimeout(() => setEmbedCopied(false), 2000);
    } catch {
      // Fallback: do nothing
    }
  };

  return (
    <m.div
      {...liftHover}
      className="rounded-xl border border-border bg-card overflow-hidden"
    >
      {/* Preview */}
      <div className="relative bg-gradient-to-br from-surface to-card p-6 md:p-8">
        <div className="flex items-start gap-4">
          {builder.avatarUrl ? (
            <img
              src={builder.avatarUrl}
              alt=""
              className="h-14 w-14 rounded-full object-cover border border-border shrink-0"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 border border-primary/20 text-lg font-bold text-primary shrink-0">
              {builder.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-lg font-semibold text-foreground truncate">
              {builder.name}
            </p>
            {builder.oneLiner && (
              <p className="mt-0.5 text-sm text-muted-foreground truncate">
                {builder.oneLiner}
              </p>
            )}
            {builder.tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {builder.tags.slice(0, 4).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-secondary border border-border px-2 py-0.5 text-[10px] text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border px-6 py-3">
        <p className="text-xs text-muted-foreground font-mono mr-auto">
          {proofUrl}
        </p>
        <Link
          href={`/b/${builder.handle}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors no-underline"
        >
          <IconExternalLink size={14} />
          View
        </Link>
        <button
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-border-hover transition-all"
        >
          <AnimatePresence mode="wait" initial={false}>
            {copied ? (
              <m.span
                key="check"
                variants={bounceIn}
                initial="initial"
                animate="animate"
              >
                <IconCheck size={14} />
              </m.span>
            ) : (
              <m.span
                key="copy"
                initial={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
              >
                <IconCopy size={14} />
              </m.span>
            )}
          </AnimatePresence>
          {copied ? "Copied" : "Share"}
        </button>
        <button
          onClick={() => void handleEmbed()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-border-hover transition-all"
        >
          <AnimatePresence mode="wait" initial={false}>
            {embedCopied ? (
              <m.span
                key="check"
                variants={bounceIn}
                initial="initial"
                animate="animate"
              >
                <IconCheck size={14} />
              </m.span>
            ) : (
              <m.span
                key="code"
                initial={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
              >
                <IconCode size={14} />
              </m.span>
            )}
          </AnimatePresence>
          {embedCopied ? "Copied" : "Embed"}
        </button>
      </div>
    </m.div>
  );
}

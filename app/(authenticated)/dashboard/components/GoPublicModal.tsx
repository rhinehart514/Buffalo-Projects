"use client";

import { AnimatePresence, m } from "framer-motion";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  butterTransition,
  scaleIn,
  staggerContainer,
  staggerItem,
} from "@/lib/animations";
import { fireConfetti } from "@/lib/confetti";

interface GoPublicModalProps {
  isOpen: boolean;
  onClose: () => void;
  handle: string;
  pageUrl: string;
}

export function GoPublicModal({
  isOpen,
  onClose,
  handle,
  pageUrl,
}: GoPublicModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fireConfetti();
    }
  }, [isOpen]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      toast.success("Link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy link");
    }
  };

  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    "I just published my project page on Buffalo Projects! Check it out:",
  )}&url=${encodeURIComponent(pageUrl)}`;

  const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(pageUrl)}`;

  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm"
        >
          <m.div
            variants={scaleIn}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={butterTransition}
            className="w-full max-w-md rounded-xl border border-border bg-surface p-8 shadow-lg space-y-6"
          >
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-semibold text-foreground font-display">
                Your page is live!
              </h2>
              <p className="text-sm text-muted-foreground">
                Anyone can now find you in the builder directory.
              </p>
            </div>

            {/* Link display */}
            <div className="rounded-lg border border-border bg-card px-4 py-3 text-center">
              <p className="text-sm text-primary font-mono">
                buffaloprojects.com/b/{handle}
              </p>
            </div>

            {/* Share buttons */}
            <m.div
              variants={staggerContainer}
              initial="initial"
              animate="animate"
              className="space-y-2"
            >
              <m.div variants={staggerItem}>
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="w-full h-11 rounded-button bg-primary text-primary-foreground text-sm font-medium hover:bg-primary-hover transition-colors"
                >
                  {copied ? "Copied!" : "Copy link"}
                </button>
              </m.div>

              <m.div variants={staggerItem} className="grid grid-cols-2 gap-2">
                <a
                  href={twitterUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center h-11 rounded-button border border-border bg-card text-sm font-medium text-muted-foreground hover:text-foreground hover:border-border-hover transition-colors"
                >
                  Share on X
                </a>
                <a
                  href={linkedInUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center h-11 rounded-button border border-border bg-card text-sm font-medium text-muted-foreground hover:text-foreground hover:border-border-hover transition-colors"
                >
                  Share on LinkedIn
                </a>
              </m.div>
            </m.div>

            <button
              type="button"
              onClick={onClose}
              className="w-full text-center text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Close
            </button>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}

"use client";

import { m, AnimatePresence } from "framer-motion";
import { Check, Link, Loader2, Mail } from "lucide-react";
import { useState, useCallback } from "react";
import { toast } from "sonner";

import { ROLES } from "./TeamRolePicker";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import type { ProjectRole } from "@/types/accelerator";

interface InviteFormProps {
  projectId: string;
  role: ProjectRole;
  onInviteSent?: () => void;
  className?: string;
}

type InviteMode = "email" | "link";

export function InviteForm({
  projectId,
  role,
  onInviteSent,
  className,
}: InviteFormProps) {
  const [mode, setMode] = useState<InviteMode>("email");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [generatingLink, setGeneratingLink] = useState(false);

  const roleLabel = ROLES.find((r) => r.value === role)?.label ?? role;

  const sendEmailInvite = useCallback(async () => {
    if (!email.trim() || !email.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }

    setSubmitting(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("You need to be signed in");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/projects/invites", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          projectId,
          role,
          email: email.trim(),
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(data.error ?? "Failed to send invite");
        return;
      }

      toast.success(`Invite sent to ${email.trim()}`);
      setEmail("");
      onInviteSent?.();
    } catch (_err) {
      toast.error("Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }, [email, projectId, role, onInviteSent]);

  const generateInviteLink = useCallback(async () => {
    setGeneratingLink(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        toast.error("You need to be signed in");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const res = await fetch("/api/builder/projects/invites", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          projectId,
          role,
          generateLink: true,
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(data.error ?? "Failed to generate link");
        return;
      }

      const { inviteLink: link } = (await res.json()) as { inviteLink: string };
      setInviteLink(link);
    } catch (_err) {
      toast.error("Something went wrong");
    } finally {
      setGeneratingLink(false);
    }
  }, [projectId, role]);

  const copyLink = useCallback(async () => {
    if (!inviteLink) {
      await generateInviteLink();
      return;
    }

    try {
      await navigator.clipboard.writeText(inviteLink);
      setLinkCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (_err) {
      toast.error("Failed to copy link");
    }
  }, [inviteLink, generateInviteLink]);

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-center gap-2">
        <p className="text-sm text-foreground-secondary">
          Invite a{" "}
          <span className="font-medium text-foreground">{roleLabel}</span>
        </p>
      </div>

      {/* Mode tabs */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setMode("email")}
          className={cn(
            "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
            mode === "email"
              ? "bg-glass-fill text-foreground"
              : "text-muted-foreground hover:text-foreground-secondary",
          )}
        >
          <Mail size={16} strokeWidth={1.5} />
          Email
        </button>
        <button
          type="button"
          onClick={() => setMode("link")}
          className={cn(
            "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
            mode === "link"
              ? "bg-glass-fill text-foreground"
              : "text-muted-foreground hover:text-foreground-secondary",
          )}
        >
          <Link size={16} strokeWidth={1.5} />
          Copy link
        </button>
      </div>

      <AnimatePresence mode="wait">
        {mode === "email" ? (
          <m.div
            key="email"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={ANIMATIONS.transition.butter}
            className="flex gap-2"
          >
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@example.com"
              disabled={submitting}
              className={cn(
                "h-11 flex-1 rounded-xl border border-glass-border bg-glass-fill px-4",
                "text-sm text-foreground placeholder:text-muted-foreground",
                "outline-none transition-colors focus:border-primary/40",
                "disabled:opacity-50",
              )}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !submitting) {
                  void sendEmailInvite();
                }
              }}
            />
            <m.button
              type="button"
              onClick={() => void sendEmailInvite()}
              disabled={submitting || !email.trim()}
              className={cn(
                "h-11 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground",
                "transition-colors hover:bg-primary/90",
                "disabled:opacity-40 disabled:cursor-not-allowed",
              )}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {submitting ? (
                <Loader2 size={18} strokeWidth={1.5} className="animate-spin" />
              ) : (
                "Send"
              )}
            </m.button>
          </m.div>
        ) : (
          <m.div
            key="link"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={ANIMATIONS.transition.butter}
          >
            <m.button
              type="button"
              onClick={() => void copyLink()}
              disabled={generatingLink}
              className={cn(
                "flex h-11 w-full items-center justify-center gap-2 rounded-xl",
                "border border-glass-border bg-glass-fill",
                "text-sm text-foreground transition-colors",
                "hover:border-glass-border-hover hover:bg-glass-fill-elevated",
                "disabled:opacity-50",
              )}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              {generatingLink ? (
                <Loader2 size={16} strokeWidth={1.5} className="animate-spin" />
              ) : linkCopied ? (
                <>
                  <Check
                    size={16}
                    strokeWidth={1.5}
                    className="text-success"
                  />
                  Copied!
                </>
              ) : (
                <>
                  <Link size={16} strokeWidth={1.5} />
                  {inviteLink ? "Copy invite link" : "Generate invite link"}
                </>
              )}
            </m.button>
            {inviteLink && (
              <p className="mt-2 truncate text-xs text-muted-foreground">
                {inviteLink}
              </p>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import { m, AnimatePresence } from "framer-motion";
import { Check, Link, Mail } from "lucide-react";
import { useState, useCallback } from "react";
import { toast } from "sonner";

import { ROLES } from "./TeamRolePicker";

import { Button, Filter, Input } from "@/components/ui-next";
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
    <div className={cn("flex flex-col gap-4", className)}>
      <div className="flex items-center gap-2">
        <p className="text-sm text-foreground-secondary">
          Invite a{" "}
          <span className="font-medium text-foreground">{roleLabel}</span>
        </p>
      </div>

      {/* Mode tabs */}
      <div className="flex gap-2">
        <Filter
          type="button"
          onClick={() => setMode("email")}
          active={mode === "email"}
          size="sm"
          tone="quiet"
          className="gap-2"
        >
          <Mail size={16} strokeWidth={1.5} />
          Email
        </Filter>
        <Filter
          type="button"
          onClick={() => setMode("link")}
          active={mode === "link"}
          size="sm"
          tone="quiet"
          className="gap-2"
        >
          <Link size={16} strokeWidth={1.5} />
          Copy link
        </Filter>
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
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@example.com"
              disabled={submitting}
              className="h-11 flex-1 bg-card"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !submitting) {
                  void sendEmailInvite();
                }
              }}
            />
            <Button
              type="button"
              onClick={() => void sendEmailInvite()}
              disabled={submitting || !email.trim()}
              isLoading={submitting}
            >
              Send
            </Button>
          </m.div>
        ) : (
          <m.div
            key="link"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={ANIMATIONS.transition.butter}
          >
            <Button
              type="button"
              onClick={() => void copyLink()}
              disabled={generatingLink}
              variant="secondary"
              size="lg"
              block
              isLoading={generatingLink}
            >
              {generatingLink ? (
                "Generating..."
              ) : linkCopied ? (
                <>
                  <Check strokeWidth={1.5} />
                  Copied!
                </>
              ) : (
                <>
                  <Link strokeWidth={1.5} />
                  {inviteLink ? "Copy invite link" : "Generate invite link"}
                </>
              )}
            </Button>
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

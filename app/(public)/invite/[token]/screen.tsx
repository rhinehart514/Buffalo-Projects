"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui-next";
import { auth } from "@/services/firebase";
import type { ProjectInvite, Project, Builder } from "@/types/accelerator";

const ROLE_LABELS: Record<string, string> = {
  lead: "Lead",
  developer: "Developer",
  designer: "Designer",
  business: "Business",
  other: "Team member",
};

interface InviteScreenProps {
  token: string;
  invite: ProjectInvite;
  project: Pick<Project, "id" | "title" | "description">;
  inviter: Pick<Builder, "uid" | "name" | "avatarUrl">;
}

export function InviteScreen({
  token,
  invite,
  project,
  inviter,
}: InviteScreenProps) {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [responding, setResponding] = useState(false);

  const roleLabel = ROLE_LABELS[invite.role] ?? "Team member";

  useEffect(() => {
    if (!auth) {
      setIsLoggedIn(false);
      return;
    }
    const unsub = auth.onAuthStateChanged((user) => setIsLoggedIn(!!user));
    return () => unsub();
  }, []);

  const respond = useCallback(
    async (accept: boolean) => {
      if (!auth?.currentUser) {
        sessionStorage.setItem("pendingInviteToken", token);
        router.push(`/signup?redirect=/invite/${token}`);
        return;
      }

      setResponding(true);
      try {
        const idToken = await auth.currentUser.getIdToken();
        const res = await fetch(`/api/invites/${token}`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${idToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ action: accept ? "accept" : "decline" }),
        });

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(data.error ?? "Failed to respond to invite");
          return;
        }

        if (accept) {
          toast.success("Welcome to the team");
          router.push(`/app/projects/${project.id}`);
        } else {
          toast.success("Invite declined");
          router.push("/app");
        }
      } catch {
        toast.error("Something went wrong");
      } finally {
        setResponding(false);
      }
    },
    [token, project.id, router],
  );

  return (
    <div className="relative -mt-14 flex min-h-screen items-center justify-center overflow-hidden px-5 py-16 sm:py-24">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/3 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-primary-subtle opacity-35 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-[440px]">
        <div
          className="rounded-[20px] border border-glass-border bg-glass-fill p-8 shadow-2xl backdrop-blur-surface"
          style={{
            WebkitBackdropFilter: "blur(56px)",
          }}
        >
          {/* Block 1 — Inviter row */}
          <div className="mb-5 flex items-center gap-3">
            {inviter.avatarUrl ? (
              <img
                src={inviter.avatarUrl}
                alt=""
                width={48}
                height={48}
                className="h-12 w-12 rounded-full border border-glass-border object-cover"
              />
            ) : (
              <div
                className="flex h-12 w-12 items-center justify-center rounded-full border border-glass-border bg-glass-fill-elevated font-sans text-[18px] font-semibold text-foreground-secondary"
                aria-hidden
              >
                {inviter.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex flex-col">
              <span className="font-sans text-[15px] font-semibold text-foreground">
                {inviter.name}
              </span>
              <span className="font-sans text-[13px] text-foreground-secondary">
                Invited you to a project
              </span>
            </div>
          </div>

          {/* Block 2 — Invite context */}
          <span
            className="inline-flex items-center rounded-full border border-glass-border bg-glass-fill-elevated px-2 py-0.5 font-sans text-[11px] font-bold uppercase text-foreground-secondary"
            style={{
              letterSpacing: "1px",
            }}
          >
            Project invite
          </span>

          <h1 className="mb-1 mt-2 font-sans text-[22px] font-bold leading-tight text-foreground">
            {inviter.name} invited you to {project.title}
          </h1>
          <p className="mb-6 text-[14px] leading-relaxed text-foreground-secondary">
            {project.description ||
              `Join as ${roleLabel.toLowerCase()} and help ship this.`}
          </p>

          {/* Unauth: signup nudge */}
          {isLoggedIn === false && (
            <div className="mb-5 rounded-xl border border-primary/10 bg-glass-fill-elevated p-4">
              <p className="font-sans text-[13px] font-semibold text-foreground">
                Create a free account to accept
              </p>
              <p className="mt-1 text-[12px] text-foreground-secondary">
                We&rsquo;ll create your account and process the invite in one
                step.
              </p>
            </div>
          )}

          {/* Block 3 — Actions */}
          {isLoggedIn === null ? (
            <div className="flex justify-center py-3">
              <Loader2
                size={20}
                strokeWidth={1.5}
                className="animate-spin text-foreground-tertiary"
              />
            </div>
          ) : (
            <div className="space-y-3">
              <Button
                variant="primary"
                size="md"
                block
                onClick={() => void respond(true)}
                isLoading={responding}
                disabled={responding}
              >
                {isLoggedIn ? "Accept invite" : "Sign up & accept"}
              </Button>

              {isLoggedIn ? (
                <button
                  type="button"
                  onClick={() => void respond(false)}
                  disabled={responding}
                  className="block w-full rounded-xl border border-glass-border py-2.5 text-center font-sans text-[14px] text-foreground-secondary transition-colors hover:text-foreground disabled:opacity-50"
                >
                  No thanks
                </button>
              ) : (
                <Link
                  href={`/signin?redirect=/invite/${token}`}
                  className="block w-full rounded-xl border border-glass-border py-2.5 text-center font-sans text-[14px] text-foreground-secondary transition-colors hover:text-foreground"
                >
                  Sign in instead
                </Link>
              )}
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-[12px] text-foreground-tertiary">
          Buffalo Projects · Invite links expire after 7 days
        </p>
      </div>
    </div>
  );
}

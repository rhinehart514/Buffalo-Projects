"use client";

import {
  IconCheck,
  IconX,
  IconCode,
  IconPalette,
  IconBriefcase,
  IconDots,
  IconLoader2,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";

import { GlassCard, Button } from "@/components/ui-next";
import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import { auth } from "@/services/firebase";
import type {
  ProjectInvite,
  Project,
  Builder,
  ProjectRole,
} from "@/types/accelerator";

const ROLE_CONFIG: Record<
  ProjectRole,
  { label: string; icon: typeof IconCode }
> = {
  lead: { label: "Lead", icon: IconCode },
  developer: { label: "Developer", icon: IconCode },
  designer: { label: "Designer", icon: IconPalette },
  business: { label: "Business", icon: IconBriefcase },
  other: { label: "Team Member", icon: IconDots },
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

  const roleConfig = ROLE_CONFIG[invite.role] ?? ROLE_CONFIG.other;
  const RoleIcon = roleConfig.icon;

  // Check auth state
  useEffect(() => {
    if (!auth) {
      setIsLoggedIn(false);
      return;
    }

    const unsubscribe = auth.onAuthStateChanged((user) => {
      setIsLoggedIn(!!user);
    });

    return () => unsubscribe();
  }, []);

  const respondToInvite = useCallback(
    async (accept: boolean) => {
      if (!auth?.currentUser) {
        // Store invite token and redirect to signup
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
          body: JSON.stringify({
            action: accept ? "accept" : "decline",
          }),
        });

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(data.error ?? "Failed to respond to invite");
          return;
        }

        if (accept) {
          toast.success("Welcome to the team!");
          router.push(`/dashboard/projects/${project.id}`);
        } else {
          toast.success("Invite declined");
          router.push("/dashboard");
        }
      } catch (_err) {
        toast.error("Something went wrong");
      } finally {
        setResponding(false);
      }
    },
    [token, project.id, router],
  );

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(160deg, #0D1120 0%, #080C16 50%, #0B0F1C 100%)",
        }}
      />

      {/* Glows */}
      <div
        className="pointer-events-none absolute h-[600px] w-[700px] rounded-full opacity-40"
        style={{
          left: "50%",
          top: "20%",
          transform: "translateX(-50%)",
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.12) 0%, transparent 70%)",
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-6 py-16">
        <m.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={ANIMATIONS.transition.butter}
          className="w-full max-w-md"
        >
          <GlassCard variant="elevated" size="lg" animated={false}>
            <div className="space-y-6 text-center">
              {/* Inviter avatar */}
              <div className="flex justify-center">
                {inviter.avatarUrl ? (
                  <img
                    src={inviter.avatarUrl}
                    alt={inviter.name}
                    className="h-16 w-16 rounded-full object-cover ring-2 ring-[#FFFFFF14]"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FFFFFF14] text-xl font-semibold text-[#8B8FA5]">
                    {inviter.name.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>

              {/* Invite message */}
              <div className="space-y-2">
                <p className="text-sm text-[#8B8FA5]">
                  <span className="font-medium text-[#EAEDF3]">
                    {inviter.name}
                  </span>{" "}
                  invited you to join
                </p>
                <h1 className="text-2xl font-bold text-[#EAEDF3]">
                  {project.title}
                </h1>
                {project.description && (
                  <p className="text-sm text-[#5C6078] line-clamp-2">
                    {project.description}
                  </p>
                )}
              </div>

              {/* Role badge */}
              <div className="flex justify-center">
                <div
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-4 py-2",
                    "border border-primary/20 bg-primary/10",
                  )}
                >
                  <RoleIcon size={16} className="text-primary" />
                  <span className="text-sm font-medium text-primary">
                    {roleConfig.label}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-3 pt-2">
                {isLoggedIn === null ? (
                  <div className="flex justify-center py-4">
                    <IconLoader2
                      size={24}
                      className="animate-spin text-[#5C6078]"
                    />
                  </div>
                ) : (
                  <>
                    <Button
                      variant="primary"
                      size="lg"
                      block
                      leftIcon={<IconCheck size={18} />}
                      onClick={() => void respondToInvite(true)}
                      isLoading={responding}
                      disabled={responding}
                    >
                      {isLoggedIn ? "Accept Invite" : "Sign up to Accept"}
                    </Button>

                    {isLoggedIn && (
                      <button
                        type="button"
                        onClick={() => void respondToInvite(false)}
                        disabled={responding}
                        className={cn(
                          "flex w-full items-center justify-center gap-2",
                          "rounded-xl py-3 text-sm text-[#5C6078]",
                          "transition-colors hover:text-[#8B8FA5]",
                          "disabled:opacity-50",
                        )}
                      >
                        <IconX size={16} />
                        Decline
                      </button>
                    )}
                  </>
                )}
              </div>

              {/* Sign in link */}
              {isLoggedIn === false && (
                <p className="text-sm text-[#5C6078]">
                  Already have an account?{" "}
                  <Link
                    href={`/signin?redirect=/invite/${token}`}
                    className="text-primary hover:underline"
                  >
                    Sign in
                  </Link>
                </p>
              )}
            </div>
          </GlassCard>

          {/* Buffalo Projects branding */}
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, ...ANIMATIONS.transition.butter }}
            className="mt-8 text-center"
          >
            <Link
              href="/"
              className="text-sm font-mono text-[#5C6078] tracking-wider hover:text-[#8B8FA5] transition-colors"
            >
              Buffalo Projects
            </Link>
          </m.div>
        </m.div>
      </div>
    </div>
  );
}

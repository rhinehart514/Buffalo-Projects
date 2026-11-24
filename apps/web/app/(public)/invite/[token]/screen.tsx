"use client";

import type { ProjectRole } from "@buffalo/schema";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useCallback, useEffect } from "react";

import { say } from "@/components/patterns/Say/say";
import { Button, ButtonLink } from "@/components/ui/Button";
import {
  Plate,
  PlateContent,
  PlateDescription,
  PlateFooter,
  PlateHeader,
  PlateTitle,
} from "@/components/ui/Plate";
import { Tag } from "@/components/ui/Tag";
import type { Project, ProjectInviteKind } from "@/domain/projectContract";
import { Loader2 } from "@/icons";
import { auth } from "@/services/firebaseAuthClient";

const ROLE_LABELS: Record<string, string> = {
  lead: "Lead",
  developer: "Developer",
  designer: "Designer",
  business: "Business",
  other: "Team member",
};

interface InviteScreenProps {
  token: string;
  invite: { role: ProjectRole; kind: ProjectInviteKind };
  project: Pick<Project, "id" | "title" | "description">;
  inviter: { name: string; avatarUrl?: string };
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
  const [wrongEmail, setWrongEmail] = useState(false);

  const isCoOwner = invite.kind === "co_owner";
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
        router.push(`/join?start=account&redirect=/invite/${token}`);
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
            code?: string;
          };
          if (data.code === "invite_email_mismatch") {
            setWrongEmail(true);
            return;
          }
          if (data.code === "profile_required") {
            // Signed in but no Builder profile yet: finish setup, then come
            // back here to accept.
            router.push(`/join?start=account&redirect=/invite/${token}`);
            return;
          }
          say({
            look: "toast",
            tone: "failed",
            text: data.error ?? "Failed to respond to invite",
            irreversible: true,
          });
          return;
        }

        if (accept) {
          say({
            look: "toast",
            tone: "done",
            text: "Welcome to the team",
            irreversible: true,
          });
          router.push(isCoOwner ? `/app/${project.id}` : "/app");
        } else {
          say({
            look: "toast",
            tone: "done",
            text: "Invite declined",
            irreversible: true,
          });
          router.push("/app");
        }
      } catch {
        say({
          look: "toast",
          tone: "failed",
          text: "Couldn’t process the invite. Try again.",
          irreversible: true,
        });
      } finally {
        setResponding(false);
      }
    },
    [token, project.id, router, isCoOwner],
  );

  return (
    <div className="relative -mt-[var(--bp-public-nav-offset)] flex min-h-svh items-center justify-center overflow-hidden px-5 py-16 sm:py-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-muted/45"
      />

      <div className="relative z-10 w-full max-w-[440px]">
        <Plate padding="xl">
          <PlateHeader className="mb-5 gap-5">
            <div className="flex items-center gap-3">
              {inviter.avatarUrl ? (
                <img
                  src={inviter.avatarUrl}
                  alt=""
                  width={48}
                  height={48}
                  className="size-12 rounded-full border border-border object-cover"
                />
              ) : (
                <div
                  className="flex size-12 items-center justify-center rounded-full border border-border bg-muted font-sans text-[18px] font-semibold text-foreground-secondary"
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
                  {isCoOwner
                    ? "Invited you to co-own a Project"
                    : "Invited you to a Project"}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Tag tone="muted" size="sm">
                {isCoOwner ? "Co-owner invite" : "Collaborator invite"}
              </Tag>
              <PlateTitle as="h1" className="text-[22px] leading-tight">
                {inviter.name} invited you to {project.title}
              </PlateTitle>
              <PlateDescription>
                {project.description ||
                  (isCoOwner
                    ? "Join with equal Project editing rights."
                    : `Join as ${roleLabel.toLowerCase()}.`)}
              </PlateDescription>
            </div>
          </PlateHeader>

          <PlateContent>
            {wrongEmail && (
              <div
                role="alert"
                className="flex flex-col gap-1.5 border-t border-border pt-4"
              >
                <p className="eyebrow-strong text-foreground-tertiary">
                  This invite is for a different email
                </p>
                <p className="text-xs leading-5 text-foreground-secondary">
                  Co-ownership goes only to the address {inviter.name} typed.
                  Sign in with that address, or ask {inviter.name} for a new
                  link.
                </p>
              </div>
            )}

            {isLoggedIn === false && (
              <div className="flex flex-col gap-1.5 border-t border-border pt-4">
                <p className="eyebrow-strong text-foreground-tertiary">
                  Create a free account to accept
                </p>
                <p className="text-xs leading-5 text-foreground-secondary">
                  We&rsquo;ll create your account and process the invite in one
                  step.
                </p>
              </div>
            )}

            {isLoggedIn === null ? (
              <div className="flex items-center justify-center gap-2 py-3 text-sm text-foreground-secondary">
                <Loader2 size={18} strokeWidth={1.5} />
                Checking invite
              </div>
            ) : null}
          </PlateContent>

          {isLoggedIn !== null && !wrongEmail && (
            <PlateFooter className="flex-col items-stretch gap-3">
              <Button
                variant="continuation"
                size="md"
                className="w-full"
                onClick={() => void respond(true)}
                status={responding ? "pending" : undefined}
                disabled={responding}
              >
                {isLoggedIn
                  ? isCoOwner
                    ? "Accept as co-owner"
                    : "Accept invite"
                  : "Sign up & accept"}
              </Button>

              {isLoggedIn ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  className="w-full"
                  onClick={() => void respond(false)}
                  disabled={responding}
                >
                  No thanks
                </Button>
              ) : (
                <ButtonLink
                  render={<Link href={`/signin?redirect=/invite/${token}`} />}
                  variant="secondary"
                  size="md"
                  className="w-full"
                >
                  Sign in instead
                </ButtonLink>
              )}
            </PlateFooter>
          )}
        </Plate>

        <p className="mt-4 text-center text-[12px] text-foreground-tertiary">
          Buffalo Projects · Invite links expire
        </p>
      </div>
    </div>
  );
}

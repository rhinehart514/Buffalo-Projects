"use client";

import type { ProjectRole } from "@buffalo/schema";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useCallback, useEffect } from "react";

import {
  acceptedLanding,
  acceptedSaying,
  answerInvite,
  inviteDoorHref,
} from "./answer";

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
import { ensureOwnBuilder } from "@/profile/ensureBuilder";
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
      const current = auth?.currentUser;
      if (!current) {
        // New people come in through /beta and land back here to accept.
        router.push(inviteDoorHref(token));
        return;
      }

      setResponding(true);
      try {
        // Signed in with no Builder yet: it is made in place, then answered.
        const res = await answerInvite(async () => {
          const idToken = await current.getIdToken();
          return fetch(`/api/invites/${token}`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${idToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ action: accept ? "accept" : "decline" }),
          });
        }, ensureOwnBuilder);

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
            code?: string;
          };
          if (data.code === "invite_email_mismatch") {
            setWrongEmail(true);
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
            text: acceptedSaying(invite.kind, project.title),
            irreversible: true,
          });
          router.push(acceptedLanding(invite.kind, project.id));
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
    [token, project.id, project.title, router, invite.kind],
  );

  return (
    <div className="relative -mt-[var(--layout-nav-offset)] flex min-h-svh items-center justify-center overflow-hidden px-5 py-16 sm:py-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-well/45"
      />

      <div className="relative z-10 w-full max-w-110">
        <Plate padding="xl">
          <PlateHeader className="mb-5 gap-5">
            <div className="flex items-center gap-3">
              {inviter.avatarUrl ? (
                <img
                  src={inviter.avatarUrl}
                  alt=""
                  width={48}
                  height={48}
                  className="size-12 rounded-full border border-line object-cover"
                />
              ) : (
                <div
                  className="flex size-12 items-center justify-center rounded-full border border-line bg-well font-sans text-title font-medium text-ink-2"
                  aria-hidden
                >
                  {inviter.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="flex flex-col">
                <span className="font-sans text-body font-medium text-ink">
                  {inviter.name}
                </span>
                <span className="font-sans text-control text-ink-2">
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
              <PlateTitle as="h1" className="text-title leading-snug">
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
                className="flex flex-col gap-1.5 border-t border-line pt-4"
              >
                <p className="eyebrow-strong text-ink-3">
                  This invite is for a different email
                </p>
                <p className="text-meta leading-body text-ink-2">
                  Co-ownership goes only to the address {inviter.name} typed.
                  Sign in with that address, or ask {inviter.name} for a new
                  link.
                </p>
              </div>
            )}

            {isLoggedIn === false && (
              <div className="flex flex-col gap-1.5 border-t border-line pt-4">
                <p className="eyebrow-strong text-ink-3">
                  Join with your email to accept
                </p>
                <p className="text-meta leading-body text-ink-2">
                  The link we email brings you back here to accept.
                </p>
              </div>
            )}

            {isLoggedIn === null ? (
              <div className="flex items-center justify-center gap-2 py-3 text-body text-ink-2">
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
                  : "Join to accept"}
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

        <p className="mt-4 text-center text-meta text-ink-3">
          Buffalo Projects · Invite links expire
        </p>
      </div>
    </div>
  );
}

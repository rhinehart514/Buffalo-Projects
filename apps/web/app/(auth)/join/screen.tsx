"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { JoinTokenInvite } from "./JoinTokenInvite";

import { DoorMoment } from "@/emailDoor/DoorMoment";
import { DoorTextAction, EmailDoorField } from "@/emailDoor/EmailDoorField";
import { authReturnPath } from "@/lib/authReturnPath";
import { setSessionCookie } from "@/lib/http/sessionCookie";
import { useAuthStore } from "@/stores/authStore";

/**
 * Joining and signing in are one thing: type an email, open the link. A
 * collaboration invite (?token=) still sets a password for the invited email.
 */
export function JoinScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const destination = authReturnPath(searchParams.get("redirect"));
  const signInHref = destination
    ? `/signin?redirect=${encodeURIComponent(destination)}`
    : "/signin";

  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.loading);
  const initialized = useAuthStore((state) => state.initialized);
  const signedIn = Boolean(user) && initialized && !authLoading;

  // Someone already in has nothing to join; send them where they were going.
  useEffect(() => {
    if (!signedIn || token) {
      return undefined;
    }
    let cancelled = false;
    void setSessionCookie(true)
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) {
          router.replace(destination ?? "/app");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [signedIn, token, destination, router]);

  if (token) {
    return <JoinTokenInvite token={token} />;
  }

  if (signedIn) {
    return <DoorMoment role="status" title="Opening your work…" />;
  }

  return (
    <DoorMoment
      title="Start with your email."
      lead="We send one link. Opening it makes your account and takes you in."
      aside={
        <DoorTextAction href={signInHref}>
          Have a password? Sign in
        </DoorTextAction>
      }
    >
      <EmailDoorField
        startOpen
        returnTo={destination ?? "/app"}
        actionLabel="Continue with email"
      />
    </DoorMoment>
  );
}

"use client";

import { signInWithCustomToken } from "firebase/auth";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { setSessionCookie } from "@/lib/http/sessionCookie";
import AnalyticsService from "@/services/analyticsService";
import { auth } from "@/services/firebaseAuthClient";
import { pagePerson } from "@/services/http/pagePerson";
import { logger } from "@/utils/logger";

const handoffSchema = z.object({ customToken: z.string().min(1) });

export type HandoffDoor = "GitHub" | "Claude" | "LinkedIn";

/**
 * Set while a handoff signs someone in. When that takes over a page someone
 * else was signed in on, the page loads again as the new person, and by then
 * the one-time cookie is spent: finding this, the page goes on as signed in.
 */
const SIGNING_IN = "bp.door.signingIn";

function markSigningIn(on: boolean): void {
  try {
    if (on) {
      window.sessionStorage.setItem(SIGNING_IN, "1");
    } else {
      window.sessionStorage.removeItem(SIGNING_IN);
    }
  } catch {
    // Blocked storage: after a switch the door asks them to try again.
  }
}

function wasSigningIn(): boolean {
  try {
    return window.sessionStorage.getItem(SIGNING_IN) === "1";
  } catch {
    return false;
  }
}

/**
 * Trades a provider door's one-time handoff cookie for a signed-in person.
 * The HTTP-only callback cookie keeps the custom token out of the URL.
 */
export function useHandoffSignIn(
  door: HandoffDoor,
): "working" | "signedIn" | "failed" {
  const [state, setState] = useState<"working" | "signedIn" | "failed">(
    "working",
  );
  // The handoff is single use: a second run would find the cookie spent.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) {
      return;
    }
    started.current = true;
    const provider = door.toLowerCase();
    void (async () => {
      try {
        if (!auth) {
          throw new Error("Authentication is not configured");
        }
        if (wasSigningIn()) {
          markSigningIn(false);
          await auth.authStateReady();
          if (auth.currentUser) {
            await setSessionCookie(true);
            setState("signedIn");
            return;
          }
        }
        const response = await fetch(`/api/auth/${provider}/complete`, {
          method: "POST",
        });
        if (!response.ok) {
          throw new Error(`${door} sign-in handoff is missing or expired`);
        }
        const { customToken } = handoffSchema.parse(await response.json());
        markSigningIn(true);
        const { user } = await signInWithCustomToken(auth, customToken);
        AnalyticsService.signedIn(provider, user);
        if (!pagePerson.isFor(user)) {
          return;
        }
        markSigningIn(false);
        await setSessionCookie(true);
        setState("signedIn");
      } catch (error) {
        markSigningIn(false);
        logger.error(`${door} sign-in completion failed:`, error);
        setState("failed");
      }
    })();
  }, [door]);

  return state;
}

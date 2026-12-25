"use client";

import { signInWithCustomToken } from "firebase/auth";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { setSessionCookie } from "@/lib/http/sessionCookie";
import AnalyticsService from "@/services/analyticsService";
import { auth } from "@/services/firebaseAuthClient";
import { logger } from "@/utils/logger";

const handoffSchema = z.object({ customToken: z.string().min(1) });

export type HandoffDoor = "GitHub" | "Claude" | "LinkedIn";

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
        const response = await fetch(`/api/auth/${provider}/complete`, {
          method: "POST",
        });
        if (!response.ok) {
          throw new Error(`${door} sign-in handoff is missing or expired`);
        }
        const { customToken } = handoffSchema.parse(await response.json());
        const { user } = await signInWithCustomToken(auth, customToken);
        AnalyticsService.signedIn(provider, user);
        await setSessionCookie(true);
        setState("signedIn");
      } catch (error) {
        logger.error(`${door} sign-in completion failed:`, error);
        setState("failed");
      }
    })();
  }, [door]);

  return state;
}
